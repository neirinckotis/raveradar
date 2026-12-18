// agenda.brussels (visit.brussels) as an import source: the Brussels culture agenda, open data
// without a key (https://api.agenda.brussels/events). The API has no filters, so we read the
// whole list (about 12 pages of 400) and keep only club nights.
// The events go through the same path as the club websites: they land in Inzendingen.
import { USER_AGENT, toPayload } from "./scrape.mjs";

const API = "https://api.agenda.brussels/events";
const PAGE = 400; // the API's maximum
const MAX_PAGES = 25;
const CLUBBING = 57; // category "Clubbing"
const DANCE_TEXT = /\b(techno|house|drum ?(&|and|n) ?bass|dnb|jungle|trance|hardstyle|hardcore|gabber|rave|dj'?s?|dj[- ]?set|b2b|clubnacht|club ?night|soirée électro|electronic|électronique|elektronisch|disco|afro ?house|amapiano|garage)\b/i;
const NOT_A_RAVE = /\b(afterwork|30\+|dinner|diner|gala|nieuwjaars\w*|receptie|r[ée]ception|ap[ée]ro|singles|munch|twerk|cours|les(sen)?|lesson|workshop|atelier|initiation|kids|enfants|kinder|senior|salsa|bachata|tango|kizomba|swing|bal folk|line ?dance|thé dansant|tea ?dance|yoga|karaoke|quiz|blind test)\b/i;

export const isAgendaBrussels = (source) => /agenda\.brussels/i.test(source.url ?? "");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tr = (t) => t?.nl ?? t?.fr ?? t?.en ?? (t && Object.values(t).find(Boolean)) ?? null;
const catNames = (c) => [tr(c?.main?.translations), ...(c?.others?.translations?.nl ?? c?.others?.translations?.en ?? [])].filter(Boolean);

/** Sessions of one event; a session that starts at midnight right after another is the same night. */
function nights(dates) {
  const out = [];
  for (const d of [...(dates ?? [])].filter((x) => x.day && !x.is_canceled).sort((a, b) => `${a.day}${a.start}`.localeCompare(`${b.day}${b.start}`))) {
    const start = `${d.day}T${String(d.start ?? d.doors ?? "22:00").slice(0, 5)}`;
    const endTime = d.end_night_life ?? d.end;
    const prev = out[out.length - 1];
    const dayBefore = new Date(new Date(`${d.day}T12:00Z`).getTime() - 86400e3).toISOString().slice(0, 10);
    if (prev && prev.day === dayBefore && String(d.start ?? "").startsWith("00:")) {
      prev.end = endTime ? `${d.day}T${String(endTime).slice(0, 5)}` : prev.end;
      continue;
    }
    out.push({ day: d.day, start, end: endTime ? `${d.day}T${String(endTime).slice(0, 5)}` : null });
  }
  return out;
}

function asSchemaEvents(e) {
  const t = e.translations?.nl?.name ? e.translations.nl : e.translations?.fr?.name ? e.translations.fr : e.translations?.en ?? {};
  const place = e.place?.translations?.nl ?? e.place?.translations?.fr ?? {};
  const image = (e.media ?? []).find((m) => m.type === "poster" || m.type === "photo")?.link;
  const prices = (e.prices ?? []).map((p) => Number(p.value)).filter((n) => Number.isFinite(n) && n > 0);
  const performers = String(t.performers ?? "").split(/\s*(?:,|\/|&|\bb2b\b|\+|\n)\s*/i).map((x) => x.trim()).filter((x) => x && x.length < 60);
  const ticket = t.boxoffice_url ?? place.booking_url ?? t.website;
  const base = {
    "@type": "Event",
    name: t.name,
    url: t.agenda_url ?? `https://visit.brussels/nl/visitors/agenda/event-detail.${e.id}`,
    image,
    description: t.longdescr ?? t.shortdescr ?? null,
    performer: performers.length ? performers : undefined,
    offers: ticket || prices.length ? { url: ticket ?? undefined, ...(prices.length ? { lowPrice: Math.min(...prices) } : {}) } : undefined,
    location: {
      name: place.name,
      address: {
        streetAddress: place.address_line1 ?? undefined,
        postalCode: place.address_zip ?? undefined,
        addressLocality: place.address_city ?? undefined,
        addressCountry: "BE",
      },
    },
  };
  const all = nights(e.dates);
  return all.slice(0, 12).map((n) => ({
    ...base,
    _id: `agenda-brussels:${e.id}${all.length > 1 ? `#${n.day}` : ""}`,
    startDate: n.start,
    endDate: n.end,
  }));
}

function isClubNight(e) {
  const cats = catNames(e.categories).join(" ");
  const t = e.translations?.nl ?? e.translations?.fr ?? {};
  const text = `${t.name ?? ""} ${t.performers ?? ""} ${String(t.longdescr ?? t.shortdescr ?? "").slice(0, 1500)}`;
  if (NOT_A_RAVE.test(`${t.name ?? ""} ${cats}`)) return false;
  if (e.categories?.main?.id === CLUBBING || e.sub_type === "party") return true;
  // A concert or festival only when it is filed under "Electro, DJ" and the text agrees.
  return /electro, dj/i.test(cats) && DANCE_TEXT.test(text);
}

/** Same shape as scrapeSource: { events, log, method, pages, error }. */
export async function agendaBrusselsEvents(source) {
  const log = [];
  const method = "agenda.brussels-api";
  const found = new Map();
  const skipped = {};
  const skip = (why) => { skipped[why] = (skipped[why] ?? 0) + 1; };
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
      const list = data.data ?? [];
      total += list.length;
      for (const e of list) {
        if (e.is_permanent || e.is_canceled || !e.dates?.length) { skip("geen datum"); continue; }
        if (!isClubNight(e)) { skip("geen clubnacht"); continue; }
        for (const o of asSchemaEvents(e)) {
          const r = toPayload(o, o.url, source);
          if (r.skip) { skip(r.skip); continue; }
          // agenda.brussels only publishes the agenda: the organizer is the one it names, else the venue.
          r.payload.organizer_name = tr(e.organizer?.translations)?.name?.trim() || r.payload.venue;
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
  const skips = Object.entries(skipped).map(([k, n]) => `${n}x ${k}`).join(", ");
  if (skips) log.push(`overgeslagen: ${skips}`);
  return { events: [...found.values()], log, method, pages, error: null };
}
