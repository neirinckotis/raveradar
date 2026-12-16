"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useSyncExternalStore } from "react";
import type { EventSummary } from "@/lib/events/types";
import { filterEvents, TIME_FILTERS, type TimeFilter } from "@/lib/events/filters";
import { CITIES, findCity } from "@/lib/locations";
import { GENRES, PROVINCES, slugify } from "@/lib/taxonomy";
import { useFavoriteIds } from "@/lib/favorites";
import { useFollowedIds } from "@/lib/following";
import { EventCard } from "@/components/events/event-card";
import { DemoNotice } from "@/components/sections/demo-notice";
import {
  ClockIcon,
  HeadphonesIcon,
  HeartIcon,
  LayoutOneIcon,
  LayoutThreeIcon,
  LayoutTwoIcon,
  MapPinIcon,
  SearchIcon,
  TagIcon,
} from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { PillSelect } from "./pill-select";

// ---- grid density (1/2/3 columns), remembered on this device ----
const COLS_KEY = "ravesbe:feed-cols";
const colsListeners = new Set<() => void>();
function subscribeCols(l: () => void) {
  colsListeners.add(l);
  return () => colsListeners.delete(l);
}
function getCols() {
  const v = Number(window.localStorage.getItem(COLS_KEY));
  return v === 1 || v === 2 || v === 3 ? v : 3;
}
function setCols(v: number) {
  window.localStorage.setItem(COLS_KEY, String(v));
  colsListeners.forEach((l) => l());
}

const GRID: Record<number, string> = {
  1: "mx-auto max-w-xl grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 xl:grid-cols-3",
};

