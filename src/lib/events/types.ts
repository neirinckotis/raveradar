import type { EventType, Genre, Province } from "@/lib/taxonomy";

export type Organizer = {
  name: string;
  slug: string;
  websiteUrl?: string;
  instagram?: string;
};

/**
 * Event as used by cards, lists and the detail page. Mirrors the planned
 * Supabase `events` table (phase 3) so the UI does not change when real data arrives.
 */
export type EventSummary = {
  id: string;
  slug: string;
  name: string;
  type: EventType;
  /** ISO 8601 with offset, e.g. 2027-01-16T23:00:00+01:00 */
  startsAt: string;
  endsAt?: string;
  venue: string;
  /** Street + number, e.g. "Kaai 12". */
  street?: string;
  postalCode?: string;
  city: string;
  province: Province;
  genres: Genre[];
  /** Line-up as artist slugs (see lib/artists). */
  artists: string[];
  organizer: Organizer;
  description?: string;
  /** Lowest ticket price in EUR, if known. */
  priceFrom?: number;
  ticketUrl?: string;
  websiteUrl?: string;
  instagram?: string;
  facebook?: string;
  minAge?: number;
  coverUrl?: string;
  /** Views in the last 7 days; used for "populair" sorting. */
  popularity: number;
  /** Demo content must always be labelled as such in the UI. */
  isDemo: boolean;
};
