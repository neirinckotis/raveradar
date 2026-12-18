// Nightly import of events from organizer websites into Raves.be "Inzendingen".
//
//   node scripts/import/run.mjs                 reads the sources from the database and submits what it finds
//   node scripts/import/run.mjs --probe FILE    only reads the sites in FILE (JSON list) and prints the result
//
// Needs SUPABASE_SECRET_KEY (GitHub secret) for the first form. Nothing is published:
// every new event lands in Inzendingen, where an admin approves it.
import { readFile, appendFile } from "node:fs/promises";
import { pageImage, politeGet, scrapeSource } from "./scrape.mjs";
import { isOwnImage, mirrorImage } from "./images.mjs";
import { isTicketmaster, ticketmasterEvents } from "./ticketmaster.mjs";
import { isUitdatabank, uitdatabankEvents } from "./uitdatabank.mjs";
import { isAgendaBrussels, agendaBrusselsEvents } from "./agenda-brussels.mjs";
import { isBeat, beatEvents } from "./beat.mjs";
import { isRotterdamRave, isTegendraads, rotterdamRaveEvents, tegendraadsEvents } from "./sites.mjs";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://xnhpuxfkuzzedrbayqnj.supabase.co";
const KEY = process.env.SUPABASE_SECRET_KEY || "";
const inActions = Boolean(process.env.GITHUB_ACTIONS);

const summary = [];
const note = (level, title, msg) => {
  console.log(`${title}: ${msg}`);
  if (inActions) console.log(`::${level} title=${title.replace(/[,:\n]/g, " ")}::${msg.replace(/\n/g, " | ")}`);
};

async function db(path, init = {}) {
  const headers = { apikey: KEY, "content-type": "application/json", ...(init.headers ?? {}) };
  if (KEY.startsWith("eyJ")) headers.authorization = `Bearer ${KEY}`;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers });
  const body = await res.text();
  if (!res.ok) throw new Error(`database ${res.status}: ${body.slice(0, 300)}`);
  return body ? JSON.parse(body) : null;
}

/** Earlier imports (and events made from them) that still point at the organizer's own image. */
async function backfillImages() {
  const opts = { supabaseUrl: SUPABASE_URL, key: KEY };
  let fixed = 0;
  // Look up the picture again on the event's own page when the import found none.
  const findImage = async (page) => {
    if (!page) return null;
    try {
      const r = await politeGet(page);
      if (r.status >= 400) return null;
      const src = pageImage(r.text);
      return src ? new URL(src, r.url).toString() : null;
    } catch {
      return null;
    }
  };

  const subs = await db("event_submissions?select=id,payload,source_url&source=eq.import&status=eq.pending&limit=500");
  for (const s of subs) {
    let url = s.payload?.cover_url;
    if (!url && !s.payload?.image_checked) {
      url = await findImage(s.source_url);
      if (!url) {
        await db(`event_submissions?id=eq.${s.id}`, { method: "PATCH", headers: { prefer: "return=minimal" }, body: JSON.stringify({ payload: { ...s.payload, image_checked: true } }) });
        continue;
      }
    }
    if (!url || isOwnImage(url, SUPABASE_URL)) continue;
    const mirrored = await mirrorImage(url, opts);
    if (mirrored === s.payload?.cover_url) continue;
    await db(`event_submissions?id=eq.${s.id}`, {
      method: "PATCH",
      headers: { prefer: "return=minimal" },
      body: JSON.stringify({ payload: { ...s.payload, cover_url: mirrored } }),
    });
    fixed++;
  }
  const events = await db("events?select=id,cover_url,website_url&source=eq.import&limit=1000");
  for (const e of events) {
    if (isOwnImage(e.cover_url, SUPABASE_URL)) continue;
    const original = e.cover_url ?? (await findImage(e.website_url));
    if (!original) continue;
    const mirrored = await mirrorImage(original, opts);
    if (mirrored === e.cover_url) continue;
    await db(`events?id=eq.${e.id}`, { method: "PATCH", headers: { prefer: "return=minimal" }, body: JSON.stringify({ cover_url: mirrored }) });
    fixed++;
  }
  if (fixed) console.log(`Afbeeldingen overgezet: ${fixed}`);
}

/**
 * Waiting imports that got the source's own name as organizer (an agenda like agenda.brussels is
 * not the organizer) get the organizer found now.
 */
async function backfillOrganizers(source, found) {
  const byId = new Map(found.map((e) => [e.external_id, e.payload.organizer_name]));
  const subs = await db(`event_submissions?select=id,external_id,payload&status=eq.pending&import_source_id=eq.${source.id}&limit=500`);
  let n = 0;
  for (const s of subs) {
    const now = byId.get(s.external_id);
    const was = s.payload?.organizer_name;
    if (s.payload?.admin_edited || !now || now === was || (was && was !== source.name && was !== source.organizer_name)) continue;
    await db(`event_submissions?id=eq.${s.id}`, {
      method: "PATCH",
      headers: { prefer: "return=minimal" },
      body: JSON.stringify({ payload: { ...s.payload, organizer_name: now } }),
    });
    n++;
  }
  return n;
}

