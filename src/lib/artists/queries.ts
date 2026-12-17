import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Genre } from "@/lib/taxonomy";
import { createPublicClient } from "@/lib/supabase/public";
import { failOrFallback, hasDatabase } from "@/lib/data/source";
import type { Artist } from "./types";

const ARTIST_SELECT = "id, slug, name, city, bio, photo_url, instagram, soundcloud, website_url, other_links, is_demo, artist_genres ( genre:genres ( name, sort_order ) )";

type ArtistRow = {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  bio: string | null;
  photo_url: string | null;
  instagram: string | null;
  soundcloud: string | null;
  website_url: string | null;
  other_links: unknown;
  is_demo: boolean;
  artist_genres: { genre: { name: string; sort_order: number } | null }[];
};

/** other_links is free-form JSON: keep only entries with an http(s) url. */
function toLinks(value: unknown): { label: string; url: string }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v) => {
    const url = typeof v === "string" ? v : v && typeof v === "object" && "url" in v ? String(v.url) : "";
    if (!/^https?:\/\//i.test(url)) return [];
    const label = v && typeof v === "object" && "label" in v && v.label ? String(v.label) : new URL(url).hostname.replace(/^www\./, "");
    return [{ label, url }];
  });
}

function toArtist(r: ArtistRow): Artist {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    city: r.city ?? undefined,
    bio: r.bio ?? undefined,
    photoUrl: r.photo_url ?? undefined,
    instagram: r.instagram ?? undefined,
    soundcloud: r.soundcloud ?? undefined,
    websiteUrl: r.website_url ?? undefined,
    otherLinks: toLinks(r.other_links),
    isDemo: r.is_demo,
    genres: r.artist_genres
      .flatMap((g) => (g.genre ? [g.genre] : []))
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((g) => g.name as Genre),
  };
}

export async function getArtists(): Promise<Artist[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("artists");
  if (!hasDatabase) return [];
  const { data, error } = await createPublicClient().from("artists").select(ARTIST_SELECT).eq("is_demo", false).order("name").limit(2000);
  if (error) return failOrFallback(error, () => [], "getArtists");
  return (data as unknown as ArtistRow[]).map(toArtist);
}

export async function getArtist(slug: string): Promise<Artist | undefined> {
  "use cache";
  cacheLife("minutes");
  cacheTag("artists", `artist:${slug}`);
  if (!hasDatabase) return undefined;
  const { data, error } = await createPublicClient().from("artists").select(ARTIST_SELECT).eq("is_demo", false).eq("slug", slug).maybeSingle();
  if (error) return failOrFallback(error, () => undefined, "getArtist");
  return data ? toArtist(data as unknown as ArtistRow) : undefined;
}
