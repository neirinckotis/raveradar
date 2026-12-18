"use server";

import { updateTag } from "next/cache";
import { getAdmin } from "@/lib/auth/server";
import { mediaUrl } from "@/lib/supabase/config";
import { AVATAR_STYLE_VERSION, sanitizeConfig } from "@/lib/avatar/catalog";

export type SaveAvatarResult = { ok?: string; error?: string };

/**
 * Stores a DJ's avatar: the chosen components (config) + the finished picture,
 * which the browser already uploaded to media/artists/<dj id>/.
 * Only touches dj_avatars: the DJ's profile and photo stay exactly as they are.
 */
export async function saveAvatar(input: { artistId: string; config: unknown; imageUrl: string; kind?: "custom" | "default" }): Promise<SaveAvatarResult> {
  const admin = await getAdmin();
  if (!admin) return { error: "Alleen beheerders mogen dit doen." };
  const artistId = String(input.artistId ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(artistId)) return { error: "Onbekende DJ." };
  if (!String(input.imageUrl).startsWith(mediaUrl(`artists/${artistId}/`))) return { error: "De afbeelding staat niet op de juiste plek." };
  const kind = input.kind === "default" ? "default" : "custom";

  const { data: artist } = await admin.supabase.from("artists").select("id").eq("id", artistId).maybeSingle();
  if (!artist) return { error: "Deze DJ bestaat niet (meer)." };
  if (kind === "default") {
    // A default never replaces an avatar that already exists.
    const { data: existing } = await admin.supabase.from("dj_avatars").select("artist_id").eq("artist_id", artistId).maybeSingle();
    if (existing) return { ok: "Had al een avatar." };
  }

  const { error } = await admin.supabase.from("dj_avatars").upsert(
    { artist_id: artistId, config: sanitizeConfig(input.config), style_version: AVATAR_STYLE_VERSION, image_url: input.imageUrl, kind, updated_by: admin.viewer.id },
    { onConflict: "artist_id" },
  );
  if (error) {
    if (error.code === "PGRST205" || error.code === "42P01") return { error: "De avatar-tabel bestaat nog niet. Plak eerst raves-avatars.sql in de Supabase SQL Editor." };
    return { error: error.message };
  }
  updateTag("artists");
  updateTag("avatars");
  return { ok: "Avatar opgeslagen." };
}
