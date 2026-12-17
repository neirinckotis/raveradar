"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { EventSummary, Organizer } from "@/lib/events/types";
import { filterEvents, SORT_OPTIONS, TIME_FILTERS, toDayValue, type SortOption, type TimeFilter } from "@/lib/events/filters";
import { CITIES, findCity } from "@/lib/locations";
import { EVENT_TYPES, PROVINCES, slugify } from "@/lib/taxonomy";
import { useQueryState } from "@/lib/hooks/use-query-state";
import { ColumnToggle, EventGrid } from "@/components/events/event-grid";
import { DemoNotice } from "@/components/sections/demo-notice";
import { PillSelect } from "@/components/feed/pill-select";
import {
  ClockIcon,
  CloseIcon,
  MapIcon,
  MapPinIcon,
  SearchIcon,
  SortIcon,
  TagIcon,
  UsersIcon,
  ZapIcon,
} from "@/components/ui/icons";
import { cn } from "@/lib/cn";

const find = <T extends string>(list: readonly T[], slug: string) => list.find((v) => slugify(v) === slug);

/**
 * Full search on /ontdekken: free text plus combinable filters for date
 * (presets or own range), city, province, genre, event type and organizer,
 * sorted by date or popularity. All state lives in the URL.
 */
export function DiscoverSearch({ events, organizers, genres }: { events: EventSummary[]; organizers: Organizer[]; genres: string[] }) {
  const { params, update, clear } = useQueryState();

  const urlQ = params.get("q") ?? "";
  const citySlug = params.get("stad") ?? "";
  const provinceSlug = params.get("provincie") ?? "";
  const genreSlug = params.get("genre") ?? "";
  const typeSlug = params.get("type") ?? "";
  const organizerSlug = params.get("organisator") ?? "";
  const timeParam = params.get("tijd") as TimeFilter | null;
  const time: TimeFilter = TIME_FILTERS.some((t) => t.value === timeParam) ? timeParam! : "alles";
  const from = params.get("van") ?? "";
  const to = params.get("tot") ?? "";
  const sort: SortOption = params.get("sorteer") === "populair" ? "populair" : "datum";

  const city = findCity(citySlug);
  const province = find(PROVINCES, provinceSlug);
  const genre = find(genres, genreSlug);
  const type = find(EVENT_TYPES, typeSlug);
  const organizer = organizers.find((o) => o.slug === organizerSlug);

  // Search updates the results on every keystroke; the URL follows after a short pause.
  const [query, setQuery] = useState(urlQ);
  const [syncedQ, setSyncedQ] = useState(urlQ);
  if (urlQ !== syncedQ) {
    // URL changed from elsewhere (chip removed, back button): adopt it.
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
        province: province ? provinceSlug : undefined,
        genre: genre ? genreSlug : undefined,
        type: type ? typeSlug : undefined,
        organizer: organizer ? organizerSlug : undefined,
        time,
        from,
        to,
        sort,
      }),
    [events, query, city, citySlug, province, provinceSlug, genre, genreSlug, type, typeSlug, organizer, organizerSlug, time, from, to, sort],
  );

  const cityOptions = province ? CITIES.filter((c) => c.province === province) : CITIES;
  const today = toDayValue(new Date());

  // Active filters as removable chips.
  const chips: { key: string; label: string; clear: Record<string, null> }[] = [];
  if (urlQ) chips.push({ key: "q", label: `“${urlQ}”`, clear: { q: null } });
  if (time === "eigen" && (from || to)) {
    const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("nl-BE", { day: "numeric", month: "short" });
    const label = from && to ? `${fmt(from)} tot ${fmt(to)}` : from ? `Vanaf ${fmt(from)}` : `Tot ${fmt(to)}`;
    chips.push({ key: "tijd", label, clear: { tijd: null, van: null, tot: null } });
  } else if (time !== "alles" && time !== "eigen") {
    chips.push({ key: "tijd", label: TIME_FILTERS.find((t) => t.value === time)!.label, clear: { tijd: null } });
  }
  if (province) chips.push({ key: "provincie", label: province, clear: { provincie: null } });
  if (city) chips.push({ key: "stad", label: city.name, clear: { stad: null } });
  if (genre) chips.push({ key: "genre", label: genre, clear: { genre: null } });
  if (type) chips.push({ key: "type", label: type, clear: { type: null } });
  if (organizer) chips.push({ key: "organisator", label: organizer.name, clear: { organisator: null } });

  function clearAll() {
    clearTimeout(pending.current);
    setQuery("");
    setSyncedQ("");
    clear();
  }

  return (
    <div>
      <form role="search" className="relative" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="discover-q" className="sr-only">
          Zoek op event, artiest, locatie of organisator
        </label>
        <SearchIcon className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-silver" />
        <input
          id="discover-q"
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Zoek event, DJ, stad of organisator"
          autoComplete="off"
          enterKeyHint="search"
          className="h-14 w-full rounded-md border border-line bg-surface pl-12 pr-4 text-base text-white placeholder:text-silver/80 transition-colors hover:border-line-strong focus:border-lime focus:outline-none"
        />
      </form>

      {/* Filter pills: one scrollable row on phones, wrapping on larger screens. */}
      <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        <PillSelect
          label="Wanneer"
          display={TIME_FILTERS.find((t) => t.value === time)!.label}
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
          label="Stad"
          display={city?.name ?? "Stad"}
          icon={MapPinIcon}
          value={city ? citySlug : ""}
          active={Boolean(city)}
          onChange={(v) => update({ stad: v || null })}
        >
          <option value="">{province ? `Heel ${province}` : "Alle steden"}</option>
          {cityOptions.map((c) => (
            <option key={c.name} value={slugify(c.name)}>
              {c.name}
            </option>
          ))}
        </PillSelect>
        <PillSelect
          label="Genre"
          display={genre ?? "Genre"}
          icon={TagIcon}
          value={genre ? genreSlug : ""}
          active={Boolean(genre)}
          onChange={(v) => update({ genre: v || null })}
        >
          <option value="">Alle genres</option>
          {genres.map((g) => (
            <option key={g} value={slugify(g)}>
              {g}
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
      </div>

      {time === "eigen" && (
        <fieldset className="mt-4 flex flex-wrap items-end gap-3 rounded-md border border-line bg-surface p-4">
          <legend className="sr-only">Eigen datum</legend>
          <DateField label="Van" value={from} min={today} max={to || undefined} onChange={(v) => update({ van: v || null })} />
          <DateField label="Tot en met" value={to} min={from || today} onChange={(v) => update({ tot: v || null })} />
          <p className="basis-full text-sm text-silver sm:basis-auto sm:pb-3">Kies één of beide datums.</p>
        </fieldset>
      )}

      {chips.length > 0 && (
        <ul className="mt-4 flex flex-wrap items-center gap-2" aria-label="Actieve filters">
          {chips.map((chip) => (
            <li key={chip.key}>
              <button
                type="button"
                onClick={() => {
                  if (chip.key === "q") {
                    clearTimeout(pending.current);
                    setQuery("");
                  }
                  update(chip.clear);
                }}
                aria-label={`Filter ${chip.label} verwijderen`}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-surface-raised pl-3.5 pr-2.5 text-sm font-medium text-white transition-colors hover:bg-line"
              >
                {chip.label}
                <CloseIcon className="size-4 text-silver" />
              </button>
            </li>
          ))}
          <li>
            <button type="button" onClick={clearAll} className="h-9 px-2 text-sm font-medium text-silver underline-offset-4 hover:text-white hover:underline">
              Alles wissen
            </button>
          </li>
        </ul>
      )}

      <div className="mb-5 mt-6 flex items-center justify-between gap-3">
        <p className="text-sm text-silver" aria-live="polite">
          <span className="font-semibold text-white">{results.length}</span> {results.length === 1 ? "event" : "events"}
        </p>
        <div className="flex items-center gap-3">
          <PillSelect
            label="Sorteren"
            display={sort === "populair" ? "Populair" : "Datum"}
            icon={SortIcon}
            value={sort}
            caps={false}
            onChange={(v) => update({ sorteer: v === "populair" ? v : null })}
            className="h-10 text-sm"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                Sorteer op {o.label.toLowerCase()}
              </option>
            ))}
          </PillSelect>
          <ColumnToggle />
        </div>
      </div>

      {events.some((e) => e.isDemo) && <DemoNotice />}

      {results.length > 0 ? (
        <EventGrid events={results} />
      ) : (
        <div className="rounded-lg border border-line bg-surface px-6 py-16 text-center">
          <p className="text-lg font-semibold">Geen events gevonden</p>
          <p className="mt-2 text-silver">Probeer een andere periode, plaats of zoekterm, of wis een paar filters.</p>
          {(chips.length > 0 || query) && (
            <button
              type="button"
              onClick={clearAll}
              className="mt-6 inline-flex h-11 items-center rounded-md border border-line-strong px-5 font-medium hover:border-silver"
            >
              Alle filters wissen
            </button>
          )}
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
          className={cn(
            "h-11 w-full rounded-md border border-line-strong bg-midnight px-3 text-[15px] text-white hover:border-silver focus:border-lime focus:outline-none",
            "[&::-webkit-calendar-picker-indicator]:opacity-60",
          )}
        />
    </label>
  );
}
