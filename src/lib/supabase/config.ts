/**
 * Supabase project settings. The URL and publishable key are public by design
 * (they ship to every browser; Row Level Security protects the data), so they
 * have defaults here and can be overridden with environment variables.
 * Set NEXT_PUBLIC_SUPABASE_URL="" to run without a database (demo data only).
 * Never put the secret / service_role key in this file.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://xnhpuxfkuzzedrbayqnj.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_updpgKPAAZ9mjWnoehnTvw_8tuTmNbI";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

/** Public URL of a file in the "media" storage bucket. */
export function mediaUrl(path: string) {
  return `${SUPABASE_URL}/storage/v1/object/public/media/${path}`;
}

/** Production address, used when the request origin is unknown (e.g. in e-mails). */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://raveradar-two.vercel.app";
