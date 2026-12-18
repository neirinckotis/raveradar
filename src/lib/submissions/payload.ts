import { mediaUrl } from "@/lib/supabase/config";
import { parseSetLine, sortBySetTime } from "@/lib/events/set-times";
import { EVENT_TYPES, PROVINCES, slugify, type EventType, type Province } from "@/lib/taxonomy";
import { countryName } from "@/lib/regions";

/**
 * The event data a submission carries (event_submissions.payload). The same
 * shape is used when an admin adds or edits an event directly; the database
 * function apply_event_payload turns it into a published event.
 */
export type EventPayload = {
  name: string;
  type: EventType;
  description: string | null;
  starts_at: string;
  ends_at: string | null;
  venue: string;
  street: string | null;
  postal_code: string | null;
  city: string;
  /** Belgian province; abroad the country's name. */
  province: Province;
  /** ISO country code; missing = BE (older submissions). */
  country?: string;
  /** Genre slugs. */
  genres: string[];
  /** DJ names in running order. */
  lineup: string[];
  /** Set time per DJ in `lineup` ("23:00" or "23:00-01:00", Belgian time), null when unknown. Left out when there is no timetable. */
  lineup_times?: (string | null)[];
  organizer_name: string | null;
  ticket_url: string | null;
  website_url: string | null;
  instagram: string | null;
  facebook: string | null;
  price_from: number | null;
  min_age: number | null;
  cover_url: string | null;
};

/** What the form fields hold (all strings), for prefilling. */
export type EventFormValues = {
  name: string;
  type: string;
  description: string;
  date: string;
  start: string;
  end_date: string;
  end: string;
  venue: string;
  street: string;
  postal_code: string;
  city: string;
  province: string;
  country: string;
  genres: string[];
  lineup: string;
  organizer_id: string;
  organizer_name: string;
  ticket_url: string;
  website_url: string;
  instagram: string;
  facebook: string;
  price_from: string;
  min_age: string;
  cover_url: string;
};

export const EMPTY_FORM: EventFormValues = {
  name: "",
  type: "Clubnacht",
  description: "",
  date: "",
  start: "22:00",
  end_date: "",
  end: "06:00",
  venue: "",
  street: "",
  postal_code: "",
  city: "",
  province: "",
  country: "BE",
  genres: [],
  lineup: "",
  organizer_id: "",
  organizer_name: "",
  ticket_url: "",
  website_url: "",
  instagram: "",
  facebook: "",
  price_from: "",
  min_age: "",
  cover_url: "",
};

const TZ = "Europe/Brussels";

/** Offset of Belgian time from UTC at a given moment, in minutes (60 or 120). */
function brusselsOffset(at: Date) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: TZ, timeZoneName: "longOffset" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName")?.value;
  const m = name?.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  if (!m) return 60;
  return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0));
}

/** "2027-01-16" + "23:00" in Belgian time -> ISO string in UTC. */
export function belgianToIso(date: string, time: string) {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let ts = guess - brusselsOffset(new Date(guess)) * 60_000;
  ts = guess - brusselsOffset(new Date(ts)) * 60_000;
  return new Date(ts).toISOString();
}

