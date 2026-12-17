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

/** Cities offered in the feed's city switcher (Otis: focus on these three for now). */
export const FEED_CITIES = CITIES.filter((c) => ["Antwerpen", "Gent", "Brussel"].includes(c.name));

export function findFeedCity(slug: string | null | undefined) {
  return FEED_CITIES.find((c) => slugify(c.name) === slug);
}
