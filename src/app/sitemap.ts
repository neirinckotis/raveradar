import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { SITE_URL } from "@/lib/supabase/config";
import { getEvents } from "@/lib/events/queries";
import { getArtists } from "@/lib/artists/queries";
import { getOrganizerProfiles } from "@/lib/organizers/queries";
import { getClubs } from "@/lib/clubs/queries";
import { REGIONS, regionOf } from "@/lib/regions";

/** Every public page: feed, map, DJ's and each upcoming event, DJ and organizer. Refreshed hourly. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  const [events, artists, organizers, clubs] = await Promise.all([getEvents(), getArtists(), getOrganizerProfiles(), getClubs()]);
  const now = new Date();
  const url = (path: string) => `${SITE_URL}${path}`;
  return [
    { url: url("/"), lastModified: now, changeFrequency: "daily", priority: 1 },
    // Nederland / Rest van de wereld only while they have events.
    ...REGIONS.filter((r) => r.key !== "belgie" && events.some((e) => regionOf(e.country) === r.key)).map((r) => ({
      url: url(r.path),
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    { url: url("/kaart"), lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: url("/djs"), lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    ...events.map((e) => ({ url: url(`/events/${e.slug}`), changeFrequency: "weekly" as const, priority: 0.9 })),
    ...clubs.map((c) => ({ url: url(`/clubs/${c.slug}`), changeFrequency: "weekly" as const, priority: 0.7 })),
    ...artists.map((a) => ({ url: url(`/djs/${a.slug}`), changeFrequency: "weekly" as const, priority: 0.6 })),
    ...organizers.filter((o) => !o.isDemo).map((o) => ({ url: url(`/organisatoren/${o.slug}`), changeFrequency: "weekly" as const, priority: 0.5 })),
  ];
}
