import { siBandcamp, siFacebook, siInstagram, siSoundcloud, siSpotify, siTiktok, siYoutube } from "simple-icons";
import type { Platform } from "@/lib/artists/profile";
import { GlobeIcon, LinkIcon } from "@/components/ui/icons";

// Brand glyphs from Simple Icons (CC0). Resident Advisor has none there: we use its "RA" letters.
const BRANDS: Partial<Record<Platform, { path: string }>> = {
  instagram: siInstagram,
  soundcloud: siSoundcloud,
  spotify: siSpotify,
  youtube: siYoutube,
  facebook: siFacebook,
  tiktok: siTiktok,
  bandcamp: siBandcamp,
};

export function PlatformIcon({ platform, className }: { platform: Platform | "other"; className?: string }) {
  if (platform === "website") return <GlobeIcon className={className} />;
  if (platform === "residentAdvisor")
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
        <text x="12" y="16.5" textAnchor="middle" fontSize="12" fontWeight="800" fontFamily="inherit" fill="currentColor" letterSpacing="-0.5">
          RA
        </text>
      </svg>
    );
  const brand = platform !== "other" ? BRANDS[platform] : undefined;
  if (!brand) return <LinkIcon className={className} />;
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className={className}>
      <path d={brand.path} />
    </svg>
  );
}
