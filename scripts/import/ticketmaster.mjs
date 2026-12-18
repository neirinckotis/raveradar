// Ticketmaster Discovery API (free key, https://developer.ticketmaster.com) as an import source.
// Only Dance/Electronic events in Belgium, and only in the cities the site covers.
// The events go through the same path as the club websites: they land in Inzendingen.
import { normalizeCity, toPayload } from "./scrape.mjs";

const API = "https://app.ticketmaster.com/discovery/v2/events.json";
const DANCE_ELECTRONIC = "KnvZfZ7vAvF"; // Ticketmaster genre id "Dance/Electronic"
const CITY_GROUPS = {
  Antwerpen: ["Antwerpen"],
  Gent: ["Gent"],
  Brussel: ["Brussel", "Elsene", "Anderlecht", "Sint-Gillis", "Schaarbeek", "Vorst", "Molenbeek", "Etterbeek", "Sint-Joost-ten-Node", "Ukkel", "Laken"],
};
const EXTRA_CITY_NAMES = { etterbeek: "Etterbeek", "saint-josse-ten-noode": "Sint-Joost-ten-Node", uccle: "Ukkel", ukkel: "Ukkel", laeken: "Laken", laken: "Laken" };
const ALLOWED_CITIES = new Set(Object.values(CITY_GROUPS).flat());
// Dance/Electronic on Ticketmaster also holds seated shows; leave those out. Everything else
// still waits in Inzendingen for an admin.
const NOT_A_RAVE = /tribute|orchestr|symphon|candlelight|musical|cinema|film|kids|kinder|enfants|in concert|parking|vip upgrade|hotel/i;

export const isTicketmaster = (source) => /ticketmaster\./i.test(source.url ?? "");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function cityOf(venue) {
  const raw = venue?.city?.name ?? "";
  const extra = EXTRA_CITY_NAMES[raw.trim().toLowerCase()];
  return extra ?? normalizeCity(raw);
}

/** One Ticketmaster event -> the schema.org-like object that toPayload understands. */
function asSchemaEvent(e) {
  const v = e._embedded?.venues?.[0] ?? {};
  const start = e.dates?.start ?? {};
  const local = start.localDate ? `${start.localDate}T${(start.localTime ?? "22:00:00").slice(0, 5)}` : null;
  const image = [...(e.images ?? [])]
    .filter((i) => i.url && (i.ratio === "16_9" || !i.ratio))
    .sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]?.url;
  const price = e.priceRanges?.map((p) => p.min).filter((n) => Number.isFinite(n) && n > 0);
  return {
    _id: `ticketmaster:${e.id}`,
    "@type": "MusicEvent",
    name: e.name,
    startDate: local ?? start.dateTime,
    eventStatus: e.dates?.status?.code === "cancelled" ? "EventCancelled" : undefined,
    url: e.url,
    image,
    description: [e.info, e.pleaseNote].filter(Boolean).join("\n\n") || null,
    performer: (e._embedded?.attractions ?? []).map((a) => a.name),
    offers: e.url ? { url: e.url, ...(price?.length ? { lowPrice: Math.min(...price) } : {}) } : undefined,
    location: {
      name: v.name,
      address: {
        streetAddress: v.address?.line1,
        postalCode: v.postalCode,
        addressLocality: cityOf(v),
        addressCountry: v.country?.countryCode ?? "BE",
      },
    },
  };
}

function looksLikeRave(e) {
  const c = e.classifications?.[0] ?? {};
  const text = [e.name, c.subGenre?.name, c.subType?.name].filter(Boolean).join(" ");
  return c.genre?.id === DANCE_ELECTRONIC && !NOT_A_RAVE.test(text);
}

/** Same shape as scrapeSource: { events, log, method, pages, error }. */
export async function ticketmasterEvents(source) {
  const key = process.env.TICKETMASTER_API_KEY?.trim();
  const log = [];
  if (!key) return { events: [], log, method: "ticketmaster-api", pages: 0, error: "TICKETMASTER_API_KEY ontbreekt (GitHub secret)." };

  const found = new Map();
  const skipped = {};
  let pages = 0;
  try {
    for (let page = 0; page < 5; page++) {
      const q = new URLSearchParams({
        apikey: key,
        countryCode: "BE",
        genreId: DANCE_ELECTRONIC,
        size: "200",
        page: String(page),
        sort: "date,asc",
        locale: "*",
        startDateTime: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
      });
      const res = await fetch(`${API}?${q}`, { headers: { accept: "application/json" } });
      pages++;
      if (res.status === 401 || res.status === 403) throw new Error(`sleutel geweigerd (${res.status})`);
      if (!res.ok) throw new Error(`Ticketmaster ${res.status}`);
      const data = await res.json();
      for (const e of data._embedded?.events ?? []) {
        const city = cityOf(e._embedded?.venues?.[0]);
        if (!ALLOWED_CITIES.has(city)) { skipped["andere stad"] = (skipped["andere stad"] ?? 0) + 1; continue; }
        if (!looksLikeRave(e)) { skipped["geen rave"] = (skipped["geen rave"] ?? 0) + 1; continue; }
        const r = toPayload(asSchemaEvent(e), e.url ?? "https://www.ticketmaster.be/", source);
        if (r.skip) { skipped[r.skip] = (skipped[r.skip] ?? 0) + 1; continue; }
        r.payload.organizer_name = e.promoter?.name ?? r.payload.venue;
        const sub = e.classifications?.[0]?.subGenre?.name;
        if (sub && !/^(undefined|other|dance|electronic)$/i.test(sub)) r.payload.genres = [sub.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")];
        found.set(r.external_id, r);
      }
      const total = data.page?.totalPages ?? 0;
      if (page + 1 >= total) break;
      await sleep(400); // the free key allows 5 requests per second
    }
  } catch (err) {
    return { events: [...found.values()], log, method: "ticketmaster-api", pages, error: String(err.message ?? err) };
  }
  const skips = Object.entries(skipped).map(([k, n]) => `${n}x ${k}`).join(", ");
  if (skips) log.push(`overgeslagen: ${skips}`);
  return { events: [...found.values()], log, method: "ticketmaster-api", pages, error: null };
}
