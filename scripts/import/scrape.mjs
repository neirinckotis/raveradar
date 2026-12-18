// Reads upcoming events from an organizer's or club's own website.
//
// Order of attempts for one source (an agenda URL):
//   1. Event data in the page itself (schema.org JSON-LD, the format sites add for Google).
//   2. Event detail pages linked from the agenda, each read the same way.
//   3. A calendar feed (.ics) the site offers.
// Every request first checks robots.txt, and requests to one site are spaced out.
// No dependencies: runs on Node 20+.

import { belgianTime, parseSetLine, sortBySetTime } from "./timetable.mjs";
import { setTypeOf } from "./lineup.mjs";
export const USER_AGENT = "RavesBeBot/1.0 (+https://raves.be)";
import { countryCode, countryForCity, countryInText, countryName } from "./countries.mjs";

const MAX_PAGES_PER_SOURCE = 40;
const DELAY_MS = 1500;
const TIMEOUT_MS = 20000;

const EVENT_TYPES = new Set([
  "event", "musicevent", "danceevent", "festival", "socialevent", "theaterevent", "comedyevent",
  "exhibitionevent", "businessevent", "childrensevent", "educationevent", "foodevent", "literaryevent",
  "publicationevent", "saleevent", "screeningevent", "sportsevent", "visualartsevent", "eventseries",
]);

// ---------------------------------------------------------------------------
// HTTP with robots.txt and politeness
// ---------------------------------------------------------------------------
const robotsCache = new Map();
const lastHit = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function rawGet(url, accept = "text/html,application/xhtml+xml,text/calendar;q=0.9,*/*;q=0.8") {
  const host = new URL(url).host;
  const wait = (lastHit.get(host) ?? 0) + DELAY_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
  const res = await fetch(url, {
    headers: { "user-agent": USER_AGENT, accept, "accept-language": "nl-BE,nl;q=0.9,en;q=0.8,fr;q=0.7" },
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  return { status: res.status, url: res.url || url, text, type: res.headers.get("content-type") ?? "" };
}

/** Parses robots.txt into the rule group that applies to us. */
export function parseRobots(txt) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") {
      if (!lastWasAgent) groups.push((current = { agents: [], rules: [], delay: 0 }));
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (key === "allow" || key === "disallow") current.rules.push({ allow: key === "allow", path: value });
    if (key === "crawl-delay") current.delay = Number(value) || 0;
  }
  const mine = groups.find((g) => g.agents.some((a) => a !== "*" && "ravesbebot".includes(a)));
  return mine ?? groups.find((g) => g.agents.includes("*")) ?? { agents: [], rules: [], delay: 0 };
}

function ruleMatches(rulePath, path) {
  if (!rulePath) return false;
  const anchored = rulePath.endsWith("$");
  const pattern = rulePath.replace(/\$$/, "").split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*");
  return new RegExp("^" + pattern + (anchored ? "$" : "")).test(path);
}

