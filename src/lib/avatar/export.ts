"use client";

import { getBrowserClient } from "@/lib/supabase/client";
import { mediaUrl } from "@/lib/supabase/config";
import { renderAvatarSvg } from "./render";
import type { AvatarConfig } from "./catalog";

/** Final picture size: sharp on retina DJ pages, small enough as WebP (~40-80 KB). */
export const EXPORT_SIZE = 1024;

/** Draws the avatar onto a canvas and returns it as WebP (PNG when the browser can't make WebP). */
export async function avatarToBlob(config: AvatarConfig, size = EXPORT_SIZE): Promise<Blob> {
  const svg = renderAvatarSvg(config, { uid: "export", size });
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    canvas.getContext("2d")!.drawImage(img, 0, 0, size, size);
    const webp = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.92));
    if (webp && webp.type === "image/webp") return webp;
    return await new Promise<Blob>((r, reject) => canvas.toBlob((b) => (b ? r(b) : reject(new Error("png"))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Uploads the picture to media/artists/<dj id>/avatar-<time>.webp and returns its public URL. */
export async function uploadAvatar(artistId: string, blob: Blob): Promise<string> {
  const client = getBrowserClient();
  if (!client) throw new Error("Geen verbinding met de database.");
  const ext = blob.type === "image/webp" ? "webp" : "png";
  const path = `artists/${artistId}/avatar-${Date.now()}.${ext}`;
  const { error } = await client.storage.from("media").upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
  if (error) throw new Error("Uploaden lukte niet. Ben je nog ingelogd?");
  return mediaUrl(path);
}
