"use client";

import { GenreChips, GenreFilter } from "@/components/filters/genre-filter";
import { formatGenreParam, parseGenreParam, resolveGenreFilter, type GenreOption } from "@/lib/genres/groups";
import { useEffect, useMemo, useRef, useState } from "react";
import type { EventSummary } from "@/lib/events/types";
import { filterEvents, TIME_FILTERS, type TimeFilter } from "@/lib/events/filters";
import { cityOptions, findFeedCity } from "@/lib/locations";
import { useFollowedIds } from "@/lib/following";
import { ColumnToggle, EventGrid } from "@/components/events/event-grid";
import { useQueryState } from "@/lib/hooks/use-query-state";
import { ChevronLeftIcon, ChevronRightIcon, ClockIcon, HeadphonesIcon, MapPinIcon, SearchIcon } from "@/components/ui/icons";
import Link from "next/link";
import { regionByKey, type RegionKey } from "@/lib/regions";
import { cn } from "@/lib/cn";
import { ChoiceFilter } from "@/components/filters/filter-panel";

// Compact on phones so all three filters fit on one row without scrolling.
const COMPACT = "max-sm:[&>svg:first-child]:hidden max-sm:h-10 max-sm:gap-1.5 max-sm:pl-3 max-sm:pr-2.5 max-sm:text-xs max-sm:tracking-normal";

const FEED_TIMES = TIME_FILTERS.filter((t) => t.value !== "eigen");

/**
 * The feed is the one list of every rave, always sorted by date. Kept simple
 * on purpose (Otis): city at the top, then only Wanneer, Genre, Gevolgde DJ's and search.
 */
