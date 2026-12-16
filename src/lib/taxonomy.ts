export const GENRES = [
  "Techno",
  "Hard Techno",
  "Hardstyle",
  "Hardcore",
  "House",
  "Drum & Bass",
  "Trance",
  "Psytrance",
  "Industrial",
  "Melodic Techno",
] as const;
export type Genre = (typeof GENRES)[number];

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