/** ISO -> { date: "2027-01-16", time: "23:00" } in Belgian time. */
export function isoToBelgian(iso: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

export function payloadToForm(p: EventPayload, organizerId = ""): EventFormValues {
  const start = isoToBelgian(p.starts_at);
  const end = p.ends_at ? isoToBelgian(p.ends_at) : null;
  const nextDay = new Date(Date.parse(`${start.date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  // Only show an end date when it is not simply the same night.
  const endDate = end && end.date !== start.date && !(end.date === nextDay && end.time <= start.time) ? end.date : "";
  return {
    name: p.name,
    type: p.type,
    description: p.description ?? "",
    date: start.date,
    start: start.time,
    end_date: endDate,
    end: end?.time ?? "",
    venue: p.venue ?? "",
    street: p.street ?? "",
    postal_code: p.postal_code ?? "",
    city: p.city ?? "",
    // Abroad the province field holds the country's name; the form only needs it for countries it does not list.
    province: (p.country ?? "BE") === "BE" || !countryName(p.country) ? p.province ?? "" : "",
    country: p.country ?? "BE",
    genres: p.genres ?? [],
    lineup: (p.lineup ?? []).map((n, i) => (p.lineup_times?.[i] ? `${p.lineup_times[i]} ${n}` : n)).join("\n"),
    organizer_id: organizerId,
    organizer_name: p.organizer_name ?? "",
    ticket_url: p.ticket_url ?? "",
    website_url: p.website_url ?? "",
    instagram: p.instagram ?? "",
    facebook: p.facebook ?? "",
    // == null: imported payloads may leave these keys out altogether.
    price_from: p.price_from == null ? "" : String(p.price_from).replace(".", ","),
    min_age: p.min_age == null ? "" : String(p.min_age),
    cover_url: p.cover_url ?? "",
  };
}

export type FieldErrors = Partial<Record<keyof EventFormValues | "form", string>>;

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);

function cleanUrl(value: string) {
  if (!value) return null;
  const v = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const u = new URL(v);
    return u.hostname.includes(".") ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

function socialUrl(value: string, host: string) {
  if (!value) return null;
  if (/^@?[A-Za-z0-9._-]+$/.test(value) && !value.includes(".")) return `https://www.${host}/${value.replace(/^@/, "")}`;
  return cleanUrl(value);
}

/**
 * Reads and checks the event form. Returns either the payload or Dutch error
 * messages per field. `allowedGenres` holds the genre slugs that exist.
 */
export function parseEventForm(
  f: FormData,
  allowedGenres: string[],
  { requireFuture = true, keepCover }: { requireFuture?: boolean; /** An existing cover that may stay even if it is not in our storage. */ keepCover?: string | null } = {},
): { ok: true; payload: EventPayload; organizerId: string | null; values: EventFormValues } | { ok: false; errors: FieldErrors; values: EventFormValues } {
  const values: EventFormValues = {
    name: str(f, "name", 140),
    type: str(f, "type"),
    description: str(f, "description", 10000),
    date: str(f, "date"),
    start: str(f, "start"),
    end_date: str(f, "end_date"),
    end: str(f, "end"),
    venue: str(f, "venue", 120),
    street: str(f, "street", 120),
    postal_code: str(f, "postal_code", 10),
    city: str(f, "city", 60),
    province: str(f, "province"),
    country: str(f, "country", 2).toUpperCase() || "BE",
    genres: f.getAll("genres").map(String).filter((g) => allowedGenres.includes(g)),
    lineup: str(f, "lineup", 5000),
    organizer_id: str(f, "organizer_id"),
    organizer_name: str(f, "organizer_name", 120),
    ticket_url: str(f, "ticket_url", 500),
    website_url: str(f, "website_url", 500),
    instagram: str(f, "instagram", 500),
    facebook: str(f, "facebook", 500),
    price_from: str(f, "price_from", 10),
    min_age: str(f, "min_age", 3),
    cover_url: str(f, "cover_url", 500),
  };
  const errors: FieldErrors = {};

  if (values.name.length < 2) errors.name = "Geef het event een naam.";
  if (!EVENT_TYPES.includes(values.type as EventType)) errors.type = "Kies een soort event.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date)) errors.date = "Kies een datum.";
  if (!/^\d{2}:\d{2}$/.test(values.start)) errors.start = "Kies een startuur.";
  if (values.end && !/^\d{2}:\d{2}$/.test(values.end)) errors.end = "Kies een geldig einduur.";
  if (values.end_date && !/^\d{4}-\d{2}-\d{2}$/.test(values.end_date)) errors.end_date = "Kies een geldige einddatum.";
  if (values.venue.length < 2) errors.venue = "Waar gaat het door? Geef de naam van de locatie.";
  if (values.city.length < 2) errors.city = "In welke stad of gemeente?";
  const inBelgium = values.country === "BE";
  if (!/^[A-Z]{2}$/.test(values.country)) errors.country = "Kies een land.";
  if (inBelgium && !PROVINCES.includes(values.province as Province)) errors.province = "Kies een provincie.";
  if (inBelgium && values.postal_code && !/^\d{4}$/.test(values.postal_code)) errors.postal_code = "Een Belgische postcode heeft 4 cijfers.";
  if (!inBelgium && values.postal_code && !/^[0-9A-Za-z][0-9A-Za-z -]{1,9}$/.test(values.postal_code)) errors.postal_code = "Dit is geen geldige postcode.";
  if (!values.organizer_id && values.organizer_name.length < 2) errors.organizer_name = "Wie organiseert het event?";

  const ticket = cleanUrl(values.ticket_url);
  const website = cleanUrl(values.website_url);
  const instagram = socialUrl(values.instagram, "instagram.com");
  const facebook = socialUrl(values.facebook, "facebook.com");
  // Covers must be uploaded to our own storage (no hotlinking images from other sites).
  const cover = values.cover_url
    ? values.cover_url.startsWith(mediaUrl("")) || values.cover_url === keepCover
      ? values.cover_url
      : undefined
    : null;
  if (ticket === undefined) errors.ticket_url = "Dit is geen geldige link.";
  if (website === undefined) errors.website_url = "Dit is geen geldige link.";
  if (instagram === undefined) errors.instagram = "Geef een Instagram-link of gebruikersnaam.";
  if (facebook === undefined) errors.facebook = "Geef een Facebook-link of paginanaam.";
  if (cover === undefined) errors.cover_url = "Deze foto kon niet gebruikt worden. Upload hem opnieuw.";

  const price = values.price_from ? Number(values.price_from.replace(",", ".").replace(/[€\s]/g, "")) : null;
  if (price !== null && (!Number.isFinite(price) || price < 0 || price > 10000)) errors.price_from = "Geef een prijs in euro, bv. 15 of 12,50.";
  const minAge = values.min_age ? Number(values.min_age) : null;
  if (minAge !== null && (!Number.isInteger(minAge) || minAge < 0 || minAge > 99)) errors.min_age = "Geef een leeftijd, bv. 18.";

  let startsAt = "";
  let endsAt: string | null = null;
  if (!errors.date && !errors.start) {
    startsAt = belgianToIso(values.date, values.start);
    if (requireFuture && Date.parse(startsAt) < Date.now() - 86_400_000) errors.date = "Deze datum ligt in het verleden.";
    if (values.end && !errors.end && !errors.end_date) {
      let endDate = values.end_date || values.date;
      // An end time earlier than the start time means the next morning.
      if (!values.end_date && values.end <= values.start) {
        endDate = new Date(Date.parse(`${values.date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
      }
      endsAt = belgianToIso(endDate, values.end);
      if (Date.parse(endsAt) <= Date.parse(startsAt)) errors.end = "Het einde moet na de start liggen.";
    }
  }

  // One DJ per line, optionally with a set time ("23:00-01:00 Name"); lines without a time may hold several names.
  const entries = sortBySetTime(
    [
      ...new Map(
        values.lineup
          .split(/\n+/)
          .flatMap((line) => {
            const set = parseSetLine(line);
            return set.time ? [set] : line.split(",").map((name) => ({ name, time: null as string | null }));
          })
          .map((e) => ({ ...e, name: e.name.trim().replace(/\s+/g, " ").slice(0, 120) }))
          .filter((e) => e.name && slugify(e.name))
          .map((e) => [slugify(e.name), e]),
      ).values(),
    ].slice(0, 60),
    values.start || undefined,
  );
  const lineup = entries.map((e) => e.name);
  const lineupTimes = entries.some((e) => e.time) ? entries.map((e) => e.time) : undefined;

  if (Object.keys(errors).length) {
    return { ok: false, errors: { ...errors, form: "Niet alles is goed ingevuld. Kijk de rode velden na." }, values };
  }

  return {
    ok: true,
    organizerId: values.organizer_id || null,
    values,
    payload: {
      name: values.name,
      type: values.type as EventType,
      description: values.description || null,
      starts_at: startsAt,
      ends_at: endsAt,
      venue: values.venue,
      street: values.street || null,
      postal_code: values.postal_code || null,
      city: values.city,
      // Abroad the province is the country's name (e.g. "Nederland").
      province: (inBelgium ? values.province : countryName(values.country) ?? (str(f, "country_label", 60) || values.country)) as Province,
      country: values.country,
      genres: values.genres,
      lineup,
      ...(lineupTimes ? { lineup_times: lineupTimes } : {}),
      organizer_name: values.organizer_id ? null : values.organizer_name || null,
      ticket_url: ticket ?? null,
      website_url: website ?? null,
      instagram: instagram ?? null,
      facebook: facebook ?? null,
      price_from: price,
      min_age: minAge,
      cover_url: cover ?? null,
    },
  };
}
