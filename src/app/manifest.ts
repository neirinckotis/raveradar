import type { MetadataRoute } from "next";

/** Web app manifest: lets people add Raves.be to their home screen as an app (Android/Chrome, iOS uses apple-icon + appleWebApp). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Raves.be",
    short_name: "Raves.be",
    description: "Alle raves, techno- en housefeesten in België op één plek.",
    lang: "nl-BE",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0B0B0F",
    theme_color: "#0B0B0F",
    categories: ["entertainment", "music", "events"],
    icons: [
      { src: "/brand/png/raves-app-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/png/raves-app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/png/raves-app-icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/brand/png/raves-app-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
