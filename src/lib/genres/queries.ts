import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { GENRE_GROUPS, slugify } from "@/lib/taxonomy";
import type { GenreOption } from "@/lib/genres/groups";
import { createPublicClient } from "@/lib/supabase/public";
import { failOrFallback, hasDatabase } from "@/lib/data/source";

export type { GenreOption };

const groupOf = new Map<string, string>(GENRE_GROUPS.flatMap((grp) => grp.genres.map((name) => [slugify(name), grp.name] as [string, string])));

const builtIn = (): GenreOption[] =>
  GENRE_GROUPS.flatMap((grp) => grp.genres.map((name) => ({ slug: slugify(name), name, group: grp.name as string })));

/** Genres in display order, each with its category. Managed by admins in Beheer > Genres. */
export async function getGenres(): Promise<GenreOption[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("genres");
  if (!hasDatabase) return builtIn();
  const supabase = createPublicClient();
  let { data, error } = await supabase.from("genres").select("slug, name, group_name").order("sort_order").order("name");
  if (error?.code === "42703") {
    // Database without genre groups yet: take the group from the built-in list.
    const old = await supabase.from("genres").select("slug, name").order("sort_order").order("name");
    data = old.data?.map((g) => ({ ...g, group_name: groupOf.get(g.slug) ?? null })) ?? null;
    error = old.error;
  }
  if (error || !data) return failOrFallback(error!, builtIn, "getGenres");
  if (!data.length) return builtIn();
  const order = new Map((await getGenreGroups()).map((g, i) => [g.name, i]));
  return data.map((g) => ({
    slug: g.slug,
    name: g.name,
    group: g.group_name ?? null,
    groupOrder: g.group_name ? order.get(g.group_name) : undefined,
  }));
}

export type GenreGroupRow = { id: number | null; name: string; sort_order: number };

/** The genre categories in order (built-in list when the table does not exist yet). */
export async function getGenreGroups(): Promise<GenreGroupRow[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("genres");
  const builtInGroups = () => GENRE_GROUPS.map((g, i) => ({ id: null, name: g.name as string, sort_order: i }));
  if (!hasDatabase) return builtInGroups();
  const { data, error } = await createPublicClient().from("genre_groups").select("id, name, sort_order").order("sort_order").order("name");
  if (error) return builtInGroups(); // table not created yet
  return data.length ? data : builtInGroups();
}
