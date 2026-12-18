import type { Genre } from "@/lib/taxonomy";
import type { ArtistLinks, Verification } from "./profile";

/** A DJ as shown on the site (Supabase `artists` + genres). */
export type Artist = {
  id: string;
  slug: string;
  name: string;
  genres: Genre[];
  /** The main genre, when set; also the first entry of `genres`. */
  primaryGenre?: Genre;
  /** Artistic home base, e.g. "Gent". */
  city?: string;
  /** Two-letter country code, e.g. "BE". */
  country?: string;
  /** Where the artist is originally from, when it differs from the home base. */
  origin?: string;
  artistTypes: string[];
  bio?: string;
  photoUrl?: string;
  /** Illustrated avatar from the DJ Avatar Studio; shown only when there is no photo. */
  avatarUrl?: string;
  photoCredit?: string;
  photoSourceUrl?: string;
  /** Only links that point at the right platform. */
  links: ArtistLinks;
  instagram?: string;
  soundcloud?: string;
  websiteUrl?: string;
  /** Extra links (Beatport, Mixcloud …). */
  otherLinks: { label: string; url: string }[];
  verification: Verification;
  lastVerifiedAt?: string;
  isDemo: boolean;
};
