import type { WallpaperSize } from "./types";

export type WallpaperFormat = WallpaperSize & {
  id: string;
  label: string;
  hint: string;
};

/** Fixed export sizes. "eigen" lets the user type any size (see clampSize). */
export const WALLPAPER_FORMATS: WallpaperFormat[] = [
  { id: "iphone", label: "iPhone", hint: "1290 × 2796 (iPhone 14 Pro Max t/m 17 Pro Max)", width: 1290, height: 2796 },
  { id: "android", label: "Android", hint: "1440 × 3200 (o.a. Samsung Galaxy S, Pixel Pro)", width: 1440, height: 3200 },
  { id: "iphone-klein", label: "iPhone (kleiner)", hint: "1179 × 2556 (iPhone 14 Pro t/m 17)", width: 1179, height: 2556 },
];

export const MIN_SIDE = 640;
export const MAX_SIDE = 4096;

/** Keeps a custom size within sane limits (and portrait-ish, like a phone). */
export function clampSize(width: number, height: number): WallpaperSize {
  const w = Math.round(Math.min(MAX_SIDE, Math.max(MIN_SIDE, Number.isFinite(width) ? width : 1290)));
  const h = Math.round(Math.min(MAX_SIDE, Math.max(MIN_SIDE, Number.isFinite(height) ? height : 2796)));
  return { width: w, height: h };
}

/** Guess the best format for the device the page is opened on. */
export function guessFormat(userAgent: string): string {
  return /android/i.test(userAgent) ? "android" : "iphone";
}
