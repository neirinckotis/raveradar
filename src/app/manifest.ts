import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RaveRadar",
    short_name: "RaveRadar",
    description: "Discover the best electronic music events across Belgium.",
    start_url: "/",
    display: "standalone",
    background_color: "#0B0B0F",
    theme_color: "#0B0B0F",
    icons: [
      { src: "/brand/png/raveradar-app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/png/raveradar-app-icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/png/raveradar-app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
