import type { SupabaseClient } from "@supabase/supabase-js";
import type { EventSummary } from "@/lib/events/types";
import type { WallpaperArtist } from "./types";

/** The event fields a wallpaper uses. Always real data from the events table. */
export type WallpaperEvent = {
  slug: string;
  name: string;
  startsAt: string;
  endsAt?: string;
  venue: string;
  city: string;
  organizer?: string;
  coverUrl?: string;
  artists: WallpaperArtist[];
};

export function toWallpaperEvent(e: EventSummary): WallpaperEvent {
  return {
    slug: e.slug,
    name: e.name,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    venue: e.venue,
    city: e.city,
    organizer: e.organizer.name || undefined,
    coverUrl: e.coverUrl,
    artists: e.artists.map((a) => ({ name: a.name, start: a.setStart, end: a.setEnd })),
  };
}

type Row = {
  slug: string;
  name: string;
  starts_at: string;
  ends_at: string | null;
  cover_url: string | null;
  location: { name: string; city: string } | null;
  organizer: { name: string } | null;
  event_artists: { position: number; set_start?: string | null; set_end?: string | null; artist: { name: string } | null }[];
};

const SELECT = `slug, name, starts_at, ends_at, cover_url, location:locations ( name, city ),
  organizer:organizers ( name ), event_artists ( position, set_start, set_end, artist:artists ( name ) )`;

/**
 * Reads the event straight from the database (no page cache), so a wallpaper always has the latest
 * line-up and set times. Returns null when it can't be read; the editor then keeps the page data.
 */
export async function fetchLatestEvent(client: SupabaseClient, slug: string, city: string): Promise<WallpaperEvent | null> {
  const { data, error } = await client
    .from("events")
    .select(SELECT)
    .eq("slug", slug)
    .eq("status", "published")
    .eq("is_demo", false)
    .maybeSingle();
  if (error || !data) return null;
  const r = data as unknown as Row;
  return {
    slug: r.slug,
    name: r.name,
    startsAt: r.starts_at,
    endsAt: r.ends_at ?? undefined,
    venue: r.location?.name ?? "",
    // The page already has the cleaned-up city name ("Brussel" for "Bruxelles"); keep that one.
    city: city || r.location?.city || "",
    organizer: r.organizer?.name || undefined,
    coverUrl: r.cover_url ?? undefined,
    artists: [...r.event_artists]
      .sort((a, b) => a.position - b.position)
      .flatMap((ea) => (ea.artist ? [{ name: ea.artist.name, start: ea.set_start ?? undefined, end: ea.set_end ?? undefined }] : [])),
  };
}
