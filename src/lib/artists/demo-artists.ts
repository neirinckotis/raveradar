import type { Artist } from "./types";

/**
 * DEMO DATA. Fictional DJs used to preview the design until real artist
 * profiles come from the database. Always shown with a "DEMO" label.
 */
export const DEMO_ARTISTS: Artist[] = [
  { id: "dj-a", slug: "demo-dj-a", name: "Demo DJ A", genres: ["Techno", "Industrial"], city: "Antwerpen", isDemo: true },
  { id: "dj-b", slug: "demo-dj-b", name: "Demo DJ B", genres: ["Techno"], city: "Brussel", isDemo: true },
  { id: "dj-c", slug: "demo-dj-c", name: "Demo DJ C", genres: ["Hard Techno"], city: "Gent", isDemo: true },
  { id: "dj-d", slug: "demo-dj-d", name: "Demo DJ D", genres: ["Drum & Bass"], city: "Brussel", isDemo: true },
  { id: "dj-e", slug: "demo-dj-e", name: "Demo DJ E", genres: ["Drum & Bass"], city: "Leuven", isDemo: true },
  { id: "dj-f", slug: "demo-dj-f", name: "Demo DJ F", genres: ["Hardstyle", "Hardcore"], city: "Kortrijk", isDemo: true },
  { id: "dj-g", slug: "demo-dj-g", name: "Demo DJ G", genres: ["House", "Melodic Techno"], city: "Hasselt", isDemo: true },
  { id: "dj-h", slug: "demo-dj-h", name: "Demo DJ H", genres: ["Psytrance"], city: "Leuven", isDemo: true },
  { id: "dj-i", slug: "demo-dj-i", name: "Demo DJ I", genres: ["Trance"], city: "Luik", isDemo: true },
];

export function getArtist(slug: string) {
  return DEMO_ARTISTS.find((a) => a.slug === slug);
}
