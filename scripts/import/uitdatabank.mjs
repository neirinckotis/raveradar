// UiTdatabank (publiq) Search API as an import source: the official Flemish culture agenda.
// Only events with the theme "Dance music" (term 1.8.3.3.0) in Belgium, from today on.
// Needs a free client id from https://platform.publiq.be (GitHub secret UITDATABANK_CLIENT_ID).
// The events go through the same path as the club websites: they land in Inzendingen.
import { toPayload } from "./scrape.mjs";

const API = "https://search.uitdatabank.be/events/";
const DANCE_MUSIC = "1.8.3.3.0";
const PAGE = 100;
const MAX_PAGES = 10;
// The dance-music theme also holds dance lessons, kids' parties and seated shows; leave those out.
// Everything else still waits in Inzendingen for an admin.
const NOT_A_RAVE = /\b(les(sen)?|cursus|workshop|initiatie|kids|kinder|kleuter|jeugd(?!huis)|senior|65\+|line ?dance|stijldans|salsa|bachata|tango|zumba|ballet|volksdans|bal populaire|tea ?dance|thé dansant|schlager|tribute|orkest|orchestr|symfon|candlelight|film|voorstelling|theater)\b/i;

export const isUitdatabank = (source) => /uitdatabank\.be|uitinvlaanderen\.be/i.test(source.url ?? "");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A localized UiT text ({nl, fr, en, de}) or a plain string. */
const text = (v) => (v == null ? null : typeof v === "string" ? v : v.nl ?? v.en ?? v.fr ?? v.de ?? Object.values(v)[0] ?? null);

function idOf(e) {
  return String(e["@id"] ?? e.id ?? "").split("/").filter(Boolean).pop() ?? null;
}

function publicUrl(e) {
  const same = [].concat(e.sameAs ?? []).find((u) => /uitinvlaanderen\.be/.test(u));
  return same ?? `https://www.uitinvlaanderen.be/agenda/e/event/${idOf(e)}`;
}

/** One UiT event -> one schema.org-like object per date (an event can have several). */
function asSchemaEvents(e) {
  const loc = e.location ?? {};
  const addr = loc.address?.nl ?? loc.address?.fr ?? (loc.address && Object.values(loc.address)[0]) ?? {};
  const price = [].concat(e.priceInfo ?? []).map((p) => Number(p.price)).filter((n) => Number.isFinite(n) && n > 0);
  const base = {
    "@type": "MusicEvent",
    name: text(e.name),
    url: publicUrl(e),
    image: e.image ?? e.mediaObject?.[0]?.contentUrl,
    description: text(e.description),
    offers: e.bookingInfo?.url || price.length
      ? { url: e.bookingInfo?.url, ...(price.length ? { lowPrice: Math.min(...price) } : {}) }
      : undefined,
    location: {
      name: text(loc.name),
      address: {
        streetAddress: addr.streetAddress,
        postalCode: addr.postalCode,
        addressLocality: addr.addressLocality,
        addressCountry: addr.addressCountry ?? "BE",
      },
    },
    typicalAgeRange: e.typicalAgeRange,
  };
  const dates = Array.isArray(e.subEvent) && e.subEvent.length
    ? e.subEvent
    : [{ startDate: e.startDate, endDate: e.endDate, status: e.status }];
  const id = idOf(e);
  return dates
    .filter((d) => d.startDate)
    .slice(0, 12)
    .map((d, i) => ({
      ...base,
      _id: `uitdatabank:${id}${dates.length > 1 ? `#${i}` : ""}`,
      startDate: d.startDate,
      endDate: d.endDate,
      eventStatus: (d.status ?? e.status)?.type === "Unavailable" ? "EventCancelled" : undefined,
      offers: d.bookingInfo?.url ? { ...(base.offers ?? {}), url: d.bookingInfo.url } : base.offers,
    }));
}

/** Same shape as scrapeSource: { events, log, method, pages, error }. */
export async function uitdatabankEvents(source) {
  const key = process.env.UITDATABANK_CLIENT_ID?.trim();
  const log = [];
  const method = "uitdatabank-api";
  if (!key) return { events: [], log, method, pages: 0, error: "UITDATABANK_CLIENT_ID ontbreekt (GitHub secret)." };

  const found = new Map();
  const skipped = {};
  const skip = (why) => { skipped[why] = (skipped[why] ?? 0) + 1; };
  let pages = 0;
  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      const q = new URLSearchParams({
        "termIds[]": DANCE_MUSIC,
        addressCountry: "BE",
        dateFrom: new Date().toISOString().replace(/\.\d+Z$/, "+00:00"),
        embed: "true",
        limit: String(PAGE),
        start: String(page * PAGE),
      });
      const res = await fetch(`${API}?${q}`, { headers: { accept: "application/json", "x-client-id": key } });
      pages++;
      if (res.status === 401 || res.status === 403) throw new Error(`sleutel geweigerd (${res.status})`);
      if (!res.ok) throw new Error(`UiTdatabank ${res.status}`);
      const data = await res.json();
      const members = data.member ?? [];
      for (const e of members) {
        const name = text(e.name) ?? "";
        if (NOT_A_RAVE.test(`${name} ${text(e.description) ?? ""}`.slice(0, 600))) { skip("geen rave"); continue; }
        for (const o of asSchemaEvents(e)) {
          const r = toPayload(o, o.url, source);
          if (r.skip) { skip(r.skip); continue; }
          r.payload.organizer_name = text(e.organizer?.name) ?? r.payload.venue;
          found.set(r.external_id, r);
        }
      }
      if (page === 0) log.push(`${data.totalItems ?? members.length} dance-events in UiTdatabank`);
      if ((page + 1) * PAGE >= (data.totalItems ?? 0) || !members.length) break;
      await sleep(500);
    }
  } catch (err) {
    return { events: [...found.values()], log, method, pages, error: String(err.message ?? err) };
  }
  const skips = Object.entries(skipped).map(([k, n]) => `${n}x ${k}`).join(", ");
  if (skips) log.push(`overgeslagen: ${skips}`);
  return { events: [...found.values()], log, method, pages, error: null };
}
