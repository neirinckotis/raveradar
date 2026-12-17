import { GENRE_GROUP_NAMES, slugify } from "@/lib/taxonomy";

export type GenreOption = { slug: string; name: string; group: string | null };

const GROUP_PREFIX = "alle-";

/** The genres in groups, in Otis's order; genres without a known group go last. */
export function groupGenres(genres: GenreOption[]) {
  const order = [...GENRE_GROUP_NAMES];
  for (const g of genres) if (g.group && !order.includes(g.group)) order.push(g.group);
  const groups = order
    .map((name) => ({ name, slug: GROUP_PREFIX + slugify(name), genres: genres.filter((g) => g.group === name) }))
    .filter((g) => g.genres.length);
  const loose = genres.filter((g) => !g.group || !order.includes(g.group));
  if (loose.length) groups.push({ name: "Andere", slug: GROUP_PREFIX + "andere", genres: loose });
  return groups;
}

/**
 * What a genre filter value means: one genre ("hard-techno") or a whole group ("alle-techno").
 * Returns the label to show and the genre slugs that match, or null for no / unknown filter.
 */
export function resolveGenreFilter(value: string, genres: GenreOption[]) {
  if (!value) return null;
  const one = genres.find((g) => g.slug === value);
  if (one) return { label: one.name, slugs: new Set([one.slug]) };
  const group = groupGenres(genres).find((g) => g.slug === value);
  if (group) return { label: `Alle ${group.name.toLowerCase()}`, slugs: new Set(group.genres.map((g) => g.slug)) };
  return null;
}
