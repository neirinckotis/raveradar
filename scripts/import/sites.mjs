// Readers for organizer sites without event data (no schema.org), written for one site each.
// Both organizers are Dutch: an event without a recognised foreign city counts as the Netherlands.
//   Rotterdam Rave (rotterdamrave.com/events): cards "date / title / line-up", details on the event page.
//   Tegendraads (wijzijntegendraads.nl): list "Event / Datum / Info", details on each event page.
import { cleanArtist, decodeEntities, politeGet, toPayload } from "./scrape.mjs";
import { countryForCity, foreignCityInText } from "./countries.mjs";

const MONTHS = { jan: 1, feb: 2, mrt: 3, maa: 3, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, dec: 12 };

/** "9 januari 2027" / "27 mrt 2027" / "09/01/2027" -> "2027-01-09". */
export function dutchDate(text) {
  const s = String(text ?? "").toLowerCase();
  let m = s.match(/\b(\d{1,2})\s+([a-z]{3})[a-z]*\.?\s+(\d{4})\b/);
  if (m && MONTHS[m[2]]) return `${m[3]}-${String(MONTHS[m[2]]).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = s.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
}

/** "13:00 - 23:00" -> ["13:00", "23:00"]. */
const times = (text) => [...String(text ?? "").matchAll(/\b(\d{1,2})[:.h](\d{2})\b/g)].map((m) => `${m[1].padStart(2, "0")}:${m[2]}`);

/** Visible text pieces of a page, in order (scripts, styles and the cookie banner left out). */
export function textPieces(html) {
  return html
    .replace(/<(script|style|svg|noscript|template)[\s\S]*?<\/\1>/gi, " ")
    .split(/<[^>]+>/)
    .map((t) => decodeEntities(t).replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** The piece right after a label ("Datum" -> "9 januari 2027"). */
function after(pieces, ...labels) {
  const i = pieces.findIndex((p) => labels.some((l) => p.toLowerCase() === l));
  return i > -1 ? pieces[i + 1] ?? null : null;
}

/** Start and end in local time, the end on the next day when it is earlier than the start. */
function startEnd(date, time) {
  const [from, to] = times(time);
  const startDate = `${date}T${from ?? "22:00"}`;
  let endDate = null;
  if (to) {
    const next = to <= (from ?? "22:00") ? new Date(Date.parse(`${date}T00:00:00Z`) + 86400e3).toISOString().slice(0, 10) : date;
    endDate = `${next}T${to}`;
  }
  return { startDate, endDate };
}

/** "Brabanthallen, Den Bosch" -> venue + city + country (NL unless the city is known abroad). */
function place(text, fallbackCity, description = "") {
  const parts = String(text ?? "").split(",").map((p) => p.trim()).filter(Boolean);
  const venue = parts[0] ?? null;
  let city = parts.length > 1 ? parts[parts.length - 1] : null;
  let country = city ? countryForCity(city) : null;
  if (!city) {
    // No city on the page: a foreign city in the text ("… DURO XXL in Barcelona") wins over the home town.
    const abroad = foreignCityInText(`${text} ${description}`);
    city = abroad?.city ?? fallbackCity ?? null;
    country = abroad?.country ?? null;
  }
  return { name: venue, address: { addressLocality: city, addressCountry: country ?? "NL" } };
}

const today = () => new Date(Date.now() - 86400e3).toISOString().slice(0, 10);

function result(found, log, method, pages, skipped, error = null) {
  const skips = Object.entries(skipped).map(([k, n]) => `${n}x ${k}`).join(", ");
  if (skips) log.push(`overgeslagen: ${skips}`);
  return { events: [...found.values()], log, method, pages, error };
}

function add(found, skipped, o, url, source) {
  const r = toPayload(o, url, source);
  if (r.skip) {
    skipped[r.skip] = (skipped[r.skip] ?? 0) + 1;
    return;
  }
  found.set(r.external_id, r);
}

// ---------------------------------------------------------------------------
// Rotterdam Rave
// ---------------------------------------------------------------------------
export const isRotterdamRave = (source) => /(^|\.)rotterdamrave\.com$/i.test(hostOf(source.url));

export async function rotterdamRaveEvents(source) {
  const log = [];
  const found = new Map();
  const skipped = {};
  let pages = 0;
  try {
    const list = await politeGet(new URL("/events", source.url).toString());
    pages++;
    if (list.status >= 400) throw new Error(`pagina gaf fout ${list.status}`);
    const cards = [...list.text.matchAll(/<a\b[^>]*href="(\/events\/[^"#?]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => {
      const pieces = textPieces(m[2]).filter((p) => !/^sold ?out$/i.test(p));
      const date = dutchDate(pieces[0]);
      return { url: new URL(m[1], list.url).toString(), date, name: pieces[1], lineup: pieces[2], image: m[2].match(/\ssrc="([^"]+)"/)?.[1] };
    });
    const upcoming = cards.filter((c) => c.date && c.name && c.date >= today());
    log.push(`${cards.length} events in de lijst, ${upcoming.length} aankomend`);
    for (const c of upcoming) {
      const page = await politeGet(c.url);
      pages++;
      const pieces = page.status < 400 ? textPieces(page.text) : [];
      const intro = pieces[pieces.findIndex((p) => p.toLowerCase() === "date") - 1] ?? "";
      const description = pieces.find((p) => p.length > 60) ?? intro;
      const performer = /^tba$/i.test(c.lineup ?? "") ? [] : (c.lineup ?? "").split(",").map(cleanArtist).filter(Boolean);
      add(found, skipped, {
        "@type": "Event",
        name: c.name,
        url: c.url,
        description,
        ...startEnd(dutchDate(after(pieces, "date")) ?? c.date, after(pieces, "time")),
        location: place(after(pieces, "venue"), source.city || "Rotterdam", description),
        image: decodeEntities(c.image ?? ""),
        performer,
      }, c.url, source);
    }
  } catch (err) {
    return result(found, log, "rotterdamrave", pages, skipped, String(err.message ?? err));
  }
  return result(found, log, "rotterdamrave", pages, skipped);
}

// ---------------------------------------------------------------------------
// Tegendraads
// ---------------------------------------------------------------------------
export const isTegendraads = (source) => /(^|\.)wijzijntegendraads\.nl$/i.test(hostOf(source.url));

// Words on Tegendraads pages that are not DJ names.
const NOT_DJ = /^(vs\.?|tickets?|ticketshop|final tickets|line-?up|ontdek|info|vervoer|contact|historie|\d+%.*|dit wil je niet missen|.*laatste kans.*|.*tickets gaan.*|pak nu je tickets|andere events|privacy|countdown|de tijd ramt door|tegendraads|tegenstrijdig|indoor|festival|overzicht|merchandise)$/i;

export function tegendraadsLineup(pieces) {
  const start = pieces.findIndex((p) => p === "SEC");
  if (start < 0) return [];
  const out = [];
  for (const p of pieces.slice(start + 1)) {
    if (/^(dit wil je niet missen|andere events|privacy)$/i.test(p) || (out.length && /^(indoor|tegenstrijdig|festival)$/i.test(p))) break;
    if (NOT_DJ.test(p) || /%|\bset\b/i.test(p) || p.length > 40) continue;
    const name = cleanArtist(p);
    if (name && !out.includes(name)) out.push(name);
  }
  return out.slice(0, 40);
}

export async function tegendraadsEvents(source) {
  const log = [];
  const found = new Map();
  const skipped = {};
  let pages = 0;
  try {
    const home = await politeGet(new URL("/", source.url).toString());
    pages++;
    if (home.status >= 400) throw new Error(`pagina gaf fout ${home.status}`);
    // Every "Info" link of the list is an event page.
    const links = [...new Set([...home.text.matchAll(/<a\b[^>]*href="([^"#?]+)"[^>]*>\s*(?:<[^>]+>\s*)*Info\s*</gi)].map((m) => new URL(m[1], home.url).toString()))];
    log.push(`${links.length} eventpagina's`);
    for (const url of links) {
      const page = await politeGet(url);
      pages++;
      if (page.status >= 400) continue;
      const pieces = textPieces(page.text);
      const date = dutchDate(after(pieces, "datum"));
      if (!date) {
        skipped["geen datum"] = (skipped["geen datum"] ?? 0) + 1;
        continue;
      }
      // Page title: "TEGENDRAADS Indoor | 9 januari 2027 | Brabanthallen, Den Bosch".
      const title = decodeEntities(page.text.match(/<title>([^<]*)<\/title>/i)?.[1] ?? "").split("|")[0].trim();
      const tagline = pieces.find((p) => p.length > 40 && !/cookie|browser/i.test(p));
      const age = after(pieces, "leeftijd");
      add(found, skipped, {
        "@type": "Event",
        name: /tegendraads/i.test(title) ? title : `Tegendraads ${title}`.trim(),
        url,
        description: tagline ?? null,
        ...startEnd(date, after(pieces, "tijd")),
        location: place(after(pieces, "waar"), source.city),
        image: page.text.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i)?.[1],
        performer: tegendraadsLineup(pieces),
        typicalAgeRange: age,
        offers: { url: page.text.match(/href="(https:\/\/[^"]*(?:paylogic|weeztix|eventix|ticketshop|indoor\.wijzijntegendraads)[^"]*)"/i)?.[1] },
      }, url, source);
    }
  } catch (err) {
    return result(found, log, "tegendraads", pages, skipped, String(err.message ?? err));
  }
  return result(found, log, "tegendraads", pages, skipped);
}

function hostOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}
