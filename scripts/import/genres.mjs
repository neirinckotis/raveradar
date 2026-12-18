// Nightly: works out the genre of imported events from the DJ's in their line-up.
//
// 1. Every DJ in a line-up gets genres: the ones an admin set in Beheer > DJ's, otherwise the
//    tags on MusicBrainz (free, open music database), translated to the Raves.be genres.
//    Lookups are kept in dj_genre_lookups so each DJ is only looked up once a month.
// 2. Waiting imports (Inzendingen) and imported events on the site get the genres of their DJ's
//    (plus a genre named in the title). Events an admin edited by hand are left alone.
import { lineupNames } from "./lineup.mjs";
const SUPABASE_URL = process.env.SUPABASE_URL || "https://xnhpuxfkuzzedrbayqnj.supabase.co";
const KEY = process.env.SUPABASE_SECRET_KEY || "";
const UA = "RavesBeBot/1.0 (+https://raves.be)";
const MAX_LOOKUPS = Number(process.env.MAX_DJ_LOOKUPS || 400);
const RECHECK_DAYS = 30;

export const slugify = (v) =>
  String(v ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ø/g, "o")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

// MusicBrainz / Wikidata tag -> Raves.be genre slug (Otis's categories). More specific rules first.
const TAG_RULES = [
  [/liquid (funk|dnb|drum)/, "liquid-dnb"],
  [/neurofunk/, "neurofunk"],
  [/jump[\s-]?up/, "jump-up"],
  [/jungle/, "jungle"],
  [/dancefloor (dnb|drum)/, "dancefloor-dnb"],
  [/drum\s*(and|&|n)\s*bass|\bdnb\b|\bd&b\b/, "drum-and-bass"],
  [/uk garage|2[\s-]?step|speed garage/, "uk-garage"],
  [/dubstep|brostep/, "dubstep"],
  [/breakbeat|\bbreaks\b/, "breakbeat"],
  [/goa/, "goa-trance"],
  [/psy(chedelic)?[\s-]?trance|full[\s-]?on|\bpsy\b/, "psytrance"],
  [/uplifting trance/, "uplifting-trance"],
  [/tech[\s-]?trance/, "tech-trance"],
  [/hard[\s-]?trance/, "hard-trance"],
  [/progressive trance/, "progressive-trance"],
  [/trance/, "trance"],
  [/industrial hardcore/, "industrial-hardcore"],
  [/early hardcore|early rave/, "early-hardcore"],
  [/frenchcore/, "frenchcore"],
  [/uptempo/, "uptempo"],
  [/gabber/, "gabber"],
  [/hardcore( techno)?$|terrorcore|speedcore|happy hardcore/, "hardcore"],
  [/x?tra raw|extra raw/, "xtra-raw"],
  [/euphoric hardstyle/, "euphoric-hardstyle"],
  [/rawstyle/, "rawstyle"],
  [/hardstyle/, "hardstyle"],
  [/schranz/, "schranz"],
  [/hard[\s-]?groove/, "hardgroove"],
  [/peak[\s-]?time/, "peak-time-techno"],
  [/industrial techno/, "industrial-techno"],
  [/acid techno/, "acid-techno"],
  [/minimal techno|^minimal$/, "minimal-techno"],
  [/dark techno/, "dark-techno"],
  [/detroit techno|old[\s-]?school techno/, "old-school-techno"],
  [/experimental techno/, "experimental-techno"],
  [/melodic techno/, "melodic-techno"],
  [/hard[\s-]?techno/, "hard-techno"],
  [/techno/, "techno"],
  [/melodic house/, "melodic-house"],
  [/tech[\s-]?house/, "tech-house"],
  [/deep house/, "deep-house"],
  [/afro[\s-]?house/, "afro-house"],
  [/organic house/, "organic-house"],
  [/minimal house|microhouse/, "minimal-house"],
  [/progressive house/, "progressive-house"],
  [/bass house/, "bass-house"],
  [/disco|nu[\s-]?disco/, "disco-house"],
  [/acid house|^acid$/, "acid"],
  [/house/, "house"],
  [/^electro$|electro[\s-]?funk|^electro\b(?!nic| house| pop)/, "electro"],
  [/\bebm\b|electronic body music/, "ebm"],
  [/industrial/, "industrial"],
  [/ambient/, "ambient"],
  [/downtempo|chill[\s-]?out|trip[\s-]?hop/, "downtempo"],
  [/\bidm\b|experimental electronic|^experimental$/, "experimental-electronic"],
];
export function genresFromTags(tags) {
  const score = new Map();
  for (const t of tags) {
    const name = String(t.name ?? "").toLowerCase();
    const rule = TAG_RULES.find(([re]) => re.test(name));
    if (!rule) continue;
    score.set(rule[1], (score.get(rule[1]) ?? 0) + Math.max(1, Number(t.count) || 1));
  }
  const ranked = [...score.entries()].sort((a, b) => b[1] - a[1]);
  if (!ranked.length) return [];
  // Keep the main genre and anything at least half as strong, at most two.
  return ranked.filter(([, s]) => s >= ranked[0][1] / 2).slice(0, 2).map(([g]) => g);
}

