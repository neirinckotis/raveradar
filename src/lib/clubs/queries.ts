import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { failOrFallback, hasDatabase } from "@/lib/data/source";
import { getEvents } from "@/lib/events/queries";
import type { EventSummary, Organizer } from "@/lib/events/types";
import { slugify } from "@/lib/taxonomy";

/** A venue ("club") from the locations table, with what we know about it. */
export type Club = {
  slug: string;
  name: string;
  street?: string;
  postalCode?: string;
  city: string;
  province: string;
  country: string;
  lat?: number;
  lng?: number;
  /** The organizer that runs the venue (same name), for logo and links. */
  organizer?: Organizer;
};

type Row = { slug: string; name: string; street: string | null; postal_code: string | null; city: string; province: string; country: string | null; lat: number | null; lng: number | null };

/** Imported streets sometimes carry the city on a second line. */
export const cleanStreet = (s?: string | null) => s?.split("\n")[0].trim() || undefined;

function sameName(a: string, b: string) {
  const x = slugify(a).replace(/^club-/, "");
  const y = slugify(b).replace(/^club-/, "");
  return Boolean(x && y && (x.includes(y) || y.includes(x)));
}

/** The organizer that runs this venue, judged by name, from its events. */
export function venueOrganizer(name: string, events: EventSummary[]) {
  return events.find((e) => sameName(e.organizer.name, name))?.organizer;
}

export async function getClubs(): Promise<Club[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("events", "locations");
  if (!hasDatabase) return [];
  const { data, error } = await createPublicClient()
    .from("locations")
    .select("slug, name, street, postal_code, city, province, country, lat, lng")
    .eq("is_demo", false)
    .order("name")
    .limit(1000);
  if (error) return failOrFallback(error, () => [], "getClubs");
  const events = await getEvents();
  return (data as Row[]).map((r) => ({
    slug: r.slug,
    name: r.name,
    street: cleanStreet(r.street),
    postalCode: r.postal_code ?? undefined,
    city: r.city,
    province: r.province,
    country: r.country?.trim() || "BE",
    lat: r.lat ?? undefined,
    lng: r.lng ?? undefined,
    organizer: venueOrganizer(r.name, events.filter((e) => e.venueSlug === r.slug)),
  }));
}

export async function getClub(slug: string) {
  return (await getClubs()).find((c) => c.slug === slug);
}

/** Upcoming events at this venue, by date. */
export async function getClubEvents(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("events");
  const now = Date.now();
  return (await getEvents()).filter((e) => e.venueSlug === slug && Date.parse(e.endsAt ?? e.startsAt) > now);
}
