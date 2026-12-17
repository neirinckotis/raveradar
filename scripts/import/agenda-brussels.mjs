// agenda.brussels (visit.brussels) as an import source: the Brussels culture agenda, open data
// without a key (https://api.agenda.brussels/events). The full list is large and has no filters,
// so we read it page by page and keep only nightlife / electronic-music events.
// The events go through the same path as the club websites: they land in Inzendingen.
import { USER_AGENT, toPayload } from "./scrape.mjs";

const API = "https://api.agenda.brussels/events";
const PAGE = 400; // the API's maximum
const MAX_PAGES = 30;

// A Brussels event counts as a rave when its category says nightlife / clubbing / electronic,
// or its text mentions a DJ-genre. Seated shows and lessons are left out.
const NIGHTLIFE_CATEGORY = /night ?life|clubbing|soir[ée]e|party|feest|fuif|dj|electro|élektro|elektro|techno|house|dance/i;
const DANCE_TEXT = /\b(techno|house|drum ?(&|and|n) ?bass|dnb|jungle|trance|hardstyle|hardcore|gabber|rave|dj[- ]?set|clubnacht|club night|soirée électro|electronic music|musique électronique|elektronische muziek)\b/i;
const NOT_A_RAVE = /\b(cours|les(sen)?|lesson|workshop|atelier|initiation|kids|enfants|kinder|senior|salsa|bachata|tango|kizomba|swing|bal folk|line ?dance|thé dansant|tea ?dance|yoga|exposition|expositie|film|cinéma|cinema|théâtre|theater|tribute|orchestr|symphon|candlelight)\b/i;

export const isAgendaBrussels = (source) => /agenda\.brussels/i.test(source.url ?? "");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** First non-empty value among several possible field paths ("a.b.c"). */
function pick(obj, ...paths) {
  for (const p of paths) {
    let v = obj;
    for (const k of p.split(".")) v = v == null ? undefined : v[k];
    if (v != null && v !== "") return v;
  }
  return undefined;
}

/** A localized text: a string, {nl, fr, en}, or a list of {lang, value}. */
function text(v) {
  if (v == null) return null;
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return text(v.find((x) => /nl/i.test(x?.lang ?? x?.language ?? "")) ?? v[0]);
  if (typeof v === "object") return v.nl ?? v.en ?? v.fr ?? v.value ?? v.name ?? v.label ?? v.title ?? null;
  return String(v);
}

/** All category-ish words of an event, flattened to one string. */
function categories(e) {
  const raw = [pick(e, "category"), pick(e, "categories"), pick(e, "sub_type"), pick(e, "subType"), pick(e, "type"), pick(e, "types"), pick(e, "tags"), pick(e, "genre"), pick(e, "genres"), pick(e, "theme"), pick(e, "themes")];
  const out = [];
  const walk = (v) => {
    if (v == null) return;
    if (Array.isArray(v)) return v.forEach(walk);
    if (typeof v === "object") return Object.values(v).forEach(walk);
    out.push(String(v));
  };
  raw.forEach(walk);
  return out.join(" ");
}

/** Start/end of every session (an event can run on several dates). */
function sessions(e) {
  const list = pick(e, "dates", "sessions", "occurrences", "schedules", "date_list", "calendar");
  if (Array.isArray(list) && list.length) {
    return list.map((d) => {
      if (typeof d === "string") return { start: d };
      const day = pick(d, "date", "day");
      const start = pick(d, "start", "startDate", "start_date", "datetime_start", "from", "begin")
        ?? (day ? `${String(day).slice(0, 10)}T${String(pick(d, "start_time", "time", "hour") ?? "22:00").slice(0, 5)}` : undefined);
      const end = pick(d, "end", "endDate", "end_date", "datetime_end", "to", "until");
      return { start, end };
    }).filter((s) => s.start);
  }
  const start = pick(e, "start", "startDate", "start_date", "date_start", "date_from", "datestart");
  return start ? [{ start, end: pick(e, "end", "endDate", "end_date", "date_end", "date_to", "dateend") }] : [];
}

