/**
 * Otis's genre categories (2026-12-17, second version), each with its genres, in display order.
 * The live list is in the database (Beheer > Genres); this is the starting list for a new database.
 * Added with the DJ enrichment: Free Tek / Underground (Tekno, Hardtek, Acidcore), Darkpsy, Bassline.
 */
export const GENRE_GROUPS = [
  {
    name: "Techno",
    genres: ["Techno", "Peak Time Techno", "Hardgroove", "Hard Techno", "Melodic Techno", "Industrial Techno", "Acid Techno", "Minimal Techno", "Schranz", "Dark Techno", "Old School Techno", "Experimental Techno"],
  },
  {
    name: "Harder styles",
    genres: ["Hardstyle", "Rawstyle", "Xtra Raw", "Euphoric Hardstyle", "Hardcore", "Uptempo", "Frenchcore", "Early Hardcore", "Gabber", "Industrial Hardcore"],
  },
  { name: "House", genres: ["House", "Tech House", "Deep House", "Afro House", "Melodic House", "Progressive House", "Minimal House", "Organic House", "Disco House"] },
  { name: "Trance", genres: ["Trance", "Psytrance", "Progressive Trance", "Uplifting Trance", "Tech Trance", "Hard Trance", "Goa Trance", "Darkpsy"] },
  { name: "Drum & Bass", genres: ["Drum & Bass", "Liquid DnB", "Neurofunk", "Jump Up", "Jungle", "Dancefloor DnB"] },
  { name: "Free Tek / Underground", genres: ["Tekno", "Hardtek", "Acidcore"] },
  {
    name: "Overige elektronische stijlen",
    genres: ["Electro", "Breakbeat", "UK Garage", "Bassline", "Bass House", "Dubstep", "Acid", "Industrial", "EBM", "Ambient", "Downtempo", "Experimental Electronic"],
  },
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
