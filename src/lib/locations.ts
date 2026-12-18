import type { Province } from "./taxonomy";
import { slugify } from "./taxonomy";

/** Cities offered in the location switcher. Extended from the database later. */
export const CITIES: { name: string; province: Province }[] = [
  { name: "Antwerpen", province: "Antwerpen" },
  { name: "Mechelen", province: "Antwerpen" },
  { name: "Gent", province: "Oost-Vlaanderen" },
  { name: "Aalst", province: "Oost-Vlaanderen" },
  { name: "Brugge", province: "West-Vlaanderen" },
  { name: "Kortrijk", province: "West-Vlaanderen" },
  { name: "Leuven", province: "Vlaams-Brabant" },
  { name: "Hasselt", province: "Limburg" },
  { name: "Genk", province: "Limburg" },
  { name: "Brussel", province: "Brussel" },
  { name: "Waver", province: "Waals-Brabant" },
  { name: "Charleroi", province: "Henegouwen" },
  { name: "Bergen", province: "Henegouwen" },
  { name: "Luik", province: "Luik" },
  { name: "Namen", province: "Namen" },
  { name: "Aarlen", province: "Luxemburg" },
];

export function findCity(slug: string | null | undefined) {
  if (!slug) return undefined;
  return CITIES.find((c) => slugify(c.name) === slug);
}

/** The three big cities, always first in the city switcher (Otis). */
export const FEED_CITIES = CITIES.filter((c) => ["Antwerpen", "Gent", "Brussel"].includes(c.name));

/** Other spellings of a city (French/English, as some sources write them) -> the Dutch name we show. */
const CITY_ALIASES: Record<string, string> = {
  bruxelles: "Brussel",
  brussels: "Brussel",
  "brussel-stad": "Brussel",
  "ville-de-bruxelles": "Brussel",
  antwerp: "Antwerpen",
  anvers: "Antwerpen",
  ghent: "Gent",
  gand: "Gent",
  bruges: "Brugge",
  louvain: "Leuven",
  courtrai: "Kortrijk",
  malines: "Mechelen",
  ostende: "Oostende",
  liege: "Luik",
  namur: "Namen",
  mons: "Bergen",
  wavre: "Waver",
  arlon: "Aarlen",
};

/** One name per city, so "Bruxelles" and "Brussel" end up under the same filter. */
export function canonicalCity(city: string) {
  const name = city.trim();
  return CITY_ALIASES[slugify(name)] ?? name;
}

export type CityOption = { name: string; slug: string };

/**
 * Cities for the city switcher: Antwerpen, Gent and Brussel first, then every
 * other city that has events, alphabetically. A new city shows up by itself
 * as soon as one of its events is published.
 */
export function cityOptions(events: { city: string }[], { belgium = true }: { belgium?: boolean } = {}): CityOption[] {
  // Abroad (Nederland, Rest van de wereld) there are no fixed cities: only the ones with events.
  const main = belgium ? FEED_CITIES.map((c) => ({ name: c.name, slug: slugify(c.name) })) : [];
  const extra = new Map<string, string>();
  for (const e of events) {
    const name = canonicalCity(e.city);
    const slug = slugify(name);
    if (slug && !main.some((c) => c.slug === slug) && !extra.has(slug)) extra.set(slug, name);
  }
  const rest = [...extra].map(([slug, name]) => ({ name, slug })).sort((a, b) => a.name.localeCompare(b.name, "nl"));
  return [...main, ...rest];
}

export function findFeedCity(slug: string | null | undefined, options: CityOption[] = cityOptions([])) {
  return slug ? options.find((c) => c.slug === slug) : undefined;
}
