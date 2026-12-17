import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Genre } from "@/lib/taxonomy";
import { createPublicClient } from "@/lib/supabase/public";
import { failOrFallback, hasDatabase } from "@/lib/data/source";
import type { Artist } from "./types";
import { DEMO_ARTISTS } from "./demo-artists";

const ARTIST_SELECT = "id, slug, name, city, bio, photo_url, instagram, is_demo, artist_genres ( genre:genres ( name, sort_order ) )";

type ArtistRow = {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  bio: string | null;
  photo_url: string | null;
  instagram: string | null;
  is_demo: boolean;
  artist_genres: { genre: { name: string; sort_order: number } | null }[];
};

function toArtist(r: ArtistRow): Artist {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    city: r.city ?? undefined,
    bio: r.bio ?? undefined,
    photoUrl: r.photo_url ?? undefined,
    instagram: r.instagram ?? undefined,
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
  if (!hasDatabase) return DEMO_ARTISTS;
  const { data, error } = await createPublicClient().from("artists").select(ARTIST_SELECT).order("name").limit(2000);
  if (error) return failOrFallback(error, () => DEMO_ARTISTS, "getArtists");
  return (data as unknown as ArtistRow[]).map(toArtist);
}

export async function getArtist(slug: string): Promise<Artist | undefined> {
  "use cache";
  cacheLife("minutes");
  cacheTag("artists", `artist:${slug}`);
  const demo = () => DEMO_ARTISTS.find((a) => a.slug === slug);
  if (!hasDatabase) return demo();
  const { data, error } = await createPublicClient().from("artists").select(ARTIST_SELECT).eq("slug", slug).maybeSingle();
  if (error) return failOrFallback(error, demo, "getArtist");
  return data ? toArtist(data as unknown as ArtistRow) : undefined;
}
