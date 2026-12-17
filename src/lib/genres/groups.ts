import { GENRE_GROUP_NAMES, slugify } from "@/lib/taxonomy";

export type GenreOption = { slug: string; name: string; group: string | null };
export type GenreGroup = { name: string; slug: string; genres: GenreOption[] };

const GROUP_PREFIX = "alle-";

/** The genres per category, in Otis's order; genres without a known category go last. */
export function groupGenres(genres: GenreOption[]): GenreGroup[] {
  const order = [...GENRE_GROUP_NAMES];
  for (const g of genres) if (g.group && !order.includes(g.group)) order.push(g.group);
  const groups = order
    .map((name) => ({ name, slug: GROUP_PREFIX + slugify(name), genres: genres.filter((g) => g.group === name) }))
    .filter((g) => g.genres.length);
  const loose = genres.filter((g) => !g.group || !order.includes(g.group));
  if (loose.length) groups.push({ name: "Andere", slug: GROUP_PREFIX + "andere", genres: loose });
  return groups;
}

/** "techno,alle-house" -> ["techno", "alle-house"] (the URL keeps the selection). */
export function parseGenreParam(value: string | null | undefined): string[] {
  return [...new Set((value ?? "").split(",").map((v) => v.trim()).filter(Boolean))];
}

export function formatGenreParam(selected: string[]): string | null {
  return selected.length ? selected.join(",") : null;
}

/**
 * What a genre filter means. Each selected value is one genre ("hard-techno") or a whole
 * category ("alle-techno", which also finds all its subgenres). Events match when they have
 * any of the selected genres. Returns null when nothing (known) is selected.
 */
export function resolveGenreFilter(value: string, genres: GenreOption[]) {
  const selected = parseGenreParam(value);
  if (!selected.length) return null;
  const groups = groupGenres(genres);
  const slugs = new Set<string>();
  const labels: string[] = [];
  for (const v of selected) {
    const group = groups.find((g) => g.slug === v);
    if (group) {
      group.genres.forEach((g) => slugs.add(g.slug));
      labels.push(`Alle ${group.name.toLowerCase()}`);
      continue;
    }
    const one = genres.find((g) => g.slug === v);
    if (one) {
      slugs.add(one.slug);
      labels.push(one.name);
    }
  }
  if (!labels.length) return null;
  return { label: labels.length === 1 ? labels[0] : `${labels.length} genres`, labels, slugs, count: labels.length };
}

/** Lower-case text without accents, for the genre search ("drum and bass" finds "Drum & Bass"). */
export function searchKey(v: string) {
  return v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, "and").replace(/\s+/g, " ").trim();
}