function asSchemaEvents(e) {
  const place = pick(e, "place", "venue", "location", "places.0", "locations.0") ?? {};
  const addr = pick(place, "address", "translations.nl.address") ?? place;
  const id = pick(e, "id", "uid", "event_id");
  const url = text(pick(e, "url", "link", "website", "translations.nl.url", "urls.nl")) ?? (id ? `https://agenda.brussels/nl/event/${id}` : null);
  const ticket = text(pick(e, "ticket_url", "ticketing", "tickets", "booking", "translations.nl.ticket_url", "translations.nl.ticketing_url"));
  const price = Number(String(pick(e, "price", "price_min", "prices.0.price", "translations.nl.price") ?? "").replace(",", ".").match(/\d+(\.\d+)?/)?.[0]);
  const base = {
    "@type": "Event",
    name: text(pick(e, "translations.nl.name", "translations.nl.title", "name", "title", "translations.fr.name", "translations.fr.title")),
    url,
    image: text(pick(e, "image", "image_url", "picture", "media.0.url", "media.0", "images.0.url", "images.0")),
    description: text(pick(e, "translations.nl.longdescr", "translations.nl.description", "translations.nl.shortdescr", "description", "translations.fr.longdescr", "translations.fr.description")),
    offers: ticket || Number.isFinite(price) ? { url: ticket, ...(Number.isFinite(price) && price > 0 ? { lowPrice: price } : {}) } : undefined,
    location: {
      name: text(pick(place, "translations.nl.name", "name", "title", "translations.fr.name")),
      address: {
        streetAddress: text(pick(addr, "street", "streetAddress", "address", "translations.nl.street")) ?? undefined,
        postalCode: String(pick(addr, "zip", "zipcode", "postalCode", "postal_code", "postcode") ?? "") || undefined,
        addressLocality: text(pick(addr, "translations.nl.city", "city", "locality", "addressLocality", "municipality", "translations.fr.city")) ?? "Brussel",
        addressCountry: "BE",
      },
    },
  };
  return sessions(e).slice(0, 12).map((s, i, all) => ({
    ...base,
    _id: `agenda-brussels:${id ?? base.name}${all.length > 1 ? `#${String(s.start).slice(0, 10)}` : ""}`,
    startDate: s.start,
    endDate: s.end,
  }));
}

/** Same shape as scrapeSource: { events, log, method, pages, error }. */
export async function agendaBrusselsEvents(source) {
  const log = [];
  const method = "agenda.brussels-api";
  const found = new Map();
  const skipped = {};
  const skip = (why) => { skipped[why] = (skipped[why] ?? 0) + 1; };
  const seenCategories = new Map();
  let pages = 0;
  let total = 0;
  try {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const res = await fetch(`${API}?size=${PAGE}&page=${page}`, {
        headers: { accept: "application/json", "user-agent": USER_AGENT },
        signal: AbortSignal.timeout(90000),
      });
      pages++;
      if (!res.ok) throw new Error(`agenda.brussels ${res.status}`);
      const data = await res.json();
      const list = Array.isArray(data) ? data : data.data ?? data.events ?? data.results ?? data.items ?? [];
      if (page === 1 && process.env.DUMP_TEXT) {
        log.push(`VELDEN: ${Object.keys(data).join(",")} | totalPages=${data.totalPages} results=${data.results}`);
        log.push(`VOORBEELD: ${JSON.stringify(list[0]).slice(0, 4000)}`);
      }
      total += list.length;
      for (const e of list) {
        const cats = categories(e);
        for (const c of cats.split(/\s{2,}|,/).map((x) => x.trim()).filter(Boolean)) seenCategories.set(c, (seenCategories.get(c) ?? 0) + 1);
        const objs = asSchemaEvents(e);
        const sample = `${objs[0]?.name ?? ""} ${objs[0]?.description ?? ""}`.slice(0, 1500);
        if (!NIGHTLIFE_CATEGORY.test(cats) && !DANCE_TEXT.test(sample)) { skip("geen nachtleven"); continue; }
        if (NOT_A_RAVE.test(`${objs[0]?.name ?? ""} ${cats}`)) { skip("geen rave"); continue; }
        for (const o of objs) {
          const r = toPayload(o, o.url ?? "https://agenda.brussels/", source);
          if (r.skip) { skip(r.skip); continue; }
          found.set(r.external_id, r);
        }
      }
      const totalPages = Number(data.totalPages ?? 0);
      if (!list.length || (totalPages && page >= totalPages)) break;
      await sleep(1500);
    }
  } catch (err) {
    return { events: [...found.values()], log, method, pages, error: String(err.message ?? err) };
  }
  log.push(`${total} events in agenda.brussels gelezen`);
  if (process.env.DUMP_TEXT) log.push(`CATEGORIEEN: ${[...seenCategories].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([k, n]) => `${k}=${n}`).join("; ")}`);
  const skips = Object.entries(skipped).map(([k, n]) => `${n}x ${k}`).join(", ");
  if (skips) log.push(`overgeslagen: ${skips}`);
  return { events: [...found.values()], log, method, pages, error: null };
}