/** Longest matching rule wins; Allow wins a tie. An empty Disallow allows everything. */
export function robotsAllows(group, path) {
  let best = null;
  for (const r of group.rules) {
    if (!r.path && !r.allow) continue;
    if (!ruleMatches(r.path, path)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  return !best || best.allow;
}

async function robotsFor(url) {
  const { origin } = new URL(url);
  if (!robotsCache.has(origin)) {
    let group = { agents: [], rules: [], delay: 0 };
    try {
      const r = await rawGet(`${origin}/robots.txt`, "text/plain,*/*");
      if (r.status >= 200 && r.status < 300 && !/<html/i.test(r.text.slice(0, 500))) group = parseRobots(r.text);
    } catch {
      // No robots.txt reachable: the usual convention is that everything is allowed.
    }
    robotsCache.set(origin, group);
  }
  return robotsCache.get(origin);
}

export class Blocked extends Error {}

/** True when robots.txt lets us fetch this URL. */
export async function allowedByRobots(url) {
  const u = new URL(url);
  return robotsAllows(await robotsFor(url), u.pathname + u.search);
}

/** Fetches a page if robots.txt allows it. Throws Blocked when it does not. */
export async function politeGet(url) {
  const u = new URL(url);
  const robots = await robotsFor(url);
  if (!robotsAllows(robots, u.pathname + u.search)) throw new Blocked(`robots.txt verbiedt ${u.pathname}`);
  if (robots.delay > DELAY_MS / 1000) {
    const wait = (lastHit.get(u.host) ?? 0) + robots.delay * 1000 - Date.now();
    if (wait > 0) await sleep(Math.min(wait, 30000));
  }
  return rawGet(url);
}

// ---------------------------------------------------------------------------
// HTML helpers
// ---------------------------------------------------------------------------
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", eacute: "é", egrave: "è", euml: "ë", agrave: "à", ccedil: "ç", ouml: "ö", uuml: "ü", iuml: "ï" };
export function decodeEntities(s) {
  return String(s ?? "").replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

export function stripHtml(s) {
  return decodeEntities(String(s ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n\n").replace(/<[^>]+>/g, ""))
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** All JSON-LD objects on a page, flattened (@graph, arrays, ItemList entries). */
export function jsonLdObjects(html) {
  const out = [];
  const re = /<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    let data;
    const body = m[1].trim().replace(/^<!--|-->$/g, "").replace(/^\s*\/\/<!\[CDATA\[|\/\/\]\]>\s*$/g, "");
    try {
      data = JSON.parse(body);
    } catch {
      try {
        data = JSON.parse(body.replace(/[\u0000-\u001f]+/g, " "));
      } catch {
        continue;
      }
    }
    const walk = (node, depth = 0) => {
      if (!node || typeof node !== "object" || depth > 6) return;
      if (Array.isArray(node)) return node.forEach((n) => walk(n, depth + 1));
      out.push(node);
      if (node["@graph"]) walk(node["@graph"], depth + 1);
      if (node.itemListElement) walk([].concat(node.itemListElement).map((e) => e?.item ?? e), depth + 1);
      if (node.subEvent) walk(node.subEvent, depth + 1);
      if (node.event) walk(node.event, depth + 1);
      if (node.events) walk(node.events, depth + 1);
    };
    walk(data);
  }
  return out;
}

const typesOf = (o) => [].concat(o?.["@type"] ?? []).map((t) => String(t).toLowerCase().replace(/^.*[/#]/, ""));
export const isEvent = (o) => typesOf(o).some((t) => EVENT_TYPES.has(t)) && (o.startDate || o.startdate);

/** Links on the page that look like event detail pages on the same site. */
export function eventLinks(html, baseUrl) {
  const base = new URL(baseUrl);
  const seen = new Set();
  const re = /<a\b[^>]*href\s*=\s*["']([^"'#]+)["']/gi;
  let m;
  while ((m = re.exec(html))) {
    let u;
    try {
      u = new URL(decodeEntities(m[1]), base);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(u.protocol)) continue;
    if (u.host.replace(/^www\./, "") !== base.host.replace(/^www\./, "")) continue;
    const path = u.pathname.toLowerCase();
    if (path === base.pathname.toLowerCase() || /\.(jpe?g|png|gif|webp|pdf|svg|zip|mp3)$/.test(path)) continue;
    // A detail page sits one level below a section like /events/, /agenda/, /programma/ ...
    if (!/\/(events?|agenda|programm?a|program|line-?up|party|parties|feest|nights?|e|evenement(en)?|evenements?|kalender|calendar|tickets?|shows?)\/[^/]+/.test(path)) continue;
    if (/\/(page|category|categorie|tag|tags|genre|feed|archive|archief|past|verleden)\//.test(path)) continue;
    u.hash = "";
    seen.add(u.toString());
  }
  return [...seen];
}

/** URL of an iCalendar feed offered by the page. */
export function icsLink(html, baseUrl) {
  const m =
    html.match(/<link[^>]+type=["']text\/calendar["'][^>]*href=["']([^"']+)["']/i) ||
    html.match(/<link[^>]+href=["']([^"']+)["'][^>]*type=["']text\/calendar["']/i) ||
    html.match(/href=["']((?:webcal|https?):[^"']+\.ics[^"']*|\/[^"']+\.ics[^"']*|[^"':]+\?ical=1[^"']*)["']/i);
  if (!m) return null;
  try {
    return new URL(decodeEntities(m[1]).replace(/^webcal:/i, "https:"), baseUrl).toString();
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// iCalendar
// ---------------------------------------------------------------------------
function icsDate(value, params) {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, z] = m;
  const local = `${y}-${mo}-${d}T${h ?? "22"}:${mi ?? "00"}:${s ?? "00"}`;
  if (z) return `${local}Z`;
  const tz = params.match(/TZID=([^;:]+)/)?.[1];
  return withBrusselsOffset(local, tz && !/brussels|amsterdam|paris|berlin|europe/i.test(tz) ? null : "Europe/Brussels");
}

export function parseIcs(text, sourceUrl) {
  const lines = text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const events = [];
  let ev = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") ev = {};
    else if (line === "END:VEVENT") {
      if (ev?.start && ev.name) events.push(ev);
      ev = null;
    } else if (ev) {
      const m = line.match(/^([A-Z-]+)((?:;[^:]*)?):(.*)$/);
      if (!m) continue;
      const [, key, params, raw] = m;
      const value = raw.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");
      if (key === "SUMMARY") ev.name = value;
      if (key === "DTSTART") ev.start = icsDate(raw, params);
      if (key === "DTEND") ev.end = icsDate(raw, params);
      if (key === "LOCATION") ev.location = value;
      if (key === "DESCRIPTION") ev.description = value;
      if (key === "URL") ev.url = value;
      if (key === "UID") ev.uid = value;
    }
  }
  return events.map((e) => ({
    "@type": "Event",
    name: e.name,
    startDate: e.start,
    endDate: e.end,
    description: e.description,
    url: e.url || undefined,
    location: e.location ? { name: e.location.split(",")[0], address: e.location } : undefined,
    _id: e.uid ? `${sourceUrl}#${e.uid}` : undefined,
  }));
}

// ---------------------------------------------------------------------------
// Dates (Belgian local time)
// ---------------------------------------------------------------------------
/** "2026-12-20T23:00:00" in Brussels time -> ISO with the right offset (winter/summer time). */
export function withBrusselsOffset(local, tz = "Europe/Brussels") {
  if (!tz) return null;
  const asUtc = new Date(`${local}Z`);
  if (Number.isNaN(asUtc.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(asUtc);
  const get = (t) => Number(parts.find((p) => p.type === t)?.value);
  const shown = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second"));
  const offsetMs = shown - asUtc.getTime();
  return new Date(asUtc.getTime() - offsetMs).toISOString();
}

export function normalizeDate(value, fallbackHour = "22:00") {
  if (!value) return null;
  const s = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return withBrusselsOffset(`${s}T${fallbackHour}:00`);
  const noZone = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2})?)(?:\.\d+)?$/);
  if (noZone) return withBrusselsOffset(`${noZone[1]}T${noZone[2].length === 5 ? noZone[2] + ":00" : noZone[2]}`);
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// ---------------------------------------------------------------------------
// Line-up
// ---------------------------------------------------------------------------
const NOT_A_NAME = /ticket|presale|doorsale|door sale|info|practical|praktisch|route|facebook|instagram|resident advisor|soundcloud|spotify|youtube|tiktok|http|www\.|@|line-?up|a-z|hosted by|\broom\b|\bzaal\b|\bstage\b|\barea\b|more tba|^tba$|^tbc$|^\?$|and more|& more|en meer|buy|koop|^\d|€|eur\b|\d{1,2}[:.h]\d{2}|beware|scam|zero tolerance|18\+|\bid\b required|follow us|doors|deuren|^(home|about|over ons|highlights|events?|agenda|faq|merch|shop|contact|news|nieuws|menu|search|zoeken|login|account|cart|functional|preferences|statistics|marketing|accept|deny|save|view|manage|cookies?|privacy|terms|nl|en|fr|show all events|more info|meer info|back|terug)$/i;

/**
 * "Weval (DJ set)" -> "Weval", "Tobias / LIVE" -> "Tobias", "Wonka (DE)" -> "Wonka".
 * All night long / all day long is the kind of set, not part of the name: "Ben Klock all night long" -> "Ben Klock (ANL)".
 */
export function cleanArtist(raw) {
  let n = decodeEntities(String(raw ?? "")).replace(/\s+/g, " ").trim();
  const setType = setTypeOf(n);
  n = n.replace(/[([]?\s*\b(?:anl|adl|all[ -]?(?:night|day)[ -]?long)\b\s*[)\]]?/gi, " ").replace(/\s+/g, " ").trim();
  n = n.replace(/\s*\((?:dj[ -]?set|live|hybrid|vinyl|[a-z]{2}|all night long|a\/v|av|tba|tbc|tbd)\)\s*/gi, " ").trim();
  n = n.replace(/\s*\/\s*(?:live|all night long|hybrid|dj set|vinyl)\b.*$/i, "");
  n = n.replace(/\s+(?:live|\(live\)|dj set|all night long)$/i, "");
  n = n.replace(/^[-–—•·*>◥☾\s/]+|[-–—•·*<☾\s/]+$/g, "").trim();
  return n && setType ? `${n} (${setType.toUpperCase()})` : n;
}

/**
 * "A x B" -> ["A", "B"]; DJ's playing together stay one entry: "A b2b B" -> ["A B2B B"]
 * (the database gives each their own DJ page and remembers the B2B).
 */
function splitArtists(line) {
  return line
    .split(/\s+x\s+/i)
    .map((part) => part.split(/\s+(?:b[2-9]b|back[ -]to[ -]back|vs\.?|f2f)\s+/i).map(cleanArtist).filter(Boolean).join(" B2B "))
    .filter(Boolean);
}

function acceptNames(lines) {
  const out = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (/^(info|practical|praktisch|tickets?|bio|about|over|previous|next)$/i.test(line)) {
      if (out.length) break;
      continue;
    }
    if (NOT_A_NAME.test(line)) continue;
    // "DDRCK - FANTASM - JUUL EXLER b2b JO3Y3T - KLOFAMA" (one line, A-Z): split into names.
    const parts = line.split(/\s+[-–—•·|]\s+/);
    if (parts.length >= 3) {
      for (const n of parts.flatMap(splitArtists)) if (n.length >= 2 && /[\p{L}]/u.test(n) && !NOT_A_NAME.test(n) && !out.includes(n)) out.push(n);
      if (out.length >= 40) break;
      continue;
    }
    const short = cleanArtist(line);
    if (short.split(/\s+/).length > 6 || short.length > 60) {
      if (out.length) break; // a sentence after the names: the list is over
      continue;
    }
    if (!/[\p{L}\p{N}]/u.test(line)) continue; // "___", "•••"
    for (const n of splitArtists(line)) if (n.length >= 2 && /[\p{L}]/u.test(n) && !NOT_A_NAME.test(n) && !out.includes(n)) out.push(n);
    if (out.length >= 40) break;
  }
  return out;
}

const toLines = (html) =>
  decodeEntities(
    html
      .replace(/<[^>]*$/, "")
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\b[^>]*>|<\/(p|li|div|h[1-6]|span|tr|td)>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

/** The DJ's listed on an event page: artist-name elements, or the names under a "Line-up" heading. */
export function lineupFromHtml(html) {
  if (!html) return [];
  // Fuse and other sites mark every name.
  const marked = [...html.matchAll(/<(\w+)[^>]+class="[^"]*\bc-event-detail__artist-name\b[^"]*"[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => stripHtml(m[2]));
  if (marked.length) return acceptNames(marked);
  const body = html.replace(/<head[\s\S]*?<\/head>/i, "").replace(/<(nav|header|footer)\b[\s\S]*?<\/\1>/gi, " ");
  for (const m of body.matchAll(/>(?:&[a-z]+;|[^\w<&]){0,40}line[\s-]?up(?:\s*\(?a-z\)?)?(?:&[a-z]+;|[^\w<&]){0,40}</gi)) {
    if (/<a\b[^>]*>(?:\s|<[^>]+>)*$/i.test(body.slice(Math.max(0, m.index - 400), m.index + 1))) continue; // a menu link
    const after = body.slice(m.index + 1, m.index + 4000);
    const lines = toLines(after).slice(1);
    const names = acceptNames(lines);
    if (names.length) return names;
  }
  return [];
}

/**
 * A timetable on an event page: lines like "23:00 - 01:00 Charlotte de Witte" or
 * "Charlotte de Witte 23:00-01:00" under a Timetable / Line-up heading.
 * Returns [{ name, time }] in page order (at least two timed DJ's), or null.
 */
export function timetableFromHtml(html) {
  if (!html) return null;
  const body = html.replace(/<head[\s\S]*?<\/head>/i, "").replace(/<(nav|header|footer)\b[\s\S]*?<\/\1>/gi, " ");
  const lines = toLines(body);
  for (let i = 0; i < lines.length; i++) {
    if (!/^(?:\W{0,4})(time ?table|timings?|speel(?:uren|tijden|schema)|blokkenschema|schedule|line[\s-]?up)\b.{0,30}$/i.test(lines[i])) continue;
    const out = [];
    let misses = 0;
    for (const line of lines.slice(i + 1, i + 120)) {
      const set = parseSetLine(line);
      if (!set.time) {
        // Stage names, dates, "doors 22:00" between the sets are fine; a run of other text ends the list.
        if (out.length && ++misses > 4) break;
        continue;
      }
      misses = 0;
      if (/^(doors|deuren|einde|end|close|sluit)/i.test(set.name)) continue;
      for (const name of splitArtists(set.name)) {
        if (name.length < 2 || NOT_A_NAME.test(name) || out.some((o) => o.name === name)) continue;
        out.push({ name, time: set.time });
      }
      if (out.length >= 40) break;
    }
    if (out.length >= 2) return out;
  }
  return null;
}

/** "Fuse presents: Weval (DJ set) & NIKS" -> ["Weval", "NIKS"]; "AMAI" -> [] (an event name, not a DJ). */
export function lineupFromTitle(title, source = {}) {
  let t = String(title ?? "").trim();
  let named = false;
  const presents = t.match(/^.*?\b(presents|invites|pres\.)\s*:?\s+(.+)$/i);
  if (presents) {
    t = presents[2];
    // "Club Vaag presents HARDMAS" is a party name; "Club Vaag invites YVES DERUYTER" is a DJ.
    named = /invites/i.test(presents[1]) || /[,&]|\bw\//i.test(t);
  }
  const w = t.match(/\bw\/\s*(.+)$/i);
  if (w) { t = w[1]; named = true; }
  const venues = [source.venue, source.name, source.organizer_name].filter(Boolean).map((v) => v.toLowerCase().replace(/\s*klub$|\s*club$/, ""));
  const at = t.match(/^(.+?)\s+at\s+(\S.*)$/i);
  if (at && (venues.some((v) => at[2].toLowerCase().includes(v)) || /^(garage|kompass|komapss|fuse|vaag)/i.test(at[2]))) { t = at[1]; named = true; }
  if (!named) return [];
  const withoutSetType = t.replace(/\b(?:all[ -]?(?:night|day)[ -]?long)\b/gi, "");
  if (/\b(night|residency|nye|new year|party|festival|edition|showcase|label|curated|tba)\b/i.test(withoutSetType) && !/[,&]/.test(t)) return [];
  return t
    .split(/\s*,\s*|\s+&\s+|\s+and\s+|\s+en\s+/i)
    .flatMap(splitArtists)
    .filter((n) => n.length >= 2 && !/\b(night|residency|nye|tba)\b/i.test(n.replace(/\(anl\)|\(adl\)/gi, "")) && !NOT_A_NAME.test(n))
    .slice(0, 20);
}

// ---------------------------------------------------------------------------
// Turning a schema.org Event into a Raves.be submission payload
// ---------------------------------------------------------------------------
const CITY_ALIASES = {
  antwerp: "Antwerpen", anvers: "Antwerpen", antwerpen: "Antwerpen",
  ghent: "Gent", gand: "Gent", gent: "Gent",
  brussels: "Brussel", bruxelles: "Brussel", brussel: "Brussel", "brussels-capital": "Brussel",
  "city of brussels": "Brussel", "ville de bruxelles": "Brussel", "stad brussel": "Brussel",
  ixelles: "Elsene", elsene: "Elsene", anderlecht: "Anderlecht", "saint-gilles": "Sint-Gillis", "sint-gillis": "Sint-Gillis",
  schaerbeek: "Schaarbeek", schaarbeek: "Schaarbeek", forest: "Vorst", vorst: "Vorst", molenbeek: "Molenbeek",
  "sint-jans-molenbeek": "Molenbeek", "molenbeek-saint-jean": "Molenbeek", louvain: "Leuven", leuven: "Leuven",
  liege: "Luik", "liège": "Luik", luik: "Luik", bruges: "Brugge", brugge: "Brugge", malines: "Mechelen", mechelen: "Mechelen",
  courtrai: "Kortrijk", kortrijk: "Kortrijk", ostend: "Oostende", ostende: "Oostende", oostende: "Oostende", hasselt: "Hasselt",
};

export function normalizeCity(city) {
  if (!city) return null;
  const c = String(city).replace(/\s*\(.*\)\s*/g, "").replace(/^\d{4}\s+/, "").trim();
  return CITY_ALIASES[c.toLowerCase()] ?? c;
}

export function provinceForPostalCode(pc) {
  const n = Number(pc);
  if (!Number.isInteger(n) || n < 1000 || n > 9999) return null;
  if (n < 1300) return "Brussel";
  if (n < 1500) return "Waals-Brabant";
  if (n < 2000) return "Vlaams-Brabant";
  if (n < 3000) return "Antwerpen";
  if (n < 3500) return "Vlaams-Brabant";
  if (n < 4000) return "Limburg";
  if (n < 5000) return "Luik";
  if (n < 6000) return "Namen";
  if (n < 6600) return "Henegouwen";
  if (n < 7000) return "Luxemburg";
  if (n < 8000) return "Henegouwen";
  if (n < 9000) return "West-Vlaanderen";
  return "Oost-Vlaanderen";
}

const PROVINCE_FOR_CITY = { Antwerpen: "Antwerpen", Gent: "Oost-Vlaanderen", Brussel: "Brussel", Elsene: "Brussel", Anderlecht: "Brussel", "Sint-Gillis": "Brussel", Schaarbeek: "Brussel", Vorst: "Brussel", Molenbeek: "Brussel", Leuven: "Vlaams-Brabant", Mechelen: "Antwerpen", Brugge: "West-Vlaanderen", Kortrijk: "West-Vlaanderen", Oostende: "West-Vlaanderen", Hasselt: "Limburg", Luik: "Luik" };

const first = (v) => (Array.isArray(v) ? v[0] : v);
const str = (v, max = 500) => {
  const s = typeof v === "string" ? stripHtml(v) : typeof v === "number" ? String(v) : "";
  return s ? s.slice(0, max).trim() : null;
};
const absUrl = (v, base) => {
  const raw = typeof v === "string" ? v : v?.url ?? v?.contentUrl ?? v?.["@id"];
  if (!raw || typeof raw !== "string") return null;
  try {
    const u = new URL(decodeEntities(raw.trim()), base);
    return /^https?:$/.test(u.protocol) ? u.toString() : null;
  } catch {
    return null;
  }
};

function addressParts(loc) {
  const place = first(loc) ?? {};
  if (typeof place === "string") return { venue: str(place, 120) };
  const addr = first(place.address) ?? {};
  if (typeof addr === "string") {
    const nl = addr.match(/\b([1-9]\d{3}) ?([A-Z]{2})\s+([A-Za-zÀ-ÿ' -]+)/);
    const pc = nl ? null : addr.match(/\b(\d{4})\s+([A-Za-zÀ-ÿ' -]+)/);
    return {
      venue: str(place.name, 120),
      street: str(addr.split(",")[0], 120),
      postal_code: nl ? `${nl[1]} ${nl[2]}` : pc?.[1] ?? null,
      city: nl ? nl[3].trim() : pc ? pc[2].trim() : null,
      country: (nl ? "NL" : null) ?? countryInText(addr) ?? (/\bBE\b/.test(addr) ? "BE" : null),
    };
  }
  const country = first(addr.addressCountry);
  const countryText = str(typeof country === "object" ? country?.name ?? country?.identifier : country, 40);
  const rawPostal = String(addr.postalCode ?? "").trim();
  const code = countryCode(countryText) ?? (/^[1-9]\d{3} ?[A-Za-z]{2}$/.test(rawPostal) ? "NL" : null);
  return {
    venue: str(place.name, 120),
    street: str(addr.streetAddress, 120),
    // Belgian postcodes have 4 digits; abroad keep what the site gives ("1101 DS", "10115").
    postal_code: !code || code === "BE" ? rawPostal.match(/\d{4}/)?.[0] ?? null : rawPostal.slice(0, 10) || null,
    city: str(addr.addressLocality, 60),
    country: code ?? (countryText ? countryText : null),
  };
}

function guessType(o, text) {
  if (typesOf(o).includes("festival") || /\bfestival\b/i.test(text)) return "Festival";
  if (/\bopen[ -]?air\b/i.test(text)) return "Open air";
  if (/\bafter(party|movie)?\b/i.test(text) && !/aftermovie/i.test(text)) return "Afterparty";
  if (/\bwarehouse\b/i.test(text)) return "Warehouse";
  if (/\brave\b/i.test(text)) return "Rave";
  return "Clubnacht";
}

function lowestPrice(offers) {
  const list = [].concat(offers ?? []).flatMap((o) => [o, ...[].concat(o?.offers ?? [])]);
  const prices = list
    .flatMap((o) => [o?.lowPrice, o?.price, o?.priceSpecification?.price])
    .map((p) => Number(String(p ?? "").replace(",", ".").replace(/[^0-9.]/g, "")))
    .filter((p) => Number.isFinite(p) && p > 0 && p < 10000);
  if (prices.length) return Math.min(...prices);
  return list.some((o) => String(o?.price) === "0") ? 0 : null;
}

/**
 * Turns one schema.org Event into the payload of a submission. Returns null when
 * it is not usable (in the past, not in Belgium, no date or name).
 * `source` supplies defaults: organizer_name, venue, city, province, genres.
 */
/** "18/12 | AMAI — Club Vaag" -> "AMAI": drops a leading date and a trailing site / venue name. */
export function cleanTitle(raw, source) {
  let t = String(raw ?? "").trim();
  t = t.replace(/^\s*(?:(?:ma|di|wo|do|vr|za|zo|mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?\s*)?\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?\s*[|:·–—-]\s*/i, "");
  const names = [source.name, source.venue, source.organizer_name].filter(Boolean).map((n) => n.toLowerCase());
  const m = t.match(/^(.*\S)\s+[|–—-]\s+([^|–—-]+)$/);
  if (m && names.some((n) => m[2].toLowerCase().includes(n) || n.includes(m[2].toLowerCase().trim()))) t = m[1];
  return t.trim().slice(0, 140) || null;
}

// Venues that also program bands, talks or exhibitions: only their DJ / club nights are kept.
const DANCE_ONLY_HOSTS = /(^|\.)kinkystar\.com$/i;
const DANCE_NIGHT = /\b(dj'?s?|dj-?set|b2b|techno|house|disco|club ?night|clubnacht|rave|dance|electro\w*|drum ?(&|and|n) ?bass|dnb|jungl\w*|garage|breaks?|trance|acid|ebm|afterparty|all night long)\b/i;
// Websites of one yearly event, where the homepage is the event page.
const SINGLE_EVENT_HOSTS = /(^|\.)(extrema\.be)$/i;
// On the venue's own event page: its "Club Night" label or a DJ in the line-up.
const DJ_PAGE = /\b(club ?night|clubnacht|dj'?s?|dj-?set|b2b|all night long)\b/i;
const danceOnly = (source) => {
  try {
    return DANCE_ONLY_HOSTS.test(new URL(source.url).hostname);
  } catch {
    return false;
  }
};

export function toPayload(o, pageUrl, source) {
  const name = cleanTitle(str(o.name, 200), source);
  if (name && danceOnly(source) && !DANCE_NIGHT.test(`${name} ${str(o.description, 1500) ?? ""}`) && !DJ_PAGE.test(o._pageText ?? "")) return { skip: "geen DJ-avond" };
  const starts = normalizeDate(o.startDate ?? o.startdate);
  if (!name || !starts) return { skip: "geen naam of datum" };
  if (/^(agenda|events?|evenementen|programma|program(me)?|kalender|calendar|tickets|line-?up|home)$/i.test(name)) return { skip: "geen echt event" };
  const now = Date.now();
  const start = new Date(starts).getTime();
  if (start < now - 6 * 3600e3) return { skip: "voorbij" };
  if (start > now + 400 * 86400e3) return { skip: "te ver in de toekomst" };
  if (o.eventStatus && /cancel/i.test(String(o.eventStatus))) return { skip: "geannuleerd" };

  let ends = normalizeDate(o.endDate ?? o.enddate, "06:00");
  if (ends && new Date(ends).getTime() <= start) {
    // An end time before the start usually means "the next morning".
    const next = new Date(new Date(ends).getTime() + 86400e3);
    ends = next.getTime() > start && next.getTime() - start < 36 * 3600e3 ? next.toISOString() : null;
  }
  if (ends && new Date(ends).getTime() - start > 5 * 86400e3) ends = null;

  const addr = addressParts(o.location);
  // Events abroad are kept too (Otis): they go to the Nederland or Rest van de wereld feed.
  const parsedCity = normalizeCity(addr.city);
  const foundCity = parsedCity && !countryCode(parsedCity) ? parsedCity : null;
  const country = (addr.country && /^[A-Z]{2}$/.test(addr.country) ? addr.country : null)
    ?? (foundCity ? countryForCity(foundCity) : null)
    ?? (addr.country ? "ZZ" : null)
    ?? (!foundCity && source.city ? countryForCity(source.city) : null)
    ?? "BE";
  const city = foundCity ?? (country === "BE" || countryForCity(source.city) === country ? source.city : null) ?? null;
  const venue = addr.venue && addr.venue.toLowerCase() !== String(city).toLowerCase() ? addr.venue : source.venue ?? addr.venue;
  if (!venue || !city) return { skip: "locatie onbekend" };
  // Abroad the "province" is the country's name (an unknown country keeps the site's own spelling).
  const province = country !== "BE"
    ? country === "ZZ" ? addr.country : countryName(country)
    : provinceForPostalCode(addr.postal_code) ?? PROVINCE_FOR_CITY[city] ?? (countryForCity(source.city) ? null : source.province) ?? null;
  if (!province) return { skip: "provincie onbekend" };

  const url = absUrl(o.url, pageUrl) ?? (o["@id"] && /^https?:/.test(o["@id"]) ? absUrl(o["@id"], pageUrl) : null) ?? pageUrl;
  const offer = first([].concat(o.offers ?? []).filter(Boolean));
  const ticket = absUrl(offer?.url, pageUrl);
  const description = str(o.description, 3000);
  let lineup = [...new Set([].concat(o.performer ?? [], o.performers ?? []).map((p) => str(typeof p === "string" ? p : p?.name, 120)).filter(Boolean))]
    .filter((p) => !/\b\d{4}\b.*[a-z]|,.*\d|^\d{1,2}[:h]\d{2}/i.test(p) && p.toLowerCase() !== String(source.venue ?? "").toLowerCase())
    .slice(0, 40);
  if (!lineup.length) lineup = lineupFromTitle(name, source);
  // A timetable on the page wins: names in playing order with their set times.
  let lineupTimes;
  if (o._timetable?.length >= 2) {
    // DJ's of the line-up that the timetable leaves out stay, after the timed ones.
    const key = (n) => String(n).toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    const timed = new Set(o._timetable.map((x) => key(x.name)));
    const rest = lineup.filter((n) => !timed.has(key(n))).map((name) => ({ name, time: null }));
    const sets = sortBySetTime([...o._timetable, ...rest], belgianTime(starts));
    lineup = sets.map((x) => str(x.name, 120));
    lineupTimes = sets.map((x) => x.time);
  }
  const age = String(o.typicalAgeRange ?? "").match(/(\d{2})/)?.[1];
  const text = `${name} ${description ?? ""}`;

  return {
    external_id: o._id ?? url + (url === pageUrl ? `#${name}#${starts}` : ""),
    source_url: url,
    payload: {
      name,
      type: guessType(o, text),
      description,
      starts_at: starts,
      ends_at: ends,
      venue,
      street: addr.street ?? null,
      postal_code: addr.postal_code ?? null,
      city,
      province,
      country,
      genres: source.genres ?? [],
      lineup,
      ...(lineupTimes ? { lineup_times: lineupTimes } : {}),
      organizer_name: source.organizer_name ?? source.name,
      ticket_url: ticket ?? (url !== pageUrl ? url : null),
      website_url: url,
      instagram: null,
      facebook: null,
      price_from: lowestPrice(o.offers),
      min_age: age ? Math.min(99, Number(age)) : null,
      cover_url: absUrl(first(o.image), pageUrl),
    },
  };
}


// ---------------------------------------------------------------------------
// Fallbacks for pages without JSON-LD
// ---------------------------------------------------------------------------
const meta = (html, key) => {
  const re = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${key}["'][^>]*>`, "i");
  const tag = html.match(re)?.[0];
  return tag ? decodeEntities(tag.match(/content=["']([^"']*)["']/i)?.[1] ?? "") || null : null;
};


// Dates written out in the page text (nl / en / fr), for sites without structured data.
const MONTHS = {
  jan: 1, janv: 1, januari: 1, january: 1, janvier: 1, feb: 2, februari: 2, february: 2, fevrier: 2, février: 2, fév: 2, fev: 2, févr: 2, fevr: 2,
  mrt: 3, maa: 3, maart: 3, mar: 3, march: 3, mars: 3, apr: 4, april: 4, avril: 4, avr: 4, mei: 5, may: 5, mai: 5,
  jun: 6, juni: 6, june: 6, juin: 6, jul: 7, juli: 7, july: 7, juillet: 7, juil: 7, aug: 8, augustus: 8, august: 8, août: 8, aout: 8,
  sep: 9, sept: 9, september: 9, septembre: 9, okt: 10, oct: 10, oktober: 10, october: 10, octobre: 10,
  nov: 11, november: 11, novembre: 11, dec: 12, december: 12, décembre: 12, decembre: 12, déc: 12,
};
const MONTH_RE = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");

/** Visible text of the main part of a page (no scripts, menus or footers). */
export function mainText(html) {
  let h = html.replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, " ");
  const main = h.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? h.match(/<article[\s\S]*?<\/article>/i)?.[0];
  if (main) h = main;
  else h = h.replace(/<(nav|header|footer)[\s\S]*?<\/\1>/gi, " ");
  return stripHtml(h).replace(/\s+/g, " ");
}

/**
 * Year for a date written without one ("za 13 feb"). A date that already passed this year is only
 * moved to next year when that is at most 6 months away; otherwise it is an old event (null).
 */
function inferYear(month, day, now = new Date()) {
  const y = now.getFullYear();
  const candidate = Date.UTC(y, month - 1, day);
  if (candidate >= now.getTime() - 7 * 86400e3) return y;
  return Date.UTC(y + 1, month - 1, day) - now.getTime() <= 183 * 86400e3 ? y + 1 : null;
}

/** Finds the event date (and start time) written in the text. Returns a local "YYYY-MM-DDTHH:MM" or null. */
export function dateFromText(fullText, title = "") {
  // Look right around the event's own title, and not at "other upcoming events" further down.
  let text = fullText;
  const head = title.trim().slice(0, 30).toLowerCase();
  const at = head.length >= 4 ? text.toLowerCase().indexOf(head) : -1;
  if (at > 0) text = text.slice(Math.max(0, at - 80));
  const stop = text.slice(60).search(/other upcoming|upcoming (events|shows)|more events|andere events|meer events|binnenkort|ook leuk|you may also like|autres événements|prochains événements|show all events/i);
  if (stop > -1) text = text.slice(0, stop + 60);
  text = text.slice(0, 1500);
  const found = [];
  const add = (idx, len, y, m, d) => {
    if (m < 1 || m > 12 || d < 1 || d > 31) return;
    const year = y ? (y < 100 ? 2000 + y : y) : inferYear(m, d);
    if (!year) return;
    found.push({ idx, end: idx + len, key: `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` });
  };
  for (const x of text.matchAll(/\b(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?\b/g)) {
    if (!x[3] && !/\b(za|zo|vr|do|wo|di|ma|sat|sun|fri|thu|wed|tue|mon|sa|di|ve|je|me|lu)[a-z]*\.?\s*$/i.test(text.slice(Math.max(0, x.index - 12), x.index))) continue;
    add(x.index, x[0].length, Number(x[3]), Number(x[2]), Number(x[1]));
  }
  const re = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th|e|er)?\\.?\\s+(${MONTH_RE})\\.?(?:\\s+(\\d{4}))?\\b`, "gi");
  for (const x of text.matchAll(re)) add(x.index, x[0].length, Number(x[3]), MONTHS[x[2].toLowerCase()], Number(x[1]));
  const re2 = new RegExp(`\\b(${MONTH_RE})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?(?:\\s+(\\d{4}))?\\b`, "gi");
  for (const x of text.matchAll(re2)) add(x.index, x[0].length, Number(x[3]), MONTHS[x[1].toLowerCase()], Number(x[2]));
  const now = Date.now() - 86400e3;
  const future = found.filter((f) => new Date(f.key).getTime() >= now).sort((a, b) => a.idx - b.idx);
  if (!future.length) return null;
  // The first future date in the text, if the page is not a list of many different dates.
  const distinct = new Set(future.map((f) => f.key));
  if (distinct.size > 3) return null;
  const pick = future[0];
  const after = text.slice(pick.end, pick.end + 160);
  const t = after.match(/\b([01]?\d|2[0-3])[:hu.]([0-5]\d)\b/) ?? after.match(/\b(1[89]|2[0-3])\s?-\s?\d{1,2}\s?(?:u|h)\b/) ?? after.match(/\b([01]?\d|2[0-3])\s?(?:u|h)\b/);
  const time = t ? `${t[1].padStart(2, "0")}:${t[2] ?? "00"}` : "22:00";
  return `${pick.key}T${time}`;
}

/** Microdata (itemprop="startDate"), Facebook event tags or a single <time datetime> on a detail page. */
export function heuristicEvent(html) {
  const itemStart = html.match(/itemprop=["']startDate["'][^>]*(?:content|datetime)=["']([^"']+)["']/i)?.[1]
    ?? html.match(/(?:content|datetime)=["']([^"']+)["'][^>]*itemprop=["']startDate["']/i)?.[1];
  const times = [...new Set([...html.matchAll(/<time[^>]+datetime=["'](\d{4}-\d{2}-\d{2}(?:[T ][0-9:]{5,8}[^"']*)?)["']/gi)].map((m) => m[1]))];
  const structured = itemStart ?? meta(html, "event:start_time") ?? (times.length >= 1 && times.length <= 2 ? times[0] : null);
  const h1 = stripHtml(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "");
  const name = meta(html, "og:title") ?? h1;
  if (!name) return null;
  const start = structured ?? dateFromText(mainText(html), h1 || name);
  if (!start) return null;
  const end = html.match(/itemprop=["']endDate["'][^>]*(?:content|datetime)=["']([^"']+)["']/i)?.[1] ?? meta(html, "event:end_time") ?? (times.length === 2 ? times[1] : null);
  return {
    "@type": "Event",
    name,
    startDate: start,
    endDate: end,
    description: meta(html, "og:description") ?? meta(html, "description"),
    image: pageImage(html),
  };
}

/** The page's main picture: social-media tags first, then the first big image in the content. */
export function pageImage(html) {
  const tagged = meta(html, "og:image") ?? meta(html, "og:image:url") ?? meta(html, "twitter:image") ?? meta(html, "twitter:image:src")
    ?? meta(html, "image") ?? html.match(/<link[^>]+rel=["']image_src["'][^>]*href=["']([^"']+)["']/i)?.[1];
  if (tagged) return decodeEntities(tagged);
  let body = html.replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, " ");
  body = body.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? body.match(/<article[\s\S]*?<\/article>/i)?.[0] ?? body.replace(/<(nav|header|footer)[\s\S]*?<\/\1>/gi, " ");
  for (const m of body.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    if (/logo|icon|avatar|sprite|emoji|spinner|loader/i.test(tag)) continue;
    const w = Number(tag.match(/\bwidth=["']?(\d+)/i)?.[1] ?? 0);
    if (w && w < 300) continue;
    const srcset = tag.match(/\b(?:data-)?srcset=["']([^"']+)["']/i)?.[1];
    const biggest = srcset?.split(",").map((x) => x.trim().split(/\s+/)).sort((a, b) => parseInt(b[1] ?? "0") - parseInt(a[1] ?? "0"))[0]?.[0];
    const src = biggest ?? tag.match(/\b(?:data-lazy-src|data-src|src)=["']([^"']+)["']/i)?.[1];
    if (src && !src.startsWith("data:")) return decodeEntities(src);
  }
  const bg = body.match(/background-image\s*:\s*url\((['"]?)([^'")]+)\1\)/i)?.[2];
  return bg ? decodeEntities(bg) : null;
}

/** Which kinds of event data a page carries (for the test run's report). */
export function pageSignals(html) {
  const sig = [];
  if (/application\/ld\+json/i.test(html)) sig.push(`ld+json(${[...new Set(jsonLdObjects(html).flatMap(typesOf))].slice(0, 5).join("/")})`);
  if (/itemprop=["']startDate/i.test(html)) sig.push("microdata");
  const t = (html.match(/<time[^>]+datetime=/gi) ?? []).length;
  if (t) sig.push(`${t}×<time>`);
  if (/__NEXT_DATA__/.test(html)) sig.push("next.js");
  if (/__NUXT__/.test(html)) sig.push("nuxt");
  if (/wp-content|wp-json/i.test(html)) sig.push("wordpress");
  if (/tribe-events|tribe_events/i.test(html)) sig.push("events-calendar");
  const vendors = ["shotgun", "paylogic", "eventbrite", "weeztix", "ticketmaster", "ra.co", "dice.fm", "eventix", "tickettailor", "yourticketprovider", "fever"].filter((v) => html.toLowerCase().includes(v));
  if (vendors.length) sig.push(`tickets:${vendors.join("/")}`);
  if (meta(html, "og:title")) sig.push("og");
  return sig.join(" ");
}

/** WordPress "The Events Calendar" plugin: a public JSON list of upcoming events. */
export async function tribeEvents(origin) {
  const r = await politeGet(`${origin}/wp-json/tribe/events/v1/events?per_page=50`);
  if (r.status >= 400 || !/^\s*\{/.test(r.text)) return null;
  let data;
  try {
    data = JSON.parse(r.text);
  } catch {
    return null;
  }
  return (data.events ?? []).map((e) => ({
    "@type": "Event",
    name: decodeEntities(e.title),
    startDate: String(e.start_date ?? "").replace(" ", "T"),
    endDate: String(e.end_date ?? "").replace(" ", "T") || undefined,
    description: e.description,
    url: e.url,
    image: e.image?.url,
    offers: e.cost ? { price: e.cost_details?.values?.[0] ?? e.cost, url: e.website || undefined } : undefined,
    location: e.venue && !Array.isArray(e.venue)
      ? { name: decodeEntities(e.venue.venue ?? ""), address: { streetAddress: e.venue.address, postalCode: e.venue.zip, addressLocality: e.venue.city, addressCountry: e.venue.country } }
      : undefined,
  }));
}


// ---------------------------------------------------------------------------
// Site-specific readers, for agendas without any structured event data.
// Each returns schema.org-like Event objects (see toPayload).
// ---------------------------------------------------------------------------
/** Unwraps Google / Facebook redirect links to the real ticket shop. */
export function unwrapLink(href) {
  try {
    const u = new URL(decodeEntities(href));
    const inner = (/google\.[a-z.]+$/.test(u.hostname) && u.pathname === "/url" && (u.searchParams.get("url") || u.searchParams.get("q")))
      || (/(^|\.)facebook\.com$/.test(u.hostname) && u.pathname === "/l.php" && u.searchParams.get("u"));
    if (!inner) return u.toString();
    const clean = new URL(inner);
    clean.searchParams.delete("fbclid");
    return clean.toString();
  } catch {
    return null;
  }
}

const CUSTOM = {
  // WordPress page builder: rows of "18.12.26 | Om Unit (Electronica) | Tickets | Om Unit (UK) Mankiyan …".
  "traumclub.com": (html) => {
    const out = [];
    const seen = new Set();
    const body = html.replace(/<(script|style|svg|noscript)[\s\S]*?<\/\1>/gi, " ");
    const dates = [...body.matchAll(/<span[^>]*>\s*(\d{2})\.(\d{2})\.(\d{2})\s*<\/span>/g)];
    for (let i = 0; i < dates.length; i++) {
      const [, d, m, y] = dates[i];
      const seg = body.slice(dates[i].index + dates[i][0].length, Math.min(dates[i + 1]?.index ?? Infinity, dates[i].index + 8000));
      const cut = seg.search(/<\/a>/i);
      if (cut < 0) continue;
      const texts = (part) => [...part.matchAll(/<span[^>]*>([^<]*)/gi)].map((x) => decodeEntities(x[1]).replace(/\s+/g, " ").trim()).filter(Boolean);
      const head = texts(seg.slice(0, cut)).filter((x) => !/^(tickets|purchase|sold ?out)$/i.test(x));
      const genre = head.join(" ").match(/\(([^)]+)\)/)?.[1];
      const name = head.join(" ").replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
      if (!name || /traum pass/i.test(name)) continue;
      const key = `${y}${m}${d}${name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const ticket = seg.slice(0, cut + 4).match(/href="([^"]+)"/i)?.[1];
      const performer = texts(seg.slice(cut))
        .filter((x) => !/^(&|\+)?\s*(more|more tba|tba)$/i.test(x) && !/^[A-Z ]+ROOM$|^BALCONY$|^(program|title|date|dj's \/ event)$/i.test(x))
        .map((x) => x.replace(/\s*\((uk|fr|de|it|nl|be|dk|us|es|pt|ch|at|pl|se|no)\)$/i, "").replace(/\s*\(all night long\)$/i, ""))
        .flatMap((x) => x.split(/\s+b2b\s+/i))
        .slice(0, 30);
      out.push({
        "@type": "Event",
        name,
        startDate: `20${y}-${m}-${d}`,
        description: genre ? `Genre: ${genre}` : undefined,
        url: ticket ? decodeEntities(ticket) : undefined,
        offers: ticket ? { url: decodeEntities(ticket) } : undefined,
        performer: performer.length ? performer : undefined,
      });
    }
    return out;
  },
  // WordPress block theme: each event is a post in the list; the post date is the event date.
  // Only the category "Nightlife" (the hall also hosts talks, concerts and listening sessions).
  "clubwintercircus.be": (html) => {
    const out = [];
    const items = html.split(/(?=<li\b[^>]*class="[^"]*\bwp-block-post\b)/i).slice(1);
    for (const item of items) {
      const cls = item.match(/^<li\b[^>]*class="([^"]*)"/i)?.[1] ?? "";
      if (!/\bcategory-nightlife\b/.test(cls)) continue;
      const a = item.match(/<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
      const when = item.match(/<time[^>]*datetime="([^"]+)"/i)?.[1];
      if (!a || !when) continue;
      const img = item.match(/<img\b[^>]*>/i)?.[0] ?? "";
      const srcset = img.match(/srcset="([^"]+)"/i)?.[1];
      const image = srcset ? srcset.split(",").map((x) => x.trim().split(/\s+/)).sort((x, y) => parseInt(y[1]) - parseInt(x[1]))[0][0] : img.match(/src="([^"]+)"/i)?.[1];
      out.push({
        "@type": "Event",
        name: decodeEntities(stripHtml(a[2])),
        startDate: when,
        url: decodeEntities(a[1]),
        image: image ? decodeEntities(image) : undefined,
      });
    }
    return out;
  },
  // Webflow agenda: cards with "18 . 12", a title, a ticket link and a picture.
  "chinastraat.be": (html, pageUrl) => {
    const out = [];
    const cards = html.split(/(?=<div[^>]+role="listitem"[^>]*class="agenda_card-wrap)/i).slice(1);
    for (const card of cards) {
      const where = card.match(/data-filter-name="([^"]*)"/i)?.[1] ?? "";
      if (where && !/chinastraat/i.test(where)) continue; // Bar Bricolage = the summer bar, no club nights
      const parts = [...card.matchAll(/class="agenda_date_start[^"]*">([^<]*)</gi)].map((m) => m[1].trim()).filter((x) => /^\d+$/.test(x));
      const name = stripHtml(card.match(/class="agenda_title[^"]*">([\s\S]*?)<\/div>/i)?.[1] ?? "");
      if (parts.length < 2 || !name) continue;
      const [d, m] = parts.map(Number);
      const year = inferYear(m, d);
      if (!year) continue;
      const ticket = [...card.matchAll(/<a\b[^>]*href="([^"#][^"]*)"/gi)].map((x) => unwrapLink(x[1])).find(Boolean);
      const img = card.match(/<img\b[^>]*class="agenda_image"[^>]*>/i)?.[0] ?? card.match(/<img\b[^>]*>/i)?.[0] ?? "";
      const srcset = img.match(/srcset="([^"]+)"/i)?.[1];
      const image = srcset ? srcset.split(",").map((x) => x.trim().split(/\s+/)).sort((a, b) => parseInt(b[1]) - parseInt(a[1]))[0][0] : img.match(/src="([^"]+)"/i)?.[1];
      const slug = card.match(/data-modal-slug="([^"]+)"/i)?.[1];
      let performer = lineupFromHtml(card);
      if (!performer.length && slug) {
        const at = html.indexOf(`data-modal="${slug}"`);
        if (at > -1) {
          const next = html.indexOf('data-modal="', at + 12);
          performer = lineupFromHtml(html.slice(at, next > at ? Math.min(next, at + 12000) : at + 12000));
        }
      }
      out.push({
        "@type": "Event",
        name,
        startDate: `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
        url: slug ? `${pageUrl.replace(/#.*$/, "").replace(/\/$/, "")}/#${slug}` : undefined,
        offers: ticket ? { url: ticket } : undefined,
        image: image ? decodeEntities(image) : undefined,
        performer: performer.length ? performer : undefined,
      });
    }
    return out;
  },
};

export function customEvents(html, pageUrl) {
  const host = new URL(pageUrl).hostname.replace(/^www\./, "");
  return CUSTOM[host]?.(html, pageUrl) ?? null;
}

// ---------------------------------------------------------------------------
// One source
// ---------------------------------------------------------------------------
/**
 * Reads one source. Returns { events: [{external_id, source_url, payload}], log: string[], method }.
 * Never throws for site problems; those end up in `log` and `error`.
 */
export async function scrapeSource(source) {
  const log = [];
  const found = new Map();
  let pages = 0;
  let method = null;
  const skipped = {};
  const signals = [];

  const take = (objects, pageUrl) => {
    let n = 0;
    for (const o of objects.filter(isEvent)) {
      const r = toPayload(o, pageUrl, source);
      if (r.skip) {
        skipped[r.skip] = (skipped[r.skip] ?? 0) + 1;
        continue;
      }
      if (!found.has(r.external_id)) {
        found.set(r.external_id, r);
        n++;
      }
    }
    return n;
  };

  try {
    const page = await politeGet(source.url);
    pages++;
    if (page.status >= 400) throw new Error(`pagina gaf fout ${page.status}`);

    if (/text\/calendar/i.test(page.type) || /^BEGIN:VCALENDAR/.test(page.text.trim())) {
      take(parseIcs(page.text, source.url), source.url);
      method = "ics";
    } else {
      const custom = customEvents(page.text, page.url);
      if (custom?.length) {
        take(custom, page.url);
        method = "maatwerk";
        log.push(`maatwerk: ${custom.length} events`);
      }
      const objects = custom?.length ? [] : jsonLdObjects(page.text);
      const onPage = objects.filter(isEvent);
      take(objects, page.url);
      if (onPage.length) method = "json-ld";
      log.push(`agenda: ${onPage.length} events in de pagina`);

      // Detail pages: when the agenda has no event data, or only thin data (no venue / line-up).
      const thin = onPage.length > 0 && onPage.every((o) => !o.location || !o.performer);
      if (!custom?.length && (!onPage.length || thin)) {
        const links = eventLinks(page.text, page.url).slice(0, MAX_PAGES_PER_SOURCE);
        log.push(`${links.length} mogelijke eventpagina's gevonden`);
        let hits = 0;
        for (const link of links) {
          if (pages >= MAX_PAGES_PER_SOURCE) break;
          try {
            const p = await politeGet(link);
            pages++;
            if (p.status >= 400) continue;
            let objs = jsonLdObjects(p.text).filter(isEvent);
            if (!objs.length) {
              const h = heuristicEvent(p.text);
              if (h) objs = [h];
              else if (hits === 0 && signals.length < 2) {
                signals.push(`${new URL(link).pathname}: ${pageSignals(p.text) || "niets"}`);
                if (process.env.DUMP_TEXT && signals.length === 1) signals.push(`TEKST: ${mainText(p.text).slice(0, 700)}`);
              }
            }
            if (objs.length) {
              hits++;
              // A detail page replaces the thin agenda entry for the same event.
              for (const o of objs) {
                if (danceOnly(source)) o._pageText = mainText(p.text).slice(0, 3000);
                if (!o.performer && !o.performers) {
                  const names = lineupFromHtml(p.text);
                  if (names.length) o.performer = names;
                }
                o._timetable = timetableFromHtml(p.text);
                const r = toPayload(o, p.url, source);
                if (r.skip) {
                  skipped[r.skip] = (skipped[r.skip] ?? 0) + 1;
                  continue;
                }
                for (const [k, v] of found) if (v.payload.name === r.payload.name && v.payload.starts_at === r.payload.starts_at) found.delete(k);
                found.set(r.external_id, r);
              }
            }
          } catch (e) {
            if (e instanceof Blocked) {
              log.push(`overgeslagen: ${e.message}`);
              break;
            }
          }
          if (hits === 0 && pages >= 6) break; // First pages hold no event data: stop early.
        }
        if (hits) method = method ? `${method}+detail` : "detail";
      }

      if (!found.size && /wp-content|wp-json/i.test(page.text)) {
        try {
          const list = await tribeEvents(new URL(page.url).origin);
          pages++;
          if (list?.length) {
            take(list, page.url);
            method = "wordpress-agenda";
            log.push(`wordpress-agenda: ${list.length} events`);
          }
        } catch {
          // no such plugin
        }
      }

      // Sites of a single yearly event (a festival): the homepage itself is the event page.
      if (!found.size && SINGLE_EVENT_HOSTS.test(new URL(page.url).hostname)) {
        const h = heuristicEvent(page.text);
        if (h) {
          // No line-up: a festival homepage lists dozens of acts in menus and sliders.
          take([h], page.url);
          if (found.size) method = "homepage";
        }
      }

      if (!found.size) {
        signals.unshift(`agenda: ${pageSignals(page.text) || "niets"}`);
        log.push(`signalen: ${signals.join(" ; ")}`);
        const nav = [...page.text.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]{0,80}?)<\/a>/gi)]
          .filter((m) => /agenda|events?|program|kalender|calendar|tickets|line-?up/i.test(m[1] + m[2]))
          .map((m) => m[1])
          .filter((v, i, a) => a.indexOf(v) === i)
          .slice(0, 8);
        if (nav.length) log.push(`agenda-links: ${nav.join(" ")}`);
        const ics = icsLink(page.text, page.url);
        if (ics) {
          log.push(`agenda-feed gevonden: ${ics}`);
          const feed = await politeGet(ics);
          pages++;
          if (feed.status < 400) {
            take(parseIcs(feed.text, ics), page.url);
            method = "ics";
          }
        }
      }
    }
  } catch (e) {
    const code = e?.cause?.code ?? "";
    const message = e instanceof Blocked
      ? e.message
      : e?.name === "TimeoutError" ? "site reageert niet"
      : code === "ENOTFOUND" ? "website-adres bestaat niet"
      : code ? `site onbereikbaar (${code})` : String(e?.message ?? e);
    return { events: [...found.values()], log, method, pages, skipped, error: message };
  }

  if (Object.keys(skipped).length) log.push(`overgeslagen: ${Object.entries(skipped).map(([k, v]) => `${v}× ${k}`).join(", ")}`);
  return {
    events: [...found.values()],
    log,
    method,
    pages,
    skipped,
    error: found.size || method ? null : "geen leesbare eventgegevens op deze pagina (maatwerk nodig)",
  };
}