export function Feed({ events }: { events: EventSummary[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const favoriteIds = useFavoriteIds();
  const followedIds = useFollowedIds();
  const cols = useSyncExternalStore(subscribeCols, getCols, () => 3);

  const citySlug = params.get("stad") ?? "";
  const city = findCity(citySlug);
  const time = (params.get("tijd") as TimeFilter | null) ?? "alles";
  const genre = params.get("genre") ?? "";
  const savedOnly = params.get("bewaard") === "1";
  const followedOnly = params.get("gevolgd") === "1";
  const q = params.get("q") ?? "";

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const results = useMemo(
    () =>
      filterEvents(events, {
        q,
        city: city ? citySlug : undefined,
        genre: genre || undefined,
        time,
        onlyIds: savedOnly ? new Set(favoriteIds) : undefined,
        artistSlugs: followedOnly ? new Set(followedIds) : undefined,
      }),
    [events, q, city, citySlug, genre, time, savedOnly, favoriteIds, followedOnly, followedIds],
  );

  const genreLabel = GENRES.find((g) => slugify(g) === genre);
  const timeLabel = TIME_FILTERS.find((t) => t.value === time)?.label ?? "Alles";
  const hasFilters = Boolean(city || genre || time !== "alles" || savedOnly || followedOnly || q);

  return (
    <div className="px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      {/* Location header */}
      <header className="flex flex-col items-center text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-lime">
          {city ? city.province : "Elektronische events"}
        </p>
        <h1 className="mt-2 text-5xl font-bold tracking-tight sm:text-6xl">{city ? city.name : "Heel België"}</h1>
        <PillSelect
          label="Kies een stad"
          display={city ? "Andere stad" : "Kies je stad"}
          icon={MapPinIcon}
          value={citySlug}
          onChange={(v) => update({ stad: v || null })}
          caps={false}
          className="mt-5 h-12 pl-5 text-base"
        >
          <option value="">Heel België</option>
          {PROVINCES.map((p) => {
            const cities = CITIES.filter((c) => c.province === p);
            if (!cities.length) return null;
            return (
              <optgroup key={p} label={p}>
                {cities.map((c) => (
                  <option key={c.name} value={slugify(c.name)}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            );
          })}
        </PillSelect>
      </header>

      {/* Filters */}
      <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0 lg:flex-1">
          <PillSelect
            label="Wanneer"
            display={timeLabel}
            icon={ClockIcon}
            value={time}
            active={time !== "alles"}
            onChange={(v) => update({ tijd: v === "alles" ? null : v })}
          >
            {TIME_FILTERS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </PillSelect>
          <PillSelect
            label="Genre"
            display={genreLabel ?? "Genre"}
            icon={TagIcon}
            value={genre}
            active={Boolean(genre)}
            onChange={(v) => update({ genre: v || null })}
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
            aria-pressed={savedOnly}
            onClick={() => update({ bewaard: savedOnly ? null : "1" })}
            className={cn(
              "inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold uppercase tracking-wide transition-colors",
              savedOnly ? "border-lime/50 bg-lime/10 text-lime" : "border-line-strong text-white hover:border-silver",
            )}
          >
            <HeartIcon className={cn("size-[18px]", savedOnly && "fill-current")} /> Bewaard
          </button>
          <button
            type="button"
            aria-pressed={followedOnly}
            onClick={() => update({ gevolgd: followedOnly ? null : "1" })}
            className={cn(
              "inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold uppercase tracking-wide transition-colors",
              followedOnly ? "border-lime/50 bg-lime/10 text-lime" : "border-line-strong text-white hover:border-silver",
            )}
          >
            <HeadphonesIcon className="size-[18px]" /> Gevolgde DJ&apos;s
          </button>
        </div>

        <div className="flex items-center gap-3">
          <form
            role="search"
            className="relative flex-1 lg:w-72 lg:flex-none"
            onSubmit={(e) => {
              e.preventDefault();
              const value = new FormData(e.currentTarget).get("q");
              update({ q: typeof value === "string" && value.trim() ? value.trim() : null });
            }}
          >
            <label htmlFor="feed-q" className="sr-only">
              Zoek op event, artiest of locatie
            </label>
            <SearchIcon className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-silver" />
            <input
              id="feed-q"
              key={q}
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Zoek event, artiest of locatie"
              autoComplete="off"
              onChange={(e) => {
                if (e.target.value === "" && q) update({ q: null });
              }}
              className="h-11 w-full rounded-full border border-line-strong bg-transparent pl-11 pr-4 text-sm text-white placeholder:text-silver/80 hover:border-silver focus:border-lime focus:outline-none"
            />
          </form>

          <div role="group" aria-label="Weergave" className="hidden shrink-0 rounded-full border border-line-strong p-1 sm:flex">
            {[
              { n: 1, Icon: LayoutOneIcon, label: "1 kolom" },
              { n: 2, Icon: LayoutTwoIcon, label: "2 kolommen" },
              { n: 3, Icon: LayoutThreeIcon, label: "3 kolommen" },
            ].map(({ n, Icon, label }) => (
              <button
                key={n}
                type="button"
                aria-pressed={cols === n}
                aria-label={label}
                onClick={() => setCols(n)}
                className={cn(
                  "grid size-9 place-items-center rounded-full transition-colors",
                  cols === n ? "bg-lime text-midnight" : "text-silver hover:text-white",
                )}
              >
                <Icon className="size-[18px]" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="mb-5 mt-6 text-sm text-silver" aria-live="polite">
        {results.length} {results.length === 1 ? "event" : "events"}
        {hasFilters && (
          <>
            {" · "}
            <button type="button" onClick={() => router.replace(pathname, { scroll: false })} className="text-white underline-offset-4 hover:underline">
              Filters wissen
            </button>
          </>
        )}
      </p>

      {events.some((e) => e.isDemo) && <DemoNotice />}

      {results.length > 0 ? (
        <div className={cn("grid gap-5", GRID[cols])}>
          {results.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-line bg-surface px-6 py-16 text-center">
          <p className="text-lg font-semibold">Geen events gevonden</p>
          <p className="mt-2 text-silver">
            {followedOnly && followedIds.length === 0 ? "Je volgt nog geen DJ's. Volg DJ's op de pagina DJ's om hun events hier te zien." : savedOnly ? "Je hebt nog geen events bewaard die bij deze filters passen." : "Probeer een andere stad, periode of zoekterm."}
          </p>
        </div>
      )}
    </div>
  );
}
