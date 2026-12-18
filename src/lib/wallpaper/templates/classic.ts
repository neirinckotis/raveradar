import type { WallpaperTemplate } from "../types";

/**
 * Raves.be Classic: dark, lime accents, timetable in the middle, QR code bottom left.
 * The top 31% stays empty for the lock-screen clock, the bottom 9% for the flashlight/camera buttons.
 */
export const classic: WallpaperTemplate = {
  id: "classic",
  name: "Classic",
  description: "Donker, lime accenten, timetable in het midden.",
  font: "brand",
  background: {
    color: "#0B0B0F",
    overlay: [
      [0, "rgba(183,255,53,0.07)"],
      [0.3, "rgba(11,11,15,0)"],
      [0.75, "rgba(11,11,15,0)"],
      [1, "rgba(23,23,31,1)"],
    ],
  },
  safeArea: { top: 0.31, bottom: 0.09 },
  elements: [
    {
      type: "stack",
      x: 0.08,
      y: 0.315,
      w: 0.84,
      gap: 0.008,
      align: "left",
      items: [
        { field: "dateShort", size: 0.036, weight: 600, color: "#B7FF35", uppercase: true, letterSpacing: 0.14 },
        { field: "eventName", size: 0.085, minSize: 0.055, weight: 700, color: "#FFFFFF", maxLines: 2, lineHeight: 1.02, letterSpacing: -0.02 },
        { field: "venueCity", size: 0.038, weight: 500, color: "#A1A1AA" },
      ],
    },
    { type: "rect", x: 0.08, y: 0.452, w: 0.84, h: 0.0009, color: "#2A2A35" },
    {
      type: "lineup",
      x: 0.08,
      y: 0.47,
      w: 0.84,
      h: 0.305,
      align: "left",
      size: 0.075,
      minSize: 0.03,
      weight: 600,
      color: "#FFFFFF",
      timeColor: "#B7FF35",
      timeWeight: 500,
      timeLayout: "inline",
      timeScale: 0.62,
      rowGap: 0.5,
      maxColumns: 2,
      center: false,
      heading: { text: "auto", size: 0.03, weight: 600, color: "#A1A1AA", uppercase: true, letterSpacing: 0.2, gap: 0.016 },
    },
    {
      type: "qr",
      cx: 0.185,
      y: 0.79,
      size: 0.21,
      color: "#0B0B0F",
      background: "#FFFFFF",
      radius: 0.02,
    },
    {
      type: "stack",
      x: 0.33,
      y: 0.8,
      w: 0.59,
      gap: 0.006,
      align: "left",
      items: [
        { field: "qrTitle", size: 0.03, weight: 600, color: "#B7FF35", uppercase: true, letterSpacing: 0.1 },
        { field: "userName", size: 0.048, minSize: 0.034, weight: 700, color: "#FFFFFF" },
        { field: "qrLabel", size: 0.03, minSize: 0.024, weight: 500, color: "#A1A1AA" },
      ],
    },
    { type: "logo", variant: "full", x: 0.33, y: 0.862, h: 0.04 },
  ],
};
