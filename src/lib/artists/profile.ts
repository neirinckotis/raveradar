/**
 * Everything about a DJ profile that is not a database query: which platforms we know,
 * how a link for each must look, the completeness score and how reliable a profile is.
 * Shared by the public DJ page and Beheer > DJ's, so both always agree.
 */

export type Platform = "instagram" | "soundcloud" | "spotify" | "youtube" | "facebook" | "tiktok" | "bandcamp" | "residentAdvisor" | "website";

export const PLATFORMS: { key: Platform; label: string; column: string; pattern: RegExp; example: string }[] = [
  { key: "instagram", label: "Instagram", column: "instagram", pattern: /^https:\/\/(www\.)?instagram\.com\/[A-Za-z0-9._]+\/?$/i, example: "https://www.instagram.com/naam" },
  { key: "soundcloud", label: "SoundCloud", column: "soundcloud", pattern: /^https:\/\/(www\.|m\.)?soundcloud\.com\/[A-Za-z0-9_-]+\/?$/i, example: "https://soundcloud.com/naam" },
  { key: "spotify", label: "Spotify", column: "spotify_url", pattern: /^https:\/\/open\.spotify\.com\/artist\/[A-Za-z0-9]+$/i, example: "https://open.spotify.com/artist/…" },
  { key: "youtube", label: "YouTube", column: "youtube_url", pattern: /^https:\/\/(www\.)?youtube\.com\/(@|channel\/|c\/|user\/)\S+$/i, example: "https://www.youtube.com/@naam" },
  { key: "facebook", label: "Facebook", column: "facebook_url", pattern: /^https:\/\/(www\.|m\.)?facebook\.com\/\S+$/i, example: "https://www.facebook.com/naam" },
  { key: "tiktok", label: "TikTok", column: "tiktok_url", pattern: /^https:\/\/(www\.)?tiktok\.com\/@[^\s/]+\/?$/i, example: "https://www.tiktok.com/@naam" },
  { key: "bandcamp", label: "Bandcamp", column: "bandcamp_url", pattern: /^https:\/\/[a-z0-9-]+\.bandcamp\.com\/?$/i, example: "https://naam.bandcamp.com" },
  { key: "residentAdvisor", label: "Resident Advisor", column: "resident_advisor_url", pattern: /^https:\/\/(www\.)?ra\.co\/dj\/[a-z0-9-]+\/?$/i, example: "https://ra.co/dj/naam" },
  { key: "website", label: "Website", column: "website_url", pattern: /^https?:\/\/[^\s/]+\.[^\s]+$/i, example: "https://naam.com" },
];

export type ArtistLinks = Partial<Record<Platform, string>>;

/** A usable link for this platform, or undefined (wrong site, typo, not a profile). */
export function validLink(platform: Platform, url: string | null | undefined): string | undefined {
  const v = url?.trim();
  if (!v) return undefined;
  const p = PLATFORMS.find((x) => x.key === platform)!;
  return p.pattern.test(v) ? v : undefined;
}

export const ARTIST_TYPES = [
  { value: "dj", label: "DJ" },
  { value: "producer", label: "Producer" },
  { value: "live", label: "Live act" },
] as const;
export type ArtistType = (typeof ARTIST_TYPES)[number]["value"];

export function artistTypeLabel(types: string[]) {
  const labels = ARTIST_TYPES.filter((t) => types.includes(t.value)).map((t) => t.label);
  return labels.length ? labels.join(" · ") : "DJ";
}

// ---------- reliability (kept apart from completeness) ----------
export type Verification = "verified" | "likely" | "unknown";
export const VERIFICATION_LABEL: Record<Verification, string> = {
  verified: "Geverifieerd",
  likely: "Waarschijnlijk",
  unknown: "Onbekend",
};
export function toVerification(v: unknown): Verification {
  return v === "verified" || v === "likely" ? v : "unknown";
}

// ---------- countries ----------
const countryNames = new Intl.DisplayNames(["nl-BE"], { type: "region" });
const countryNamesEn = new Intl.DisplayNames(["en"], { type: "region" });
/** "BE" -> "België". */
export function countryName(code: string | null | undefined) {
  if (!code || !/^[A-Z]{2}$/.test(code)) return undefined;
  try {
    return countryNames.of(code);
  } catch {
    return undefined;
  }
}
/** Accepts "BE", "be", "België", "Belgium" … and gives the 2-letter code, or undefined. */
export function toCountryCode(input: string): string | undefined | null {
  const v = input.trim();
  if (!v) return null;
  if (/^[a-z]{2}$/i.test(v) && countryName(v.toUpperCase())) return v.toUpperCase();
  const wanted = v.toLowerCase();
  for (const a of "ABCDEFGHIJKLMNOPQRSTUVWXYZ")
    for (const b of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
      const code = a + b;
      const nl = countryName(code);
      if (!nl || nl === code) continue;
      if (nl.toLowerCase() === wanted || countryNamesEn.of(code)?.toLowerCase() === wanted) return code;
    }
  return undefined;
}

// ---------- completeness ----------
export type CompletenessInput = {
  photoUrl?: string | null;
  genreCount: number;
  bio?: string | null;
  city?: string | null;
  country?: string | null;
  links: ArtistLinks;
  otherLinkCount: number;
};

export type CompletenessPart = { key: string; label: string; weight: number; score: number };

/**
 * How much of the profile is filled in, 0–100. Weights as Otis set them. A link only counts when it
 * points at the right platform; "Stad en land" gives half for only one of the two; "Overige" counts
 * Facebook, TikTok, Bandcamp, Resident Advisor or any extra link. Says nothing about reliability.
 */
export function completeness(p: CompletenessInput): { score: number; parts: CompletenessPart[] } {
  const has = (k: Platform) => (validLink(k, p.links[k]) ? 1 : 0);
  const others = (["facebook", "tiktok", "bandcamp", "residentAdvisor"] as Platform[]).some((k) => has(k)) || p.otherLinkCount > 0;
  const parts: CompletenessPart[] = [
    { key: "photo", label: "Profielfoto", weight: 20, score: p.photoUrl ? 1 : 0 },
    { key: "genres", label: "Genres", weight: 20, score: p.genreCount > 0 ? 1 : 0 },
    { key: "instagram", label: "Instagram", weight: 10, score: has("instagram") },
    { key: "soundcloud", label: "SoundCloud", weight: 10, score: has("soundcloud") },
    { key: "location", label: "Stad en land", weight: 10, score: (p.city?.trim() ? 0.5 : 0) + (countryName(p.country) ? 0.5 : 0) },
    { key: "bio", label: "Biografie", weight: 10, score: (p.bio?.trim().length ?? 0) >= 40 ? 1 : 0 },
    { key: "spotify", label: "Spotify", weight: 5, score: has("spotify") },
    { key: "youtube", label: "YouTube", weight: 5, score: has("youtube") },
    { key: "website", label: "Website", weight: 5, score: has("website") },
    { key: "other", label: "Overige platformen", weight: 5, score: others ? 1 : 0 },
  ];
  const score = Math.round(parts.reduce((s, x) => s + x.weight * x.score, 0));
  return { score, parts };
}

export type CompletenessLevel = { label: string; tone: "low" | "mid" | "good" | "full" };
export function completenessLevel(score: number): CompletenessLevel {
  if (score >= 90) return { label: "Compleet", tone: "full" };
  if (score >= 70) return { label: "Goed gevuld", tone: "good" };
  if (score >= 40) return { label: "In ontwikkeling", tone: "mid" };
  return { label: "Incompleet", tone: "low" };
}
