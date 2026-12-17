"use client";

import { useMemo } from "react";
import type { EventSummary } from "@/lib/events/types";
import { filterEvents, TIME_FILTERS, type TimeFilter } from "@/lib/events/filters";
import { FEED_CITIES, findFeedCity } from "@/lib/locations";
import { GENRES, slugify } from "@/lib/taxonomy";
import { useFollowedIds } from "@/lib/following";
import { ColumnToggle, EventGrid } from "@/components/events/event-grid";
import { useQueryState } from "@/lib/hooks/use-query-state";
import { DemoNotice } from "@/components/sections/demo-notice";
import { ClockIcon, HeadphonesIcon, MapPinIcon, TagIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { PillSelect } from "./pill-select";

// Compact on phones so all three filters fit on one row without scrolling.
const COMPACT = "max-sm:[&>svg:first-child]:hidden max-sm:h-10 max-sm:gap-1.5 max-sm:pl-3 max-sm:pr-7 max-sm:text-xs max-sm:tracking-normal";

const FEED_TIMES = TIME_FILTERS.filter((t) => t.value !== "eigen");

/**
 * The feed is the one list of every rave, always sorted by date. Kept simple
 * on purpose (Otis): city at the top, then only Wanneer, Genre and Gevolgde DJ's.
 */
export function Feed({ events }: { events: EventSummary[] }) {
  const { params, update, clear } = useQueryState();
  const followedIds = useFollowedIds();

  const citySlug = params.get("stad") ?? "";
  const city = findFeedCity(citySlug);
  const timeParam = params.get("tijd") as TimeFilter | null;
  const time: TimeFilter = timeParam && FEED_TIMES.some((t) => t.value === timeParam) ? timeParam : "alles";
  const genre = params.get("genre") ?? "";
  const followedOnly = params.get("gevolgd") === "1";

  const results = useMemo(
    () =>
      filterEvents(events, {
        city: city ? citySlug : undefined,
        genre: genre || undefined,
        time,
        sort: "datum",
        artistSlugs: followedOnly ? new Set(followedIds) : undefined,
      }),
    [events, city, citySlug, genre, time, followedOnly, followedIds],
  );

  const genreLabel = GENRES.find((g) => slugify(g) === genre);
  const timeLabel = FEED_TIMES.find((t) => t.value === time)?.label ?? "Aankomend";
  const hasFilters = Boolean(city || genre || time !== "alles" || followedOnly);

  return (
    <div className="px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      {/* City header */}
      <header className="flex flex-col items-center text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-lime">Alle raves op datum</p>
        <h1 className="mt-2 text-5xl font-bold tracking-tight sm:text-6xl">{city ? city.name : "Heel België"}</h1>
        <PillSelect
          label="Kies een stad"
          display={city ? "Andere stad" : "Kies je stad"}
          icon={MapPinIcon}
          value={city ? citySlug : ""}
          onChange={(v) => update({ stad: v || null })}
          caps={false}
          className="mt-5 h-12 pl-5 text-base"
        >
          <option value="">Heel België</option>
          {FEED_CITIES.map((c) => (
            <option key={c.name} value={slugify(c.name)}>
              {c.name}
            </option>
          ))}
        </PillSelect>
      </header>

      {/* Filters: one row */}
      <div className="mt-8 flex items-center gap-3">
        <div className="-mx-4 flex flex-1 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] max-sm:justify-center sm:mx-0 sm:justify-center sm:px-0">
          <PillSelect
            label="Wanneer"
            display={timeLabel}
            icon={ClockIcon}
            value={time}
            active={time !== "alles"}
            onChange={(v) => update({ tijd: v === "alles" ? null : v })}
            className={COMPACT}
          >
            {FEED_TIMES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </PillSelect>
          <PillSelect
            label="Genre"
            display={genreLabel ?? "Genre"}
            icon={TagIcon}
            value={genreLabel ? genre : ""}
            active={Boolean(genreLabel)}
            onChange={(v) => update({ genre: v || null })}
            className={COMPACT}
          >
            <option value="">Alle genres</option>
            {GENRES.map((g) => (
              <option key={g} value={slugify(g)}>
                {g}
              </option>
            ))}
          </PillSelect>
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
        <ColumnToggle />
      </div>

      <p className="mb-5 mt-6 text-sm text-silver" aria-live="polite">
        {results.length} {results.length === 1 ? "event" : "events"}
        {hasFilters && (
          <>
            {" · "}
            <button type="button" onClick={clear} className="text-white underline-offset-4 hover:underline">
              Filters wissen
            </button>
          </>
        )}
      </p>

      {events.some((e) => e.isDemo) && <DemoNotice />}

      {results.length > 0 ? (
        <EventGrid events={results} />
      ) : (
        <div className="rounded-lg border border-line bg-surface px-6 py-16 text-center">
          <p className="text-lg font-semibold">Geen events gevonden</p>
          <p className="mt-2 text-silver">
            {followedOnly && followedIds.length === 0
              ? "Je volgt nog geen DJ's. Volg DJ's op de pagina DJ's om hun events hier te zien."
              : "Probeer een andere stad, periode of genre."}
          </p>
        </div>
      )}
    </div>
  );
}
