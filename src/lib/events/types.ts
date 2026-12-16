import type { Genre, Province } from "@/lib/taxonomy";

/**
 * Shape used by event cards and lists. Mirrors the planned Supabase `events`
 * table (phase 3) so the UI does not change when real data arrives.
 */
export type EventSummary = {
  id: string;
  slug: string;
  name: string;
  /** ISO 8601 with offset, e.g. 2027-01-16T23:00:00+01:00 */
  startsAt: string;
  endsAt?: string;
  venue: string;
  city: string;
  province: Province;
  genres: Genre[];
  /** Line-up as artist slugs (see lib/artists). */
  artists: string[];
  organizer: { name: string; slug: string };
  /** Lowest ticket price in EUR, if known. */
  priceFrom?: number;
  coverUrl?: string;
  /** Demo content must always be labelled as such in the UI. */
  isDemo: boolean;
};
