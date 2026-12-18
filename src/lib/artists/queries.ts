import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Genre } from "@/lib/taxonomy";
import { createPublicClient } from "@/lib/supabase/public";
import { failOrFallback, hasDatabase } from "@/lib/data/source";
import type { Artist } from "./types";
import { PLATFORMS, toVerification, validLink, type ArtistLinks } from "./profile";
import { getAvatarMap } from "@/lib/avatar/queries";

const ARTIST_SELECT =
  "id, slug, name, city, country, origin, artist_types, bio, photo_url, photo_credit, photo_source_url, instagram, soundcloud, website_url, " +
  "spotify_url, youtube_url, facebook_url, tiktok_url, bandcamp_url, resident_advisor_url, other_links, verification_status, last_verified_at, is_demo, " +
  "primary_genre:genres!artists_primary_genre_id_fkey ( name ), artist_genres ( genre:genres ( name, sort_order ) )";
/** Columns from before the DJ-profile migration: used until the new SQL has run, so the site keeps working. */
const LEGACY_SELECT = "id, slug, name, city, bio, photo_url, instagram, soundcloud, website_url, other_links, is_demo, artist_genres ( genre:genres ( name, sort_order ) )";
const isOldSchema = (code?: string) => code === "42703" || code === "PGRST200";

type ArtistRow = {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  country: string | null;
  origin: string | null;
  artist_types: string[] | null;
  bio: string | null;
  photo_url: string | null;
  photo_credit: string | null;
  photo_source_url: string | null;
  other_links: unknown;
  verification_status: string | null;
  last_verified_at: string | null;
  is_demo: boolean;
  primary_genre?: { name: string } | null;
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
  const row = r as unknown as Record<string, string | null>;
  const links: ArtistLinks = {};
  for (const p of PLATFORMS) {
    const url = validLink(p.key, row[p.column]);
    if (url) links[p.key] = url;
  }
  const genres = r.artist_genres
    .flatMap((g) => (g.genre ? [g.genre] : []))
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((g) => g.name as Genre);
  const primary = r.primary_genre?.name as Genre | undefined;
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    city: r.city ?? undefined,
    country: r.country ?? undefined,
    origin: r.origin ?? undefined,
    artistTypes: r.artist_types ?? [],
    bio: r.bio ?? undefined,
    photoUrl: r.photo_url ?? undefined,
    photoCredit: r.photo_credit ?? undefined,
    photoSourceUrl: r.photo_source_url ?? undefined,
    links,
    instagram: links.instagram,
    soundcloud: links.soundcloud,
    websiteUrl: links.website,
    otherLinks: toLinks(r.other_links),
    verification: toVerification(r.verification_status),
    lastVerifiedAt: r.last_verified_at ?? undefined,
    isDemo: r.is_demo,
    primaryGenre: primary,
    genres: primary ? [primary, ...genres.filter((g) => g !== primary)] : genres,
  };
}

export async function getArtists(): Promise<Artist[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("artists");
  if (!hasDatabase) return [];
  const list = (columns: string) => createPublicClient().from("artists").select(columns).eq("is_demo", false).order("name").limit(2000);
  let { data, error } = await list(ARTIST_SELECT);
  if (isOldSchema(error?.code)) ({ data, error } = await list(LEGACY_SELECT));
  if (error) return failOrFallback(error, () => [], "getArtists");
  const avatars = await getAvatarMap();
  return (data as unknown as ArtistRow[]).map((r) => ({ ...toArtist(r), avatarUrl: avatars[r.slug] }));
}

export async function getArtist(slug: string): Promise<Artist | undefined> {
  "use cache";
  cacheLife("minutes");
  cacheTag("artists", `artist:${slug}`);
  if (!hasDatabase) return undefined;
  const one = (columns: string) => createPublicClient().from("artists").select(columns).eq("is_demo", false).eq("slug", slug).maybeSingle();
  let { data, error } = await one(ARTIST_SELECT);
  if (isOldSchema(error?.code)) ({ data, error } = await one(LEGACY_SELECT));
  if (error) return failOrFallback(error, () => undefined, "getArtist");
  if (!data) return undefined;
  const avatars = await getAvatarMap();
  return { ...toArtist(data as unknown as ArtistRow), avatarUrl: avatars[slug] };
}
