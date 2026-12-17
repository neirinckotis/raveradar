import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Genre, EventType, Province } from "@/lib/taxonomy";
import { createPublicClient } from "@/lib/supabase/public";
import { failOrFallback, hasDatabase } from "@/lib/data/source";
import { DEMO_ARTISTS } from "@/lib/artists/demo-artists";
import type { ArtistRef, EventSummary, Organizer } from "./types";
import { DEMO_EVENTS, type DemoEvent } from "./demo-events";

/**
 * Data access for events. Reads published events from Supabase (Row Level
 * Security only exposes published ones to visitors) and caches them for a few
 * minutes. Falls back to the demo array when no database is set up.
 */

const EVENT_SELECT = `
  id, slug, name, type, description, starts_at, ends_at, price_from, ticket_url, website_url,
  instagram, facebook, min_age, cover_url, popularity, featured, is_demo,
  location:locations ( name, street, postal_code, city, province ),
  organizer:organizers ( name, slug, website_url, instagram ),
  event_genres ( genre:genres ( name, sort_order ) ),
  event_artists ( position, artist:artists ( slug, name, photo_url, artist_genres ( genre:genres ( name ) ) ) )
`;

type EventRow = {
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
  location: { name: string; street: string | null; postal_code: string | null; city: string; province: string } | null;
  organizer: { name: string; slug: string; website_url: string | null; instagram: string | null } | null;
  event_genres: { genre: { name: string; sort_order: number } | null }[];
  event_artists: {
    position: number;
    artist: { slug: string; name: string; photo_url: string | null; artist_genres: { genre: { name: string } | null }[] } | null;
  }[];
};

const opt = <T>(v: T | null) => v ?? undefined;

function toEvent(r: EventRow): EventSummary {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    type: r.type as EventType,
    startsAt: r.starts_at,
    endsAt: opt(r.ends_at),
    venue: r.location?.name ?? "",
    street: opt(r.location?.street ?? null),
    postalCode: opt(r.location?.postal_code ?? null),
    city: r.location?.city ?? "",
    province: (r.location?.province ?? "Brussel") as Province,
    genres: r.event_genres
      .flatMap((g) => (g.genre ? [g.genre] : []))
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((g) => g.name as Genre),
    artists: [...r.event_artists]
      .sort((a, b) => a.position - b.position)
      .flatMap(({ artist: a }) =>
        a ? [{ slug: a.slug, name: a.name, photoUrl: opt(a.photo_url), genres: a.artist_genres.flatMap((g) => (g.genre ? [g.genre.name as Genre] : [])) }] : [],
      ),
    organizer: {
      name: r.organizer?.name ?? "",
      slug: r.organizer?.slug ?? "",
      websiteUrl: opt(r.organizer?.website_url ?? null),
      instagram: opt(r.organizer?.instagram ?? null),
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

function demoArtist(slug: string): ArtistRef {
  const a = DEMO_ARTISTS.find((x) => x.slug === slug);
  return a ? { slug, name: a.name, genres: a.genres, photoUrl: a.photoUrl } : { slug, name: slug, genres: [] };
}
const fromDemo = (e: DemoEvent): EventSummary => ({ ...e, artists: e.artists.map(demoArtist) });
const demoEvents = () => DEMO_EVENTS.map(fromDemo);

/** Published events that have not ended more than a day ago, by start time. */
export async function getEvents(): Promise<EventSummary[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("events");
  if (!hasDatabase) return demoEvents();

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await createPublicClient()
    .from("events")
    .select(EVENT_SELECT)
    .eq("status", "published")
    .gte("starts_at", since)
    .order("starts_at")
    .limit(1000);
  if (error) return failOrFallback(error, demoEvents, "getEvents");
  return (data as unknown as EventRow[]).map(toEvent);
}

export async function getEvent(slug: string): Promise<EventSummary | undefined> {
  "use cache";
  cacheLife("minutes");
  cacheTag("events", `event:${slug}`);
  const demo = () => demoEvents().find((e) => e.slug === slug);
  if (!hasDatabase) return demo();

  const { data, error } = await createPublicClient()
    .from("events")
    .select(EVENT_SELECT)
    .eq("status", "published")
    .eq("slug", slug)
    .maybeSingle();
  if (error) return failOrFallback(error, demo, "getEvent");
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
