import type { WallpaperTemplate } from "../types";
import { classic } from "./classic";
import { poster } from "./poster";

/**
 * All wallpaper designs, in the order the editor shows them. The first one is the default.
 * New design? Copy classic.ts, change it, and add it here (see docs/wallpaper-templates.md).
 */
export const WALLPAPER_TEMPLATES: WallpaperTemplate[] = [classic, poster];

export function getTemplate(id: string | null | undefined): WallpaperTemplate {
  return WALLPAPER_TEMPLATES.find((t) => t.id === id) ?? WALLPAPER_TEMPLATES[0];
}
