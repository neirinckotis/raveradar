// be•at venues (AFAS Dome, ex-Sportpaleis, and Lotto Arena; same platform as Vorst Nationaal and
// Trixxo Arena) as an import source. Their calendar is built in the browser, but every event page
// carries schema.org data and be•at's own genre codes, like "g-party:techno". Only parties in a
// rave genre are kept (Otis: Party > Dance, Drum & Bass, Dubstep, Harder Styles and the like),
// never concerts, shows, sports or nostalgia/pop parties.
import { jsonLdObjects, isEvent, lineupFromHtml, politeGet, timetableFromHtml, toPayload } from "./scrape.mjs";

const RAVE = new Set(["techno", "harder-styles", "drum-bass", "dubstep", "electronic", "house", "trance", "hardcore", "hardstyle", "edm", "bass", "dance", "tech-house", "psytrance", "jungle", "garage", "uk-garage", "minimal"]);
// Party genres that make it a sing-along or family party, even when "dance" is also ticked.
const NOT_RAVE = new Set(["nostalgia", "pop", "family", "ambiance", "schlager", "latin", "kids", "children"]);
const MAX_EVENTS = 120;

export const isBeat = (source) => /(afas-dome|sportpaleis|lotto-arena|vorst-nationaal|trixxo-arena)\.be/i.test(source.url ?? "");

/** be•at genre codes on an event page, e.g. ["g-party", "g-party:techno"]. */
export function beatGenres(html) {
  return [...new Set([...html.matchAll(/"(g-[a-z0-9-]+(?::[a-z0-9-]+)?)"/g)].map((m) => m[1]))];
}

/** Is this a rave by its be•at genres? */
export function isRaveByGenres(codes) {
  const party = codes.filter((c) => c.startsWith("g-party:")).map((c) => c.slice(8));
  if (!party.some((g) => RAVE.has(g))) return false;
  return !party.some((g) => NOT_RAVE.has(g));
}

/** Same shape as scrapeSource: { events, log, method, pages, error }. */
export async function beatEvents(source) {
  const log = [];
  const method = "beat-venue";
  const found = new Map();
  const skipped = {};
  const skip = (why) => { skipped[why] = (skipped[why] ?? 0) + 1; };
  let pages = 0;
  try {
    const origin = new URL(source.url).origin;
    const sm = await politeGet(`${origin}/sitemap.xml`);
    pages++;
    if (sm.status >= 400) throw new Error(`sitemap gaf fout ${sm.status}`);
    const base = new URL(sm.url).origin; // sportpaleis.be redirects to afas-dome.be
    // Dutch event pages only (the same events also exist under /fr/ and /en/).
    const urls = [...new Set([...sm.text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]).filter((u) => u.startsWith(`${base}/evenement/`)))].slice(0, MAX_EVENTS);
    log.push(`${urls.length} eventpagina's in de sitemap`);
    for (const url of urls) {
      const p = await politeGet(url);
      pages++;
      if (p.status >= 400) { skip(`fout ${p.status}`); continue; }
      const codes = beatGenres(p.text);
      if (!isRaveByGenres(codes)) { skip("geen rave-genre"); continue; }
      const genres = codes.filter((c) => c.startsWith("g-party:")).map((c) => c.slice(8));
      for (const o of jsonLdObjects(p.text).filter(isEvent)) {
        if (!o.performer) {
          const names = lineupFromHtml(p.text);
          if (names.length) o.performer = names;
        }
        o._timetable = timetableFromHtml(p.text);
        // The page only names the hall; the source knows its address.
        o.location = { name: source.venue, address: { addressLocality: source.city, addressCountry: "BE" } };
        const r = toPayload(o, url, source);
        if (r.skip) { skip(r.skip); continue; }
        r.external_id = `beat:${o["@id"] ?? url}`;
        r.payload.organizer_name = (typeof o.organizer === "object" ? o.organizer?.name : o.organizer) || r.payload.venue;
        r.payload.genres = [...new Set([...(r.payload.genres ?? []), ...genres.filter((g) => !["dance", "electronic"].includes(g)).map((g) => (g === "drum-bass" ? "drum-and-bass" : g))])];
        found.set(r.external_id, r);
      }
    }
  } catch (err) {
    return { events: [...found.values()], log, method, pages, error: String(err.message ?? err) };
  }
  const skips = Object.entries(skipped).map(([k, n]) => `${n}x ${k}`).join(", ");
  if (skips) log.push(`overgeslagen: ${skips}`);
  return { events: [...found.values()], log, method, pages, error: null };
}
