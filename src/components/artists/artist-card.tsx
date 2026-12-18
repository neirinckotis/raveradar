import Link from "next/link";
import type { Artist } from "@/lib/artists/types";
import { Tag } from "@/components/ui/tag";
import { MapPinIcon } from "@/components/ui/icons";
import { ArtistAvatar } from "./artist-avatar";
import { countryName } from "@/lib/artists/profile";
import { FollowButton } from "./follow-button";

export function ArtistCard({ artist, upcoming }: { artist: Artist; upcoming: number }) {
  return (
    <article className="group relative flex flex-col items-center gap-4 rounded-lg border border-line bg-surface p-6 text-center transition-colors hover:border-line-strong">
      {artist.isDemo && (
        <Tag tone="demo" className="absolute left-3 top-3">
          DEMO
        </Tag>
      )}
      <ArtistAvatar name={artist.name} photoUrl={artist.photoUrl} avatarUrl={artist.avatarUrl} className="size-28 text-4xl" />
      <div>
        <h3 className="text-xl font-bold tracking-tight">
          <Link href={`/djs/${artist.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none group-has-[a:focus-visible]:underline">
            {artist.name}
          </Link>
        </h3>
        {(artist.city || artist.country) && (
          <p className="mt-1 flex items-center justify-center gap-1 text-sm text-silver">
            <MapPinIcon className="size-4" /> {[artist.city, countryName(artist.country)].filter(Boolean).join(", ")}
          </p>
        )}
      </div>
      <ul className="flex flex-wrap justify-center gap-1.5" aria-label="Genres">
        {artist.genres.map((g) => (
          <li key={g}>
            <Tag className="uppercase">{g}</Tag>
          </li>
        ))}
      </ul>
      <p className="text-sm text-silver">
        {upcoming === 0 ? "Geen events gepland" : upcoming === 1 ? "1 event gepland" : `${upcoming} events gepland`}
      </p>
      <FollowButton slug={artist.slug} name={artist.name} className="mt-auto" />
    </article>
  );
}
