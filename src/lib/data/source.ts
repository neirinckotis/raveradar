import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/**
 * True when reads should come from Supabase. Without a configured project
 * (local development, tests) the app shows the built-in demo data instead.
 */
export const hasDatabase = isSupabaseConfigured;

/** The tables do not exist yet (setup.sql not run): fall back to demo data instead of crashing. */
export function isMissingSchema(error: PostgrestError | null) {
  return Boolean(error && (error.code === "PGRST205" || error.code === "42P01"));
}

export function failOrFallback<T>(error: PostgrestError, fallback: () => T, what: string): T {
  if (isMissingSchema(error)) {
    console.warn(`[raves.be] ${what}: database tables not found, showing demo data. Run supabase/setup.sql.`);
    return fallback();
  }
  throw new Error(`[raves.be] ${what} failed: ${error.message}`);
}
