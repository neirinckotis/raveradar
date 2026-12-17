import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { GENRES, slugify } from "@/lib/taxonomy";
import { createPublicClient } from "@/lib/supabase/public";
import { failOrFallback, hasDatabase } from "@/lib/data/source";

export type GenreOption = { slug: string; name: string };

const builtIn = (): GenreOption[] => GENRES.map((name) => ({ slug: slugify(name), name }));

/** Genres in display order. Managed by admins in the database (built-in list without one). */
export async function getGenres(): Promise<GenreOption[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("genres");
  if (!hasDatabase) return builtIn();
  const { data, error } = await createPublicClient().from("genres").select("slug, name").order("sort_order").order("name");
  if (error) return failOrFallback(error, builtIn, "getGenres");
  return data.length ? data : builtIn();
}
