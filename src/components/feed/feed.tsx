"use client";

import { useMemo } from "react";
import type { EventSummary, Organizer } from "@/lib/events/types";
import { filterEvents, TIME_FILTERS, toDayValue, type TimeFilter } from "@/lib/events/filters";
import { CITIES, findCity } from "@/lib/locations";
import { EVENT_TYPES, GENRES, PROVINCES, slugify } from "@/lib/taxonomy";
import { useFavoriteIds } from "@/lib/favorites";
import { useFollowedIds } from "@/lib/following";
import { ColumnToggle, EventGrid } from "@/components/events/event-grid";
import { useQueryState } from "@/lib/hooks/use-query-state";
import { DemoNotice } from "@/components/sections/demo-notice";
import {
  ClockIcon,
  HeadphonesIcon,
  HeartIcon,
  MapIcon,
  MapPinIcon,
  SearchIcon,
  TagIcon,
  UsersIcon,
  ZapIcon,
} from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { PillSelect } from "./pill-select";

const find = <T extends string>(list: readonly T[], slug: string) => list.find((v) => slugify(v) === slug);

/**
 * The feed is the one list of every rave in Belgium, always sorted by date,
 * with all filters. No personalisation: saved / followed are opt-in filters.
 */
export function Feed({ events, organizers }: { events: EventSummary[]; organizers: Organizer[] }) {
  const { params, update, clear } = useQueryState();
  const favoriteIds = useFavoriteIds();
  const followedIds = useFollowedIds();

  const citySlug = params.get("stad") ?? "";
  const city = findCity(citySlug);
  const timeParam = params.get("tijd") as TimeFilter | null;
  const time: TimeFilter = TIME_FILTERS.some((t) => t.value === timeParam) ? timeParam! : "alles";
  const from = params.get("van") ?? "";
  const to = params.get("tot") ?? "";
  const genre = params.get("genre") ?? "";
  const provinceSlug = params.get("provincie") ?? "";
  const typeSlug = params.get("type") ?? "";
  const organizerSlug = params.get("organisator") ?? "";
  const province = find(PROVINCES, provinceSlug);
  const type = find(EVENT_TYPES, typeSlug);
  const organizer = organizers.find((o) => o.slug === organizerSlug);
  const savedOnly = params.get("bewaard") === "1";
  const followedOnly = params.get("gevolgd") === "1";
  const q = params.get("q") ?? "";

  const results = useMemo(
    () =>
      filterEvents(events, {
        q,
        city: city ? citySlug : undefined,
        province: province ? provinceSlug : undefined,
        genre: genre || undefined,
        type: type ? typeSlug : undefined,
        organizer: organizer ? organizerSlug : undefined,
        time,
        from,
        to,
        sort: "datum",
        onlySlugs: savedOnly ? new Set(favoriteIds) : undefined,
        artistSlugs: followedOnly ? new Set(followedIds) : undefined,
      }),
    [events, q, city, citySlug, province, provinceSlug, genre, type, typeSlug, organizer, organizerSlug, time, from, to, savedOnly, favoriteIds, followedOnly, followedIds],
  );

  const genreLabel = GENRES.find((g) => slugify(g) === genre);
  const timeLabel = TIME_FILTERS.find((t) => t.value === time)?.label ?? "Aankomend";
  const cityOptions = province ? CITIES.filter((c) => c.province === province) : CITIES;
  const today = toDayValue(new Date());
  const hasFilters = Boolean(city || province || type || organizer || genre || time !== "alles" || savedOnly || followedOnly || q);

  return (
    <div className="px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      {/* Location header */}
      <header className="flex flex-col items-center text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-lime">
          {city ? city.province : "Alle raves op datum"}
        </p>
        <h1 className="mt-2 text-5xl font-bold tracking-tight sm:text-6xl">{city ? city.name : province ?? "Heel België"}</h1>
        <PillSelect
          label="Kies een stad"
          display={city ? "Andere stad" : "Kies je stad"}
          icon={MapPinIcon}
          value={citySlug}
          onChange={(v) => update({ stad: v || null })}
          caps={false}
          className="mt-5 h-12 pl-5 text-base"
        >
          <option value="">{province ? `Heel ${province}` : "Heel België"}</option>
          {PROVINCES.map((p) => {
            const cities = cityOptions.filter((c) => c.province === p);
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
            onChange={(v) => update(v === "eigen" ? { tijd: v } : { tijd: v === "alles" ? null : v, van: null, tot: null })}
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
          <PillSelect
            label="Provincie"
            display={province ?? "Provincie"}
            icon={MapIcon}
            value={province ? provinceSlug : ""}
            active={Boolean(province)}
            onChange={(v) => {
              const keepCity = city && v && slugify(city.province) === v;
              update({ provincie: v || null, stad: keepCity ? citySlug : null });
            }}
          >
            <option value="">Alle provincies</option>
            {PROVINCES.map((p) => (
              <option key={p} value={slugify(p)}>
                {p}
              </option>
            ))}
          </PillSelect>
          <PillSelect
            label="Type event"
            display={type ?? "Type"}
            icon={ZapIcon}
            value={type ? typeSlug : ""}
            active={Boolean(type)}
            onChange={(v) => update({ type: v || null })}
          >
            <option value="">Alle types</option>
            {EVENT_TYPES.map((t) => (
              <option key={t} value={slugify(t)}>
                {t}
              </option>
            ))}
          </PillSelect>
          <PillSelect
            label="Organisator"
            display={organizer?.name ?? "Organisator"}
            icon={UsersIcon}
            value={organizer ? organizerSlug : ""}
            active={Boolean(organizer)}
            onChange={(v) => update({ organisator: v || null })}
          >
            <option value="">Alle organisatoren</option>
            {organizers.map((o) => (
              <option key={o.slug} value={o.slug}>
                {o.name}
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

          <ColumnToggle />
        </div>
      </div>

      {time === "eigen" && (
        <fieldset className="mt-4 flex flex-wrap items-end justify-center gap-3 rounded-md border border-line bg-surface p-4">
          <legend className="sr-only">Eigen datum</legend>
          <DateField label="Van" value={from} min={today} max={to || undefined} onChange={(v) => update({ van: v || null })} />
          <DateField label="Tot en met" value={to} min={from || today} onChange={(v) => update({ tot: v || null })} />
        </fieldset>
      )}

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
            {followedOnly && followedIds.length === 0 ? "Je volgt nog geen DJ's. Volg DJ's op de pagina DJ's om hun events hier te zien." : savedOnly ? "Je hebt nog geen events bewaard die bij deze filters passen." : "Probeer een andere stad, periode of zoekterm, of wis een paar filters."}
          </p>
        </div>
      )}
    </div>
  );
}

function DateField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: string;
  min?: string;
  max?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex min-w-40 flex-1 flex-col gap-1.5 text-sm font-medium text-silver sm:flex-none">
      {label}
      <input
        type="date"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-md border border-line-strong bg-midnight px-3 text-[15px] text-white hover:border-silver focus:border-lime focus:outline-none [&::-webkit-calendar-picker-indicator]:opacity-60"
      />
    </label>
  );
}
