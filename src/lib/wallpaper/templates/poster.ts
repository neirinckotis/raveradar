import type { WallpaperTemplate } from "../types";

/**
 * Poster: the event's own poster (blurred and darkened) as background, everything centered,
 * QR code in the middle at the bottom. Without a poster it falls back to plain dark.
 */
export const poster: WallpaperTemplate = {
  id: "poster",
  name: "Poster",
  description: "De affiche van het event als achtergrond, alles gecentreerd.",
  font: "brand",
  background: {
    color: "#0B0B0F",
    eventCover: true,
    blur: 0.09,
    overlay: [
      [0, "rgba(11,11,15,0.5)"],
      [0.3, "rgba(11,11,15,0.78)"],
      [0.7, "rgba(11,11,15,0.9)"],
      [1, "rgba(11,11,15,0.96)"],
    ],
  },
  safeArea: { top: 0.31, bottom: 0.09 },
  elements: [
    {
      type: "stack",
      x: 0.08,
      y: 0.318,
      w: 0.84,
      gap: 0.007,
      align: "center",
      items: [
        { field: "eventName", size: 0.08, minSize: 0.05, weight: 700, color: "#FFFFFF", uppercase: true, maxLines: 2, lineHeight: 1.02, letterSpacing: 0.01 },
        { field: "dateShort", size: 0.036, weight: 600, color: "#B7FF35", uppercase: true, letterSpacing: 0.14 },
        { field: "venueCity", size: 0.034, weight: 500, color: "#D4D4D8" },
      ],
    },
    {
      type: "lineup",
      x: 0.08,
      y: 0.455,
      w: 0.84,
      h: 0.29,
      align: "center",
      size: 0.056,
      minSize: 0.03,
      weight: 700,
      color: "#FFFFFF",
      uppercase: true,
      letterSpacing: 0.02,
      timeColor: "#B7FF35",
      timeWeight: 600,
      timeLayout: "stacked",
      timeScale: 0.5,
      rowGap: 0.55,
      maxColumns: 2,
      heading: null,
    },
    {
      type: "qr",
      cx: 0.5,
      y: 0.762,
      size: 0.2,
      color: "#0B0B0F",
      background: "#FFFFFF",
      radius: 0.02,
      label: { field: "qrLabel", size: 0.028, minSize: 0.022, weight: 500, color: "#D4D4D8", gap: 0.008 },
    },
    { type: "logo", variant: "full", x: 0.5, y: 0.878, h: 0.034, align: "center" },
  ],
};
