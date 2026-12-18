/**
 * Feeds per region (Otis, 2026-12-18): België is the main feed, Nederland and
 * the rest of the world each get their own feed, reached with the arrow next
 * to the region name. A region only shows up when it has events.
 */
export type RegionKey = "belgie" | "nederland" | "wereld";

export type Region = {
  key: RegionKey;
  /** Big title under "Alle raves in". */
  name: string;
  path: string;
  /** Label of the "whole region" choice in the city switcher. */
  everywhere: string;
};

export const REGIONS: Region[] = [
  { key: "belgie", name: "België", path: "/", everywhere: "Heel België" },
  { key: "nederland", name: "Nederland", path: "/nederland", everywhere: "Heel Nederland" },
  { key: "wereld", name: "Rest van de wereld", path: "/wereld", everywhere: "Overal" },
];

export const regionByKey = (key: RegionKey) => REGIONS.find((r) => r.key === key)!;

/** ISO country code (locations.country) -> feed. */
export function regionOf(country: string | null | undefined): RegionKey {
  const c = (country ?? "BE").toUpperCase();
  return c === "BE" ? "belgie" : c === "NL" ? "nederland" : "wereld";
}

/** Countries an event can be in (event form). Belgium first, then the neighbours, then A-Z. */
export const COUNTRIES: { code: string; name: string }[] = [
  { code: "BE", name: "België" },
  { code: "NL", name: "Nederland" },
  { code: "DE", name: "Duitsland" },
  { code: "FR", name: "Frankrijk" },
  { code: "LU", name: "Luxemburg" },
  { code: "GB", name: "Verenigd Koninkrijk" },
  ...[
    { code: "AT", name: "Oostenrijk" },
    { code: "CH", name: "Zwitserland" },
    { code: "CZ", name: "Tsjechië" },
    { code: "DK", name: "Denemarken" },
    { code: "ES", name: "Spanje" },
    { code: "HR", name: "Kroatië" },
    { code: "HU", name: "Hongarije" },
    { code: "IE", name: "Ierland" },
    { code: "IT", name: "Italië" },
    { code: "NO", name: "Noorwegen" },
    { code: "PL", name: "Polen" },
    { code: "PT", name: "Portugal" },
    { code: "SE", name: "Zweden" },
    { code: "US", name: "Verenigde Staten" },
  ].sort((a, b) => a.name.localeCompare(b.name, "nl")),
];

export const countryName = (code: string | null | undefined) => COUNTRIES.find((c) => c.code === code)?.name;
