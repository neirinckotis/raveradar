import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Genre, EventType, Province } from "@/lib/taxonomy";
import { createPublicClient } from "@/lib/supabase/public";
import { failOrFallback, hasDatabase } from "@/lib/data/source";
import type { EventSummary, Organizer } from "./types";
import { canonicalCity } from "@/lib/locations";

/**
 * Data access for events. Reads published events from Supabase (Row Level
 * Security only exposes published ones to visitors) and caches them for a few
 * minutes. Without a database there are simply no events.
 */

export const EVENT_SELECT = `
  id, slug, name, type, description, starts_at, ends_at, price_from, ticket_url, website_url,
  instagram, facebook, min_age, cover_url, popularity, featured, is_demo,
  location:locations ( slug, name, street, postal_code, city, province, country, lat, lng ),
  organizer:organizers ( name, slug, website_url, instagram, logo_url ),
  event_genres ( genre:genres ( name, sort_order ) ),
  event_artists ( position, artist:artists ( slug, name, photo_url, artist_genres ( genre:genres ( name ) ) ) )
`;

/** Same, plus the set times of the line-up (only the event page needs those). */
const EVENT_SELECT_WITH_TIMES = EVENT_SELECT.replace("event_artists ( position,", "event_artists ( position, set_start, set_end,");
/** Same, plus B2B and all night long (before that SQL has run, the columns don't exist yet). */
const EVENT_SELECT_FULL = EVENT_SELECT.replace("event_artists ( position,", "event_artists ( position, set_start, set_end, b2b_with_previous, set_type,");

export type EventRow = {
  id: string;
  slug: string;
  name: string;
  type: string;
  description: string | null;
  starts_at: string;
  ends_at: string | null;
  price_from: number | string | null;
  ticket_url: string | null;
  website_url: string | null;
  instagram: string | null;
  facebook: string | null;
  min_age: number | null;
  cover_url: string | null;
  popularity: number;
  featured: boolean;
  is_demo: boolean;
  location: { slug: string; name: string; street: string | null; postal_code: string | null; city: string; province: string; country: string | null; lat: number | null; lng: number | null } | null;
  organizer: { name: string; slug: string; website_url: string | null; instagram: string | null; logo_url: string | null } | null;
  event_genres: { genre: { name: string; sort_order: number } | null }[];
  event_artists: {
    position: number;
    set_start?: string | null;
    set_end?: string | null;
    b2b_with_previous?: boolean | null;
    set_type?: string | null;
    artist: { slug: string; name: string; photo_url: string | null; artist_genres: { genre: { name: string } | null }[] } | null;
  }[];
};

const opt = <T>(v: T | null) => v ?? undefined;

export function toEvent(r: EventRow): EventSummary {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    type: r.type as EventType,
    startsAt: r.starts_at,
    endsAt: opt(r.ends_at),
    venue: r.location?.name ?? "",
    venueSlug: r.location?.slug ?? "",
    street: opt(r.location?.street ?? null),
    postalCode: opt(r.location?.postal_code ?? null),
    city: canonicalCity(r.location?.city ?? ""),
    province: (r.location?.province ?? "Brussel") as Province,
    country: r.location?.country?.trim() || "BE",
    lat: opt(r.location?.lat ?? null),
    lng: opt(r.location?.lng ?? null),
    genres: r.event_genres
      .flatMap((g) => (g.genre ? [g.genre] : []))
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((g) => g.name as Genre),
    artists: [...r.event_artists]
      .sort((a, b) => a.position - b.position)
      .flatMap(({ artist: a, set_start, set_end, b2b_with_previous, set_type }) =>
        a
          ? [
              {
                slug: a.slug,
                name: a.name,
                photoUrl: opt(a.photo_url),
                genres: a.artist_genres.flatMap((g) => (g.genre ? [g.genre.name as Genre] : [])),
                setStart: opt(set_start ?? null),
                setEnd: opt(set_end ?? null),
                b2bWithPrevious: b2b_with_previous || undefined,
                setType: set_type === "anl" || set_type === "adl" ? set_type : undefined,
              },
            ]
          : [],
      ),
    organizer: {
      name: r.organizer?.name ?? "",
      slug: r.organizer?.slug ?? "",
      websiteUrl: opt(r.organizer?.website_url ?? null),
      instagram: opt(r.organizer?.instagram ?? null),
      logoUrl: opt(r.organizer?.logo_url ?? null),
    },
    description: opt(r.description),
    priceFrom: r.price_from === null ? undefined : Number(r.price_from),
    ticketUrl: opt(r.ticket_url),
    websiteUrl: opt(r.website_url),
    instagram: opt(r.instagram),
    facebook: opt(r.facebook),
    minAge: opt(r.min_age),
    coverUrl: opt(r.cover_url),
    popularity: r.popularity,
    featured: r.featured,
    isDemo: r.is_demo,
  };
}


