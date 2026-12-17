import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { GENRE_GROUPS, slugify } from "@/lib/taxonomy";
import type { GenreOption } from "@/lib/genres/groups";
import { createPublicClient } from "@/lib/supabase/public";
import { failOrFallback, hasDatabase } from "@/lib/data/source";

export type { GenreOption };

const builtIn = (): GenreOption[] =>
  GENRE_GROUPS.flatMap((grp) => grp.genres.map((name) => ({ slug: slugify(name), name, group: grp.name as string })));

/** Genres in display order. Managed by admins in the database (built-in list without one). */
export async function getGenres(): Promise<GenreOption[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("genres");
  if (!hasDatabase) return builtIn();
  const { data, error } = await createPublicClient().from("genres").select("slug, name, group_name").order("sort_order").order("name");
  if (error) return failOrFallback(error, builtIn, "getGenres");
  return data.length ? data.map((g) => ({ slug: g.slug, name: g.name, group: g.group_name ?? null })) : builtIn();
}