/** Genres named in an event title ("Drum & Bass night", "Hard Techno w/ ..."). */
export function genresFromTitle(title, genres) {
  const t = ` ${String(title ?? "").toLowerCase().replace(/&/g, "and")} `;
  const found = genres.filter((g) => {
    const name = g.name.toLowerCase().replace(/&/g, "and");
    return new RegExp(`[^a-z]${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^a-z]`).test(t);
  }).map((g) => g.slug);
  if (/\b(dnb|d&b)\b/i.test(title)) found.push("drum-and-bass");
  return [...new Set(found)];
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function db(path, init = {}) {
  const headers = { apikey: KEY, "content-type": "application/json", ...(init.headers ?? {}) };
  if (KEY.startsWith("eyJ")) headers.authorization = `Bearer ${KEY}`;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers });
  const body = await res.text();
  if (!res.ok) throw new Error(`database ${res.status}: ${body.slice(0, 300)}`);
  return body ? JSON.parse(body) : null;
}

let lastMb = 0;
/** MusicBrainz: the artist with exactly this name whose tags say what they play. null = service busy. */
export async function lookupMusicBrainz(name) {
  const q = new URLSearchParams({ query: `artist:"${name.replace(/"/g, "")}"`, fmt: "json", limit: "10" });
  let data = null;
  for (let attempt = 0; attempt < 4 && !data; attempt++) {
    const wait = 1100 * (attempt + 1) - (Date.now() - lastMb);
    if (wait > 0) await sleep(wait); // MusicBrainz allows one request per second
    lastMb = Date.now();
    const res = await fetch(`https://musicbrainz.org/ws/2/artist/?${q}`, { headers: { "user-agent": UA, accept: "application/json" } });
    if (res.status === 503 || res.status === 429) continue; // busy: wait a bit longer
    if (!res.ok) throw new Error(`MusicBrainz ${res.status}`);
    data = await res.json();
  }
  if (!data) return null;
  const want = slugify(name);
  const same = (data.artists ?? []).filter(
    (a) => slugify(a.name) === want || (a.aliases ?? []).some((x) => slugify(x.name) === want),
  );
  // Several artists share a name: take the one whose tags are electronic music.
  for (const a of same) {
    const g = genresFromTags([...(a.tags ?? []), ...(a.genres ?? [])]);
    if (g.length) return g;
  }
  return [];
}

/** Wikidata: the "genre" statements of a person or group with this name. */
export async function lookupWikidata(name) {
  const api = (params) =>
    fetch(`https://www.wikidata.org/w/api.php?${new URLSearchParams({ format: "json", ...params })}`, { headers: { "user-agent": UA } }).then((r) =>
      r.ok ? r.json() : null,
    );
  const want = slugify(name);
  const found = await api({ action: "wbsearchentities", search: name, language: "en", type: "item", limit: "7" });
  const ids = (found?.search ?? []).filter((x) => slugify(x.label) === want || slugify(x.match?.text) === want).map((x) => x.id);
  if (!ids.length) return [];
  const ents = await api({ action: "wbgetentities", ids: ids.join("|"), props: "claims" });
  for (const id of ids) {
    const claims = ents?.entities?.[id]?.claims ?? {};
    const genreIds = (claims.P136 ?? []).map((c) => c.mainsnak?.datavalue?.value?.id).filter(Boolean);
    if (!genreIds.length) continue;
    const labels = await api({ action: "wbgetentities", ids: genreIds.slice(0, 40).join("|"), props: "labels", languages: "en" });
    const tags = Object.values(labels?.entities ?? {}).map((e) => ({ name: e.labels?.en?.value ?? "", count: 1 }));
    const g = genresFromTags(tags);
    if (g.length) return g;
  }
  return [];
}

/** Both free sources: MusicBrainz first, then Wikidata. null = try again another night. */
export async function lookupDj(name) {
  const mb = await lookupMusicBrainz(name);
  if (mb?.length) return { genres: mb, source: "musicbrainz" };
  let wd = [];
  try {
    wd = await lookupWikidata(name);
  } catch {
    // Wikidata unreachable: MusicBrainz's answer stands
  }
  if (wd.length) return { genres: wd, source: "wikidata" };
  return mb === null ? null : { genres: [], source: "musicbrainz+wikidata" };
}