/** Published events that have not ended more than a day ago, by start time. */
export async function getEvents(): Promise<EventSummary[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("events");
  if (!hasDatabase) return [];

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await createPublicClient()
    .from("events")
    .select(EVENT_SELECT)
    .eq("status", "published")
    .eq("is_demo", false)
    .gte("starts_at", since)
    .order("starts_at")
    .limit(1000);
  if (error) return failOrFallback(error, () => [], "getEvents");
  return (data as unknown as EventRow[]).map(toEvent);
}

export async function getEvent(slug: string): Promise<EventSummary | undefined> {
  "use cache";
  cacheLife("minutes");
  cacheTag("events", `event:${slug}`);
  if (!hasDatabase) return undefined;

  const read = (select: string) =>
    createPublicClient().from("events").select(select).eq("status", "published").eq("is_demo", false).eq("slug", slug).maybeSingle();
  let { data, error } = await read(EVENT_SELECT_FULL);
  // Before the B2B / set-times SQL has run, event_artists misses those columns.
  const missing = () => error?.code === "42703" || error?.code === "PGRST200";
  if (missing()) ({ data, error } = await read(EVENT_SELECT_WITH_TIMES));
  if (missing()) ({ data, error } = await read(EVENT_SELECT));
  if (error) return failOrFallback(error, () => undefined, "getEvent");
  return data ? toEvent(data as unknown as EventRow) : undefined;
}

/** Upcoming events (not yet ended) where this DJ plays. */
export async function getArtistEvents(artistSlug: string): Promise<EventSummary[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("events");
  const now = Date.now();
  return (await getEvents()).filter(
    (e) => e.artists.some((a) => a.slug === artistSlug) && Date.parse(e.endsAt ?? e.startsAt) > now,
  );
}

/** All organizers that have at least one of the given events, alphabetically. */
export function getOrganizers(events: EventSummary[]): Organizer[] {
  const map = new Map<string, Organizer>();
  for (const e of events) map.set(e.organizer.slug, e.organizer);
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "nl"));
}

/** Upcoming events (not yet ended) of one organizer. */
export async function getOrganizerEvents(organizerSlug: string): Promise<EventSummary[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("events");
  const now = Date.now();
  return (await getEvents()).filter((e) => e.organizer.slug === organizerSlug && Date.parse(e.endsAt ?? e.startsAt) > now);
}

/** The most recent events this DJ played (already started), newest first. */
export async function getArtistPastEvents(artistId: string, limit = 12): Promise<EventSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("events", `artist-past:${artistId}`);
  if (!hasDatabase) return [];
  const supabase = createPublicClient();
  const { data: links, error: linkError } = await supabase.from("event_artists").select("event_id").eq("artist_id", artistId).limit(500);
  if (linkError) return failOrFallback(linkError, () => [], "getArtistPastEvents");
  const ids = (links ?? []).map((l) => l.event_id as string);
  if (!ids.length) return [];
  const { data, error } = await supabase
    .from("events")
    .select(EVENT_SELECT)
    .in("id", ids)
    .eq("status", "published")
    .eq("is_demo", false)
    .lt("starts_at", new Date().toISOString())
    .order("starts_at", { ascending: false })
    .limit(limit);
  if (error) return failOrFallback(error, () => [], "getArtistPastEvents");
  return (data as unknown as EventRow[]).map(toEvent);
}