export function Feed({
  events,
  genres,
  region: regionKey = "belgie",
  regions = ["belgie"],
}: {
  /** Only the events of this region. */
  events: EventSummary[];
  genres: GenreOption[];
  region?: RegionKey;
  /** The regions that have events, in order (België, Nederland, Rest van de wereld). */
  regions?: RegionKey[];
}) {
  const { params, update, clear } = useQueryState();
  const region = regionByKey(regionKey);
  // Arrows to the previous / next feed that has events (België → Nederland → Rest van de wereld).
  const at = regions.indexOf(regionKey);
  const prev = at > 0 ? regionByKey(regions[at - 1]) : undefined;
  const next = at > -1 && at < regions.length - 1 ? regionByKey(regions[at + 1]) : undefined;
  const regionHref = (path: string) => {
    // Keep the filters, but not the city (cities differ per feed).
    const q = new URLSearchParams(params.toString());
    q.delete("stad");
    const qs = q.toString();
    return qs ? `${path}?${qs}` : path;
  };
  const followedIds = useFollowedIds();

  const citySlug = params.get("stad") ?? "";
  // Antwerpen, Gent, Brussel + every other city that has events (new cities appear by themselves).
  const cities = useMemo(() => cityOptions(events, { belgium: regionKey === "belgie" }), [events, regionKey]);
  const city = findFeedCity(citySlug, cities);
  const timeParam = params.get("tijd") as TimeFilter | null;
  const time: TimeFilter = timeParam && FEED_TIMES.some((t) => t.value === timeParam) ? timeParam : "alles";
  const genre = params.get("genre") ?? "";
  const genreFilter = useMemo(() => resolveGenreFilter(genre, genres), [genre, genres]);
  const selectedGenres = useMemo(() => parseGenreParam(genre), [genre]);
  const setGenres = (next: string[]) => update({ genre: formatGenreParam(next) });
  const followedOnly = params.get("gevolgd") === "1";
  const urlQ = params.get("q") ?? "";

  // Results update on every keystroke; the URL follows after a short pause.
  const [query, setQuery] = useState(urlQ);
  const [syncedQ, setSyncedQ] = useState(urlQ);
  if (urlQ !== syncedQ) {
    // URL changed elsewhere (filters wissen, back button): adopt it.
    setSyncedQ(urlQ);
    setQuery(urlQ);
  }
  const pending = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(pending.current), []);
  function onQueryChange(value: string) {
    setQuery(value);
    clearTimeout(pending.current);
    pending.current = setTimeout(() => {
      setSyncedQ(value.trim());
      update({ q: value.trim() || null });
    }, 350);
  }

  const results = useMemo(
    () =>
      filterEvents(events, {
        q: query,
        city: city ? citySlug : undefined,
        genreSlugs: genreFilter?.slugs,
        time,
        sort: "datum",
        artistSlugs: followedOnly ? new Set(followedIds) : undefined,
      }),
    [events, query, city, citySlug, genreFilter, time, followedOnly, followedIds],
  );

  const timeLabel = FEED_TIMES.find((t) => t.value === time)?.label ?? "Aankomend";
  const hasFilters = Boolean(query || city || genre || time !== "alles" || followedOnly);

  return (
    <div className="px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      {/* City header */}
      <header className="flex flex-col items-center text-center">
        <h1>
          <span className="block text-sm font-semibold uppercase tracking-[0.3em] text-lime">Alle raves in</span>
          <span
            className={cn(
              "relative mt-2 inline-block font-bold tracking-tight",
              !city && region.name.length > 12 ? "text-4xl sm:text-6xl" : "text-5xl sm:text-6xl",
            )}
          >
            {city ? city.name : region.name}
            {/* Arrows sit outside the word, so the name itself stays centred. */}
            {!city && prev && (
              <Link
                href={regionHref(prev.path)}
                aria-label={`Naar de raves in ${prev.name}`}
                title={prev.name}
                className="absolute right-full top-1/2 mr-2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-lime transition-colors hover:bg-lime/10 sm:mr-3 sm:size-12"
              >
                <ChevronLeftIcon className="size-7 sm:size-9" strokeWidth={2.25} />
              </Link>
            )}
            {!city && next && (
              <Link
                href={regionHref(next.path)}
                aria-label={`Naar de raves in ${next.name}`}
                title={next.name}
                className="absolute left-full top-1/2 ml-2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-lime transition-colors hover:bg-lime/10 sm:ml-3 sm:size-12"
              >
                <ChevronRightIcon className="size-7 sm:size-9" strokeWidth={2.25} />
              </Link>
            )}
          </span>
        </h1>
        <div className="mt-5">
          <ChoiceFilter
            label="Kies een stad"
            text={city ? "Andere stad" : "Kies je stad"}
            icon={MapPinIcon}
            caps={false}
            align="center"
            value={city ? citySlug : ""}
            onChange={(v) => update({ stad: v || null })}
            options={[{ value: "", label: region.everywhere }, ...cities.map((c) => ({ value: c.slug, label: c.name }))]}
            className="h-12 pl-5 text-base"
          />
        </div>
      </header>

      {/* Filters and search: one row (search drops below the pills on phones) */}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex shrink-0 flex-wrap justify-center gap-2">
          <ChoiceFilter
            label="Wanneer"
            text={timeLabel}
            icon={ClockIcon}
            active={time !== "alles"}
            value={time}
            onChange={(v) => update({ tijd: v === "alles" ? null : v })}
            options={FEED_TIMES.map((t) => ({ value: t.value, label: t.label }))}
            className={COMPACT}
          />
          <GenreFilter
            genres={genres}
            selected={selectedGenres}
            onChange={setGenres}
            resultCount={results.length}
            className={COMPACT}
          />
          <button
            type="button"
            aria-pressed={followedOnly}
            onClick={() => update({ gevolgd: followedOnly ? null : "1" })}
            className={cn(
              "inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold uppercase tracking-wide transition-colors",
              "max-sm:h-10 max-sm:gap-1.5 max-sm:px-3 max-sm:text-xs max-sm:tracking-normal max-sm:[&>svg]:hidden",
              followedOnly ? "border-lime/50 bg-lime/10 text-lime" : "border-line-strong text-white hover:border-silver",
            )}
          >
            <HeadphonesIcon className="size-[18px] max-sm:size-4" /> Gevolgde DJ&apos;s
          </button>
        </div>
        <form role="search" className="relative flex-1 sm:min-w-64" onSubmit={(e) => e.preventDefault()}>
          <label htmlFor="feed-q" className="sr-only">
            Zoek op event, DJ of locatie
          </label>
          <SearchIcon className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-silver" />
          <input
            id="feed-q"
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Zoek event, DJ of locatie"
            autoComplete="off"
            enterKeyHint="search"
            className="h-11 w-full rounded-full border border-line-strong bg-transparent pl-11 pr-4 text-sm text-white placeholder:text-silver/80 hover:border-silver focus:border-lime focus:outline-none max-sm:h-10"
          />
        </form>
        <ColumnToggle />
      </div>
      <GenreChips genres={genres} selected={selectedGenres} onChange={setGenres} />

      <p className="mb-5 mt-6 text-sm text-silver" aria-live="polite">
        {results.length} {results.length === 1 ? "event" : "events"}
        {hasFilters && (
          <>
            {" · "}
            <button
              type="button"
              onClick={() => {
                clearTimeout(pending.current);
                setQuery("");
                clear();
              }}
              className="text-white underline-offset-4 hover:underline">
              Filters wissen
            </button>
          </>
        )}
      </p>

      {results.length > 0 ? (
        <EventGrid events={results} />
      ) : (
        <div className="rounded-lg border border-line bg-surface px-6 py-16 text-center">
          <p className="text-lg font-semibold">{events.length === 0 ? "Nog geen raves gepland" : "Geen events gevonden"}</p>
          <p className="mt-2 text-silver">
            {events.length === 0
              ? "De agenda wordt elke dag aangevuld. Kom snel terug!"
              : followedOnly && followedIds.length === 0
                ? "Je volgt nog geen DJ's. Volg DJ's op de pagina DJ's om hun events hier te zien."
                : "Probeer een andere stad, periode, genre of zoekterm."}
          </p>
        </div>
      )}
    </div>
  );
}