async function main() {
  if (!KEY) {
    console.log("SUPABASE_SECRET_KEY ontbreekt: genres overgeslagen.");
    return;
  }
  const genres = await db("genres?select=id,slug,name");
  const idOf = new Map(genres.map((g) => [g.slug, g.id]));

  const artists = await db("artists?select=id,slug,name,artist_genres(genre:genres(slug))&limit=5000");
  const artistBySlug = new Map(artists.map((a) => [slugify(a.name), a]));
  const lookups = await db("dj_genre_lookups?select=slug,genres,checked_at&limit=20000");
  const lookupBySlug = new Map(lookups.map((l) => [l.slug, l]));

  const subs = await db("event_submissions?select=id,payload&source=eq.import&status=eq.pending&limit=1000");
  const now = new Date().toISOString();
  const events = await db(
    `events?select=id,name,updated_at,auto_genres_at,event_genres(genre:genres(slug)),event_artists(position,artist:artists(id,name))&source=eq.import&starts_at=gte.${now}&limit=2000`,
  );

  // Every DJ name we need genres for.
  const names = new Map();
  for (const s of subs) for (const n of (s.payload?.lineup ?? []).flatMap(lineupNames)) names.set(slugify(n), n);
  for (const e of events) for (const ea of e.event_artists ?? []) if (ea.artist) names.set(slugify(ea.artist.name), ea.artist.name);
  names.delete("");

  const djGenres = new Map();
  const toLookUp = [];
  for (const [slug, name] of names) {
    const artist = artistBySlug.get(slug);
    const own = (artist?.artist_genres ?? []).map((x) => x.genre?.slug).filter(Boolean);
    if (own.length) {
      djGenres.set(slug, own); // set by an admin (or earlier): always wins
      continue;
    }
    const l = lookupBySlug.get(slug);
    if (l && Date.now() - new Date(l.checked_at).getTime() < RECHECK_DAYS * 86400e3) {
      if (l.genres.length) djGenres.set(slug, l.genres);
      continue;
    }
    toLookUp.push([slug, name]);
  }

  let looked = 0;
  let foundDjs = 0;
  for (const [slug, name] of toLookUp.slice(0, MAX_LOOKUPS)) {
    let hit;
    try {
      hit = await lookupDj(name);
    } catch (e) {
      console.log(`Opzoeken gestopt: ${e.message}`);
      break;
    }
    if (!hit) continue;
    const g = hit.genres;
    looked++;
    await db("dj_genre_lookups?on_conflict=slug", {
      method: "POST",
      headers: { prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify([{ slug, name, genres: g, source: hit.source, checked_at: new Date().toISOString() }]),
    });
    if (g.length) {
      foundDjs++;
      djGenres.set(slug, g);
      // DJ already on the site without genres: give the DJ page these genres too.
      const artist = artistBySlug.get(slug);
      if (artist) {
        await db("artist_genres?on_conflict=artist_id,genre_id", {
          method: "POST",
          headers: { prefer: "resolution=ignore-duplicates,return=minimal" },
          body: JSON.stringify(g.filter((x) => idOf.has(x)).map((x) => ({ artist_id: artist.id, genre_id: idOf.get(x) }))),
        });
      }
    }
  }
  console.log(`${names.size} DJ's in line-ups, ${looked} opgezocht (MusicBrainz/Wikidata) (${foundDjs} met genre), ${toLookUp.length - Math.min(toLookUp.length, MAX_LOOKUPS)} voor later.`);

  const eventGenres = (title, djNames) => {
    const count = new Map();
    for (const n of djNames) for (const g of djGenres.get(slugify(n)) ?? []) count.set(g, (count.get(g) ?? 0) + 1);
    if (!count.size) return null; // no DJ info: keep what the import found
    const ranked = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g);
    return [...new Set([...genresFromTitle(title, genres), ...ranked])].filter((g) => idOf.has(g));
  };
  const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

  let subsChanged = 0;
  for (const s of subs) {
    if (s.payload?.admin_edited) continue; // genres chosen by hand in Beheer
    const g = eventGenres(s.payload?.name, (s.payload?.lineup ?? []).flatMap(lineupNames));
    if (!g || same(g, s.payload?.genres ?? [])) continue;
    await db(`event_submissions?id=eq.${s.id}`, {
      method: "PATCH",
      headers: { prefer: "return=minimal" },
      body: JSON.stringify({ payload: { ...s.payload, genres: g } }),
    });
    subsChanged++;
  }

  let eventsChanged = 0;
  for (const e of events) {
    // Edited by an admin after our last change: hands off.
    if (e.auto_genres_at && new Date(e.updated_at).getTime() > new Date(e.auto_genres_at).getTime() + 10e3) continue;
    const lineup = [...(e.event_artists ?? [])].sort((a, b) => a.position - b.position).map((x) => x.artist?.name).filter(Boolean);
    const g = eventGenres(e.name, lineup);
    if (!g) continue;
    const current = (e.event_genres ?? []).map((x) => x.genre?.slug).filter(Boolean);
    if (!same(g, current)) {
      await db(`event_genres?event_id=eq.${e.id}`, { method: "DELETE", headers: { prefer: "return=minimal" } });
      await db("event_genres", {
        method: "POST",
        headers: { prefer: "return=minimal" },
        body: JSON.stringify(g.map((x) => ({ event_id: e.id, genre_id: idOf.get(x) }))),
      });
      eventsChanged++;
    }
    await db(`events?id=eq.${e.id}`, { method: "PATCH", headers: { prefer: "return=minimal" }, body: JSON.stringify({ auto_genres_at: new Date().toISOString() }) });
  }
  console.log(`Genres aangepast: ${subsChanged} inzendingen, ${eventsChanged} events op de site.`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.log(`::warning title=Genres::${String(e?.message ?? e)}`);
  });
}