/**
 * The main picture of a club's own website (its og:image), used for events that have no poster.
 * Not for agendas and APIs that cover many venues: one picture would be wrong for all of them.
 */
const sourceImages = new Map();
async function sourceImage(source) {
  if (isTicketmaster(source) || isUitdatabank(source) || isAgendaBrussels(source)) return null;
  if (sourceImages.has(source.id ?? source.name)) return sourceImages.get(source.id ?? source.name);
  let url = null;
  try {
    const home = new URL(source.url).origin + "/";
    const r = await politeGet(home);
    const src = r.status < 400 ? pageImage(r.text) : null;
    url = src ? new URL(src, r.url).toString() : null;
  } catch {
    url = null;
  }
  sourceImages.set(source.id ?? source.name, url);
  return url;
}

/**
 * Imports of this source without any picture get the club's default picture: waiting ones, and
 * ones already on the site (approved before the default existed). A picture someone set stays.
 */
async function backfillDefaultImage(source) {
  const subs = await db(`event_submissions?select=id,payload&status=eq.pending&import_source_id=eq.${source.id}&limit=500`);
  const bare = subs.filter((s) => !s.payload?.cover_url);
  const approved = await db(`event_submissions?select=event_id&status=eq.approved&event_id=not.is.null&import_source_id=eq.${source.id}&limit=1000`);
  const ids = [...new Set(approved.map((s) => s.event_id))];
  const live = [];
  for (let i = 0; i < ids.length; i += 100) {
    live.push(...(await db(`events?select=id&cover_url=is.null&id=in.(${ids.slice(i, i + 100).join(",")})`)));
  }
  if (!bare.length && !live.length) return 0;
  const img = await sourceImage(source);
  if (!img) return 0;
  const mirrored = await mirrorImage(img, { supabaseUrl: SUPABASE_URL, key: KEY });
  if (!mirrored) return 0;
  for (const s of bare) {
    await db(`event_submissions?id=eq.${s.id}`, {
      method: "PATCH",
      headers: { prefer: "return=minimal" },
      body: JSON.stringify({ payload: { ...s.payload, cover_url: mirrored } }),
    });
  }
  for (const e of live) {
    // cover_url=is.null again in the filter: never overwrite a picture set in the meantime.
    await db(`events?id=eq.${e.id}&cover_url=is.null`, {
      method: "PATCH",
      headers: { prefer: "return=minimal" },
      body: JSON.stringify({ cover_url: mirrored }),
    });
  }
  return bare.length + live.length;
}

/**
 * Earlier imports (waiting or already on the site) without a line-up get the one found now.
 * A timetable published later adds the set times (unless an admin already set them).
 */
let importedEvents = null;
async function backfillLineups(source, found) {
  const withLineup = found.filter((e) => e.payload.lineup?.length);
  const byUrl = new Map(withLineup.map((e) => [e.source_url, e]));
  const byId = new Map(withLineup.map((e) => [e.external_id, e]));
  if (!byId.size) return 0;
  let n = 0;
  const subs = await db(`event_submissions?select=id,external_id,payload&status=eq.pending&import_source_id=eq.${source.id}&limit=500`);
  for (const s of subs) {
    const hit = byId.get(s.external_id);
    if (!hit) continue;
    const needsLineup = !s.payload?.lineup?.length;
    const newTimes = hit.payload.lineup_times?.length && !s.payload?.lineup_times?.length && !s.payload?.admin_edited;
    if (!needsLineup && !newTimes) continue;
    const payload = { ...s.payload, lineup: hit.payload.lineup };
    if (hit.payload.lineup_times?.length) payload.lineup_times = hit.payload.lineup_times;
    await db(`event_submissions?id=eq.${s.id}`, { method: "PATCH", headers: { prefer: "return=minimal" }, body: JSON.stringify({ payload }) });
    n++;
  }
  importedEvents ??= await db("events?select=id,website_url,event_artists(set_start)&source=eq.import&limit=2000");
  for (const e of importedEvents) {
    const hit = byUrl.get(e.website_url);
    if (!hit) continue;
    const listed = e.event_artists ?? [];
    const times = hit.payload.lineup_times?.length ? hit.payload.lineup_times : null;
    if (listed.length && (!times || listed.some((a) => a.set_start))) continue;
    const added = await db("rpc/import_set_lineup", {
      method: "POST",
      body: JSON.stringify({ p_event: e.id, p_names: hit.payload.lineup, ...(times ? { p_times: times } : {}) }),
    });
    if (added) {
      e.event_artists = hit.payload.lineup.map((_, i) => ({ set_start: times?.[i] ?? null }));
      n++;
    }
  }
  return n;
}

