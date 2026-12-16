import type { Genre } from "@/lib/taxonomy";

/** Mirrors the planned Supabase `artists` table (phase 3). */
export type Artist = {
  id: string;
  slug: string;
  name: string;
  genres: Genre[];
  /** Home base, e.g. "Gent". */
  city?: string;
  bio?: string;
  photoUrl?: string;
  instagram?: string;
  isDemo: boolean;
};
