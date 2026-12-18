import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { hasDatabase } from "@/lib/data/source";

/**
 * Finished avatar pictures per DJ slug. Read once and cached: a page never
 * draws an avatar itself, it only shows the stored picture.
 * Before the avatar SQL has run the table is missing: then simply no avatars.
 */
export async function getAvatarMap(): Promise<Record<string, string>> {
  "use cache";
  cacheLife("minutes");
  cacheTag("artists", "avatars");
  if (!hasDatabase) return {};
  const { data, error } = await createPublicClient().from("dj_avatars").select("image_url, artist:artists ( slug )").limit(5000);
  if (error || !data) return {};
  const map: Record<string, string> = {};
  for (const row of data as unknown as { image_url: string; artist: { slug: string } | null }[]) if (row.artist) map[row.artist.slug] = row.image_url;
  return map;
}
