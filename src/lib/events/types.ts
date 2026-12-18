import type { EventType, Genre, Province } from "@/lib/taxonomy";

/** A DJ as shown on cards and line-ups. */
export type ArtistRef = {
  slug: string;
  name: string;
  genres: Genre[];
  photoUrl?: string;
  /** Set time from the timetable ("23:00", Belgian time), when known. */
  setStart?: string;
  setEnd?: string;
  /** Plays B2B with the DJ right before them in the line-up. */
  b2bWithPrevious?: boolean;
  /** "anl" = all night long, "adl" = all day long. */
  setType?: "anl" | "adl";
};

export type Organizer = {
  name: string;
  slug: string;
  websiteUrl?: string;
  instagram?: string;
  logoUrl?: string;
};

/**
 * Event as used by cards, lists and the detail page. Mirrors the planned
 * Supabase `events` table (with its location, organizer, genres and line-up joined in).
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
  /** locations.slug, for the club page (/clubs/[slug]). */
  venueSlug: string;
  /** Street + number, e.g. "Kaai 12". */
  street?: string;
  postalCode?: string;
  city: string;
  /** Belgian province; abroad the country's name (e.g. "Nederland"). */
  province: Province;
  /** ISO country code of the venue (BE, NL, DE, …). Decides the feed: België, Nederland or Rest van de wereld. */
  country: string;
  /** Exact coordinates of the venue, when known (locations.lat/lng). */
  lat?: number;
  lng?: number;
  genres: Genre[];
  /** Line-up in running order. */
  artists: ArtistRef[];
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
  /** Picked by an admin to be highlighted. */
  featured?: boolean;
  /** Demo content must always be labelled as such in the UI. */
  isDemo: boolean;
};