async function main() {
  const probeIdx = process.argv.indexOf("--probe");
  const probe = probeIdx > -1;
  let sources;
  if (probe) {
    sources = JSON.parse(await readFile(process.argv[probeIdx + 1], "utf8"));
  } else {
    if (!KEY) {
      note("error", "Geen sleutel", "SUPABASE_SECRET_KEY ontbreekt. Voeg hem toe als GitHub secret.");
      process.exit(1);
    }
    sources = await db("import_sources?select=*&active=eq.true&order=name");
  }
  const only = process.env.ONLY_SOURCE?.trim().toLowerCase();
  if (only) sources = sources.filter((s) => s.name.toLowerCase().includes(only));

  // Test runs: "dump": [urls] prints those pages' HTML in the log, to write a reader for a new site.
  if (probe) {
    for (const source of sources) {
      for (const url of source.dump ?? []) {
        try {
          const r = await politeGet(url);
          console.log(`===== DUMP ${url} (status ${r.status}, ${r.text.length} tekens) =====`);
          const html = r.text.replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/gi, "<script/>").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<svg[\s\S]*?<\/svg>/gi, "<svg/>").replace(/\s+/g, " ");
          for (let i = 0; i < Math.min(html.length, 60000); i += 2000) console.log(`DUMP| ${html.slice(i, i + 2000)}`);
        } catch (e) {
          console.log(`===== DUMP ${url}: ${e.message}`);
        }
      }
    }
  }

  let totalNew = 0;
  for (const source of sources) {
    const started = Date.now();
    const r = isTicketmaster(source) ? await ticketmasterEvents(source)
      : isUitdatabank(source) ? await uitdatabankEvents(source)
      : isAgendaBrussels(source) ? await agendaBrusselsEvents(source)
      : isBeat(source) ? await beatEvents(source)
      : isRotterdamRave(source) ? await rotterdamRaveEvents(source)
      : isTegendraads(source) ? await tegendraadsEvents(source)
      : await scrapeSource(source);
    const secs = ((Date.now() - started) / 1000).toFixed(0);
    let result = { new: 0, known: 0, duplicates: 0 };
    let error = r.error;
    if (!probe) {
      // Clubs without posters (like TRAUM): their own website picture is the default.
      const fallback = r.events.some((e) => !e.payload.cover_url) ? await sourceImage(source) : null;
      for (const e of r.events) {
        if (!e.payload.cover_url && fallback) e.payload.cover_url = fallback;
        if (e.payload.cover_url) e.payload.cover_url = await mirrorImage(e.payload.cover_url, { supabaseUrl: SUPABASE_URL, key: KEY });
      }
      try {
        result = await db("rpc/import_submit_events", {
          method: "POST",
          body: JSON.stringify({ p_source: source.id, p_items: r.events, p_error: error, p_method: r.method }),
        });
      } catch (e) {
        error = `opslaan mislukt: ${e.message}`;
      }
    }
    if (!probe && r.events.length) {
      try {
        const n = await backfillDefaultImage(source);
        if (n) r.log.push(`standaardfoto gezet bij ${n} events`);
      } catch (e) {
        console.log(`${source.name}: standaardfoto mislukt: ${e.message}`);
      }
      try {
        const n = await backfillLineups(source, r.events);
        if (n) r.log.push(`line-up aangevuld bij ${n} events`);
        const o = await backfillOrganizers(source, r.events);
        if (o) r.log.push(`organisator aangepast bij ${o} events`);
      } catch (e) {
        console.log(`${source.name}: line-up aanvullen mislukt: ${e.message}`);
      }
    }
    totalNew += result.new ?? 0;
    const line = probe
      ? `${r.events.length} events (${r.method ?? "geen"}, ${r.pages} pagina's, ${secs}s)${error ? ` FOUT: ${error}` : ""} | ${r.log.join(" | ")}`
      : `${r.events.length} gevonden, ${result.new} nieuw, ${result.known} al bekend, ${result.duplicates} dubbel${error ? ` | FOUT: ${error}` : ""}`;
    note(error && !r.events.length ? "warning" : "notice", source.name, line);
    if (probe) for (const e of r.events) console.log(`   - ${e.payload.starts_at} ${e.payload.name} @ ${e.payload.venue}, ${e.payload.city} (org: ${e.payload.organizer_name}) [${e.payload.lineup.map((n, i) => (e.payload.lineup_times?.[i] ? `${e.payload.lineup_times[i]} ${n}` : n)).join(", ")}]`);
    summary.push(`| ${source.name} | ${r.events.length} | ${probe ? r.method ?? "–" : result.new} | ${error ?? ""} |`);
  }

  if (!probe) await backfillImages();

  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(
      process.env.GITHUB_STEP_SUMMARY,
      [`## Import ${probe ? "(test)" : ""}`, "", `| Bron | Gevonden | ${probe ? "Methode" : "Nieuw"} | Probleem |`, "|---|---|---|---|", ...summary, ""].join("\n"),
    );
  }
  if (!probe) console.log(`Klaar: ${totalNew} nieuwe inzendingen.`);
}

main().catch((e) => {
  note("error", "Import gestopt", String(e?.message ?? e));
  process.exit(1);
});
