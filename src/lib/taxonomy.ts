/** Otis's genre list (2026-12-17): six groups, each with its genres, in display order. */
export const GENRE_GROUPS = [
  { name: "Techno", genres: ["Techno", "Hard Techno", "Melodic Techno", "Industrial Techno", "Acid Techno", "Minimal Techno", "Schranz", "Dark Techno"] },
  { name: "House", genres: ["House", "Tech House", "Deep House", "Afro House", "Progressive House", "Bass House"] },
  { name: "Harder styles", genres: ["Hardstyle", "Rawstyle", "Euphoric Hardstyle", "Hardcore", "Uptempo", "Frenchcore", "Gabber", "Industrial Hardcore"] },
  { name: "Bass music", genres: ["Drum & Bass", "Liquid DnB", "Neurofunk", "Jungle", "UK Garage", "Breakbeat"] },
  { name: "Trance & psychedelic", genres: ["Trance", "Hard Trance", "Progressive Trance", "Psytrance", "Goa Trance"] },
  { name: "Underground & other", genres: ["Electro", "Industrial", "EBM", "Downtempo"] },
] as const;

export const GENRES = GENRE_GROUPS.flatMap((g) => g.genres);
export type Genre = (typeof GENRE_GROUPS)[number]["genres"][number];
export const GENRE_GROUP_NAMES: string[] = GENRE_GROUPS.map((g) => g.name);

export const PROVINCES = [
  "Antwerpen",
  "Limburg",
  "Oost-Vlaanderen",
  "West-Vlaanderen",
  "Vlaams-Brabant",
  "Brussel",
  "Waals-Brabant",
  "Henegouwen",
  "Luik",
  "Namen",
  "Luxemburg",
] as const;
export type Province = (typeof PROVINCES)[number];

export function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export const EVENT_TYPES = ["Clubnacht", "Rave", "Warehouse", "Festival", "Open air", "Afterparty"] as const;
export type EventType = (typeof EVENT_TYPES)[number];
