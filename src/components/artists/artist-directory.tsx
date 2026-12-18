"use client";

import { useMemo, useState } from "react";
import type { Artist } from "@/lib/artists/types";
import { slugify } from "@/lib/taxonomy";
import { useFollowedIds } from "@/lib/following";
import { PillSelect } from "@/components/feed/pill-select";
import { CheckIcon, SearchIcon, TagIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { ArtistCard } from "./artist-card";

export function ArtistDirectory({ artists, upcoming, genres }: { artists: Artist[]; upcoming: Record<string, number>; genres: string[] }) {
  const [q, setQ] = useState("");
  const [genre, setGenre] = useState("");
  const [followedOnly, setFollowedOnly] = useState(false);
  const followed = useFollowedIds();

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return artists
      .filter((a) => !followedOnly || followed.includes(a.slug))
      .filter((a) => !genre || a.genres.some((g) => slugify(g) === genre))
      .filter((a) => !needle || [a.name, a.city ?? "", ...a.genres].join(" ").toLowerCase().includes(needle))
      .sort((a, b) => a.name.localeCompare(b.name, "nl"));
  }, [artists, q, genre, followedOnly, followed]);

  const genreLabel = genres.find((g) => slugify(g) === genre);

  return (
    <>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center">
        <div className="relative sm:w-80">
          <label htmlFor="dj-q" className="sr-only">
            Zoek een DJ
          </label>
          <SearchIcon className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-silver" />
          <input
            id="dj-q"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Zoek een DJ of stad"
            autoComplete="off"
            className="h-11 w-full rounded-full border border-line-strong bg-transparent pl-11 pr-4 text-sm text-white placeholder:text-silver/80 hover:border-silver focus:border-lime focus:outline-none"
          />
        </div>
        <div className="flex gap-2">
          <PillSelect label="Genre" display={genreLabel ?? "Genre"} icon={TagIcon} value={genre} active={Boolean(genre)} onChange={setGenre}>
            <option value="">Alle genres</option>
            {genres.map((g) => (
              <option key={g} value={slugify(g)}>
                {g}
              </option>
            ))}
          </PillSelect>
          <button
            type="button"
            aria-pressed={followedOnly}
            onClick={() => setFollowedOnly((v) => !v)}
            className={cn(
              "inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold uppercase tracking-wide transition-colors",
              followedOnly ? "border-lime/50 bg-lime/10 text-lime" : "border-line-strong text-white hover:border-silver",
            )}
          >
            <CheckIcon className="size-[18px]" /> Gevolgd
            {followed.length > 0 && <span className="text-silver">({followed.length})</span>}
          </button>
        </div>
      </div>

      <p className="mb-5 mt-6 text-sm text-silver" aria-live="polite">
        {results.length} {results.length === 1 ? "DJ" : "DJ's"}
      </p>

      {results.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {results.map((a) => (
            <ArtistCard key={a.id} artist={a} upcoming={upcoming[a.slug] ?? 0} />
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-line bg-surface px-6 py-16 text-center">
          <p className="text-lg font-semibold">Geen DJ&apos;s gevonden</p>
          <p className="mt-2 text-silver">
            {followedOnly ? "Je volgt nog geen DJ's die hierbij passen." : "Probeer een andere naam of een ander genre."}
          </p>
        </div>
      )}
    </>
  );
}
