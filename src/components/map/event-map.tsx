"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { EventSummary } from "@/lib/events/types";
import { filterEvents, TIME_FILTERS, type TimeFilter } from "@/lib/events/filters";
import { FEED_CITIES, findFeedCity } from "@/lib/locations";
import { slugify } from "@/lib/taxonomy";
import { eventPoint } from "@/lib/geo";
import { formatDay, formatTimeRange } from "@/lib/format";
import { useQueryState } from "@/lib/hooks/use-query-state";
import { EventGrid } from "@/components/events/event-grid";
import { PillSelect } from "@/components/feed/pill-select";
import { ClockIcon, CloseIcon, FeedIcon, MapIcon, MapPinIcon, TagIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { LeafletMap, type MapPin } from "./leaflet-map";

const TIMES = TIME_FILTERS.filter((t) => t.value !== "eigen");
const COMPACT = "max-sm:[&>svg:first-child]:hidden max-sm:h-10 max-sm:gap-1.5 max-sm:pl-3 max-sm:pr-7 max-sm:text-xs max-sm:tracking-normal";

type Venue = MapPin & { venue: string; city: string; address: string; events: EventSummary[] };

/** All events on a map: one pin per venue, filters shared with the feed (stad, tijd, genre). */
export function EventMap({ events, genres }: { events: EventSummary[]; genres: string[] }) {
  const { params, update, clear } = useQueryState();
  const [selected, setSelected] = useState<string | null>(null);

  const citySlug = params.get("stad") ?? "";
  const city = findFeedCity(citySlug);
  const timeParam = params.get("tijd") as TimeFilter | null;
  const time: TimeFilter = timeParam && TIMES.some((t) => t.value === timeParam) ? timeParam : "alles";
  const genre = params.get("genre") ?? "";
  const view = params.get("weergave") === "lijst" ? "lijst" : "kaart";

  const results = useMemo(
    () => filterEvents(events, { city: city ? citySlug : undefined, genre: genre || undefined, time, sort: "datum" }),
    [events, city, citySlug, genre, time],
  );

  const { venues, unmapped } = useMemo(() => {
    const byKey = new Map<string, Venue>();
    let unmapped = 0;
    for (const e of results) {
      const point = eventPoint(e);
      if (!point) {
        unmapped++;
        continue;
      }
      const key = slugify(`${e.venue}-${e.city}`) || `${point.lat},${point.lng}`;
      const v = byKey.get(key);
      if (v) {
        v.events.push(e);
        v.count++;
      } else {
        byKey.set(key, {
          key,
          ...point,
          count: 1,
          label: `${e.venue}, ${e.city}`,
          venue: e.venue,
          city: e.city,
          address: [e.street?.split("\n")[0], [e.postalCode, e.city].filter(Boolean).join(" ")].filter(Boolean).join(", "),
          events: [e],
        });
      }
    }
    // Venues whose exact spot is unknown share the city centre: spread them a little so every pin stays clickable.
    const seen = new Map<string, number>();
    for (const v of byKey.values()) {
      const spot = `${v.lat.toFixed(4)},${v.lng.toFixed(4)}`;
      const n = seen.get(spot) ?? 0;
      seen.set(spot, n + 1);
      if (n > 0) {
        const angle = n * 2.4;
        v.lat += Math.sin(angle) * 0.004 * Math.sqrt(n);
        v.lng += Math.cos(angle) * 0.006 * Math.sqrt(n);
      }
    }
    return { venues: [...byKey.values()], unmapped };
  }, [results]);

  const active = venues.find((v) => v.key === selected) ?? null;
  const genreLabel = genres.find((g) => slugify(g) === genre);
  const timeLabel = TIMES.find((t) => t.value === time)?.label ?? "Aankomend";
  const hasFilters = Boolean(city || genre || time !== "alles");

  return (
    <div className="px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      <header className="flex flex-col items-center text-center">
        <h1>
          <span className="block text-sm font-semibold uppercase tracking-[0.3em] text-lime">Raves op de kaart</span>
          <span className="mt-2 block text-4xl font-bold tracking-tight sm:text-6xl">{city ? city.name : "België"}</span>
        </h1>
        <PillSelect
          label="Kies een stad"
          display={city ? "Andere stad" : "Kies je stad"}
          icon={MapPinIcon}
          value={city ? citySlug : ""}
          onChange={(v) => {
            setSelected(null);
            update({ stad: v || null });
          }}
          caps={false}
          className="mt-4 h-11 pl-5 text-base sm:mt-5 sm:h-12"
        >
          <option value="">Heel België</option>
          {FEED_CITIES.map((c) => (
            <option key={c.name} value={slugify(c.name)}>
              {c.name}
            </option>
          ))}
        </PillSelect>
      </header>

      <div className="mt-6 flex items-center justify-between gap-2 sm:mt-8">
        <div className="flex gap-2">
          <PillSelect
            label="Wanneer"
            display={timeLabel}
            icon={ClockIcon}
            value={time}
            active={time !== "alles"}
            onChange={(v) => {
              setSelected(null);
              update({ tijd: v === "alles" ? null : v });
            }}
            className={COMPACT}
          >
            {TIMES.map((t) => (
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
            onChange={(v) => {
              setSelected(null);
              update({ genre: v || null });
            }}
            className={COMPACT}
          >
            <option value="">Alle genres</option>
            {genres.map((g) => (
              <option key={g} value={slugify(g)}>
                {g}
              </option>
            ))}
          </PillSelect>
        </div>
        <div role="group" aria-label="Weergave" className="flex shrink-0 rounded-full border border-line-strong p-1">
          {[
            { v: "kaart", label: "Kaart", Icon: MapIcon },
            { v: "lijst", label: "Lijst", Icon: FeedIcon },
          ].map(({ v, label, Icon }) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              aria-label={label}
              onClick={() => update({ weergave: v === "kaart" ? null : v })}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors max-sm:h-8 max-sm:px-2.5",
                view === v ? "bg-lime text-midnight" : "text-silver hover:text-white",
              )}
            >
              <Icon className="size-4" /> <span className="max-sm:hidden">{label}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="mb-4 mt-4 text-sm text-silver sm:mb-5 sm:mt-6" aria-live="polite">
        {results.length} {results.length === 1 ? "event" : "events"}
        {view === "kaart" && ` op ${venues.length} ${venues.length === 1 ? "locatie" : "locaties"}`}
        {view === "kaart" && unmapped > 0 && ` · ${unmapped} zonder locatie`}
        {hasFilters && (
          <>
            {" · "}
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                clear();
              }}
              className="text-white underline-offset-4 hover:underline"
            >
              Filters wissen
            </button>
          </>
        )}
      </p>

      {view === "lijst" ? (
        results.length > 0 ? (
          <EventGrid events={results} />
        ) : (
          <Empty none={events.length === 0} />
        )
      ) : (
        <div className="relative isolate h-[68dvh] min-h-[420px] sm:h-[calc(100dvh-20rem)] overflow-hidden rounded-lg border border-line bg-surface">
          <LeafletMap pins={venues} selected={selected} onSelect={setSelected} />
          {active && <VenuePanel venue={active} onClose={() => setSelected(null)} />}
          {!active && venues.length > 0 && (
            <p className="pointer-events-none absolute bottom-3 left-1/2 z-[500] -translate-x-1/2 whitespace-nowrap rounded-full bg-midnight/85 px-4 py-2 text-xs text-silver backdrop-blur-sm">
              Tik op een pin om de events te zien
            </p>
          )}
          {venues.length === 0 && (
            <div className="absolute inset-0 z-[500] grid place-items-center bg-midnight/60 p-6">
              <Empty none={events.length === 0} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Empty({ none }: { none: boolean }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-6 py-16 text-center">
      <p className="text-lg font-semibold">{none ? "Nog geen raves gepland" : "Geen events gevonden"}</p>
      <p className="mt-2 text-silver">{none ? "De agenda wordt elke dag aangevuld. Kom snel terug!" : "Probeer een andere stad, periode of genre."}</p>
    </div>
  );
}

function VenuePanel({ venue, onClose }: { venue: Venue; onClose: () => void }) {
  return (
    <section
      aria-label={`Events in ${venue.venue}`}
      className="absolute inset-x-2 bottom-2 z-[500] flex max-h-[60%] flex-col overflow-hidden rounded-lg border border-line-strong bg-midnight/95 shadow-2xl backdrop-blur-md sm:inset-x-auto sm:left-3 sm:top-3 sm:bottom-3 sm:max-h-none sm:w-96"
    >
      <header className="flex items-start gap-3 border-b border-line p-4">
        <MapPinIcon className="mt-1 size-5 shrink-0 text-lime" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold">{venue.venue}</h2>
          <p className="truncate text-sm text-silver">{venue.address || venue.city}</p>
          {venue.approximate && <p className="mt-1 text-xs text-silver/80">Ligging bij benadering (centrum {venue.city})</p>}
        </div>
        <button type="button" onClick={onClose} aria-label="Sluiten" className="grid size-9 shrink-0 place-items-center rounded-full border border-line-strong hover:border-silver">
          <CloseIcon className="size-4" />
        </button>
      </header>
      <ul className="flex-1 divide-y divide-line overflow-y-auto">
        {venue.events.map((e) => (
          <li key={e.id}>
            <Link href={`/events/${e.slug}`} className="flex gap-3 px-4 py-3 transition-colors hover:bg-surface-raised">
              <span className="w-14 shrink-0 rounded-md bg-surface-raised px-1.5 py-1.5 text-center text-[11px] font-semibold uppercase leading-tight tracking-wide">
                {formatDay(e.startsAt)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 font-semibold leading-snug">{e.name}</span>
                <span className="mt-0.5 block truncate text-xs text-silver">
                  {formatTimeRange(e.startsAt, e.endsAt)}
                  {e.genres.length > 0 && ` · ${e.genres.slice(0, 3).join(", ")}`}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
