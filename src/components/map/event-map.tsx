"use client";

import { GenreOptions } from "@/components/filters/genre-options";
import { resolveGenreFilter, type GenreOption } from "@/lib/genres/groups";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { EventSummary } from "@/lib/events/types";
import { filterEvents, TIME_FILTERS, type TimeFilter } from "@/lib/events/filters";
import { cityOptions } from "@/lib/locations";
import { slugify } from "@/lib/taxonomy";
import { distanceKm, eventPoint, routeLinks } from "@/lib/geo";
import { formatDay, formatTimeRange } from "@/lib/format";
import { useQueryState } from "@/lib/hooks/use-query-state";
import { PillSelect } from "@/components/feed/pill-select";
import { ArrowRightIcon, ChevronRightIcon, ClockIcon, MapPinIcon, NavigationIcon, SearchIcon, TagIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { ClubMap, type ClubPin } from "./club-map";
import { isRoundLogo } from "@/lib/logo";
import { REGIONS, regionOf, type RegionKey } from "@/lib/regions";

const TIMES = TIME_FILTERS.filter((t) => t.value !== "eigen");

type Club = ClubPin & {
  venue: string;
  venueSlug: string;
  /** km from the visitor, once "Dichtbij mij" is on. */
  distance?: number;
  city: string;
  address: string;
  events: EventSummary[];
};

// ---- "Vanavond 23:00" / "Morgen 22:00" / "Vr 18 dec" in Belgian time ----
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit", day: "2-digit" });
const timeOnly = new Intl.DateTimeFormat("nl-BE", { timeZone: "Europe/Brussels", hour: "2-digit", minute: "2-digit" });
function when(iso: string, now: Date) {
  const d = new Date(iso);
  const today = dayKey.format(now);
  const tomorrow = dayKey.format(new Date(now.getTime() + 86_400_000));
  const k = dayKey.format(d);
  // Started earlier but still going (e.g. since last night): it is on tonight.
  if (k === today || d < now) return { label: `Vanavond ${timeOnly.format(d)}`, tonight: true };
  if (k === tomorrow) return { label: `Morgen ${timeOnly.format(d)}`, tonight: false };
  const s = formatDay(iso).replace(".", "");
  return { label: s.charAt(0).toUpperCase() + s.slice(1), tonight: false };
}

function initials(name: string) {
  const words = name.replace(/^(club|the)\s+/i, "").split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2)).toUpperCase();
}

/**
 * Map page in the spirit of Studentenfeesten's "Spots": a list of clubs on the
 * left (search, city pills with counts, cards) and the club map on the right.
 */
export function EventMap({ events: allEvents, genres }: { events: EventSummary[]; genres: GenreOption[] }) {
  const { params, update } = useQueryState();
  // Country pills: België, plus Nederland / Rest van de wereld only while they have events (like the feeds).
  const regions = useMemo(
    () => REGIONS.filter((r) => r.key === "belgie" || allEvents.some((e) => regionOf(e.country) === r.key)),
    [allEvents],
  );
  const landParam = params.get("land");
  const region: RegionKey = regions.find((r) => r.key === landParam)?.key ?? "belgie";
  const events = useMemo(() => allEvents.filter((e) => regionOf(e.country) === region), [allEvents, region]);
  const [selected, setSelected] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [now, setNow] = useState<Date | null>(null);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState<"idle" | "busy" | "error">("idle");

  function findMe() {
    if (me) {
      setMe(null);
      return;
    }
    if (!("geolocation" in navigator)) return setLocating("error");
    setLocating("busy");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating("idle");
        setSelected(null);
        setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => setLocating("error"),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }
  // Relative labels ("Vanavond") depend on the visitor's clock: set after hydration.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setNow(new Date()), []);

  const citySlug = params.get("stad") ?? "";
  const timeParam = params.get("tijd") as TimeFilter | null;
  const time: TimeFilter = timeParam && TIMES.some((t) => t.value === timeParam) ? timeParam : "alles";
  const genre = params.get("genre") ?? "";
  const genreFilter = useMemo(() => resolveGenreFilter(genre, genres), [genre, genres]);

  // Time + genre + search; the city is applied per pill so every pill can show its count.
  const matching = useMemo(() => filterEvents(events, { q, genreSlugs: genreFilter?.slugs, time, sort: "datum" }), [events, q, genreFilter, time]);

  const allClubs = useMemo(() => {
    const byKey = new Map<string, Club>();
    for (const e of matching) {
      const point = eventPoint(e);
      if (!point) continue;
      const key = slugify(`${e.venue}-${e.city}`);
      const c = byKey.get(key);
      if (c) {
        c.events.push(e);
        continue;
      }
      const v = slugify(e.venue);
      const o = slugify(e.organizer.name);
      const organizerIsVenue = Boolean(v && o && (o.includes(v) || v.includes(o)));
      byKey.set(key, {
        key,
        ...point,
        name: e.venue,
        initials: initials(e.venue),
        logoUrl: organizerIsVenue ? e.organizer.logoUrl : undefined,
        venue: e.venue,
        venueSlug: e.venueSlug,
        city: e.city,
        address: [e.street?.split("\n")[0], [e.postalCode, e.city].filter(Boolean).join(" ")].filter(Boolean).join(", "),
        events: [e],
        tonight: false,
      });
    }
    const clubs = [...byKey.values()];
    const seen = new Map<string, number>();
    for (const c of clubs) {
      c.count = c.events.length;
      if (now) {
        const w = when(c.events[0].startsAt, now);
        c.chip = w.label;
        c.tonight = w.tonight;
      }
      // Clubs with only a city (no exact spot yet) share its centre: fan them out a little.
      if (!c.approximate) continue;
      const spot = `${c.lat.toFixed(3)},${c.lng.toFixed(3)}`;
      const n = seen.get(spot) ?? 0;
      seen.set(spot, n + 1);
      if (n > 0) {
        c.lat += Math.sin(n * 2.4) * 0.003 * Math.sqrt(n);
        c.lng += Math.cos(n * 2.4) * 0.005 * Math.sqrt(n);
      }
    }
    if (me) {
      for (const c of clubs) c.distance = distanceKm(me, c);
      return clubs.sort((a, b) => a.distance! - b.distance!);
    }
    // Tonight first, then by next event.
    return clubs.sort((a, b) => Number(b.tonight) - Number(a.tonight) || Date.parse(a.events[0].startsAt) - Date.parse(b.events[0].startsAt));
  }, [matching, now, me]);

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of allClubs) m[slugify(c.city)] = (m[slugify(c.city)] ?? 0) + 1;
    return m;
  }, [allClubs]);
  // Antwerpen, Gent, Brussel + every other city with events, so a new city gets its own pill.
  const cities = useMemo(() => cityOptions(events, { belgium: region === "belgie" }), [events, region]);
  const city = cities.find((c) => c.slug === citySlug);
  const clubs = useMemo(() => (city ? allClubs.filter((c) => slugify(c.city) === citySlug) : allClubs), [allClubs, city, citySlug]);
  const totalEvents = clubs.reduce((n, c) => n + c.events.length, 0);

  // Keep the selected card in view when a pin is clicked.
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!selected) return;
    listRef.current?.querySelector(`[data-club="${selected}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selected]);

  const genreLabel = genreFilter?.label;
  const timeLabel = TIMES.find((t) => t.value === time)?.label ?? "Aankomend";

  return (
    <div className="flex flex-col lg:-mb-12 lg:h-dvh lg:flex-row">
      {/* ---------- list ---------- */}
      <section className="order-2 flex min-h-0 flex-col px-4 pb-8 pt-3 sm:px-6 lg:order-1 lg:w-[440px] lg:shrink-0 lg:overflow-y-auto lg:px-8 lg:py-10 xl:w-[480px]">
        <h1 className="sr-only text-6xl font-bold tracking-tight lg:not-sr-only">Kaart</h1>

        <form role="search" className="relative lg:mt-7" onSubmit={(e) => e.preventDefault()}>
          <label htmlFor="map-q" className="sr-only">
            Zoek een club, event of DJ
          </label>
          <SearchIcon className="pointer-events-none absolute left-5 top-1/2 size-5 -translate-y-1/2 text-silver" />
          <input
            id="map-q"
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSelected(null);
            }}
            placeholder="Zoek een club, event of DJ…"
            autoComplete="off"
            enterKeyHint="search"
            className="h-14 w-full rounded-full border border-line-strong bg-surface pl-14 pr-5 text-white placeholder:text-silver/80 hover:border-silver focus:border-lime focus:outline-none"
          />
        </form>

        {regions.length > 1 && (
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Land">
            {regions.map((r) => (
              <button
                key={r.key}
                type="button"
                aria-pressed={region === r.key}
                onClick={() => {
                  setSelected(null);
                  setMe(null);
                  update({ land: r.key === "belgie" ? null : r.key, stad: null });
                }}
                className={cn(
                  "inline-flex h-10 items-center rounded-full border px-4 text-xs font-semibold uppercase tracking-wide transition-colors",
                  region === r.key ? "border-lime text-lime" : "border-line-strong text-white hover:border-silver",
                )}
              >
                {r.name}
              </button>
            ))}
          </div>
        )}
        <div className={cn("flex flex-wrap gap-2", regions.length > 1 ? "mt-2" : "mt-4")} role="group" aria-label="Stad">
          <CityPill
            active={!city}
            label="Alles"
            count={allClubs.length}
            onClick={() => {
              setSelected(null);
              update({ stad: null });
            }}
          />
          {cities.map((c) => {
            const slug = c.slug;
            return (
              <CityPill
                key={slug}
                active={citySlug === slug}
                label={c.name}
                count={counts[slug] ?? 0}
                onClick={() => {
                  setSelected(null);
                  update({ stad: slug });
                }}
              />
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <PillSelect label="Wanneer" display={timeLabel} icon={ClockIcon} value={time} active={time !== "alles"} onChange={(v) => update({ tijd: v === "alles" ? null : v })} className="h-10 text-xs">
            {TIMES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </PillSelect>
          <PillSelect label="Genre" display={genreLabel ?? "Genre"} icon={TagIcon} value={genreLabel ? genre : ""} active={Boolean(genreLabel)} onChange={(v) => update({ genre: v || null })} className="h-10 text-xs">
            <GenreOptions genres={genres} />
          </PillSelect>
          <button
            type="button"
            onClick={findMe}
            aria-pressed={Boolean(me)}
            className={cn(
              "inline-flex h-10 items-center gap-2 rounded-full border px-4 text-xs font-semibold uppercase tracking-wide transition-colors",
              me ? "border-lime/50 bg-lime/10 text-lime" : "border-line-strong text-white hover:border-silver",
            )}
          >
            <NavigationIcon className="size-4" />
            {locating === "busy" ? "Zoeken…" : "Dichtbij mij"}
          </button>
        </div>
        {locating === "error" && (
          <p className="mt-2 text-xs text-danger">We konden je locatie niet vinden. Sta locatie toe in je browser en probeer opnieuw.</p>
        )}

        <p className="mb-4 mt-5 text-sm text-silver" aria-live="polite">
          {clubs.length} {clubs.length === 1 ? "club" : "clubs"} · {totalEvents} {totalEvents === 1 ? "event" : "events"}
        </p>

        {clubs.length === 0 ? (
          <div className="rounded-lg border border-line bg-surface px-6 py-12 text-center">
            <p className="font-semibold">{events.length === 0 ? "Nog geen raves gepland" : "Niets gevonden"}</p>
            <p className="mt-1 text-sm text-silver">{events.length === 0 ? "Kom snel terug!" : "Probeer een andere stad, periode of zoekterm."}</p>
          </div>
        ) : (
          <ul ref={listRef} className="flex flex-col gap-3">
            {clubs.map((c) => (
              <ClubCard key={c.key} club={c} open={selected === c.key} onToggle={() => setSelected(selected === c.key ? null : c.key)} />
            ))}
          </ul>
        )}
      </section>

      {/* ---------- map ---------- */}
      <div className="order-1 p-3 sm:p-4 lg:order-2 lg:min-w-0 lg:flex-1 lg:py-6 lg:pl-0 lg:pr-6">
        <div className="relative isolate h-[50dvh] min-h-[320px] overflow-hidden rounded-lg border border-line bg-midnight lg:h-full">
          <ClubMap pins={clubs} selected={selected} onSelect={setSelected} me={me} region={region} />
        </div>
      </div>
    </div>
  );
}

function CityPill({ active, label, count, onClick }: { active: boolean; label: string; count: number; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-full border px-4 text-xs font-semibold uppercase tracking-wide transition-colors",
        active ? "border-lime bg-lime text-midnight" : "border-line-strong text-white hover:border-silver",
      )}
    >
      {label}
      <span className={active ? "text-midnight/60" : "text-silver"}>{count}</span>
    </button>
  );
}

function ClubCard({ club, open, onToggle }: { club: Club; open: boolean; onToggle: () => void }) {
  return (
    <li data-club={club.key} className={cn("overflow-hidden rounded-lg border bg-surface transition-colors", open ? "border-lime" : "border-line hover:border-line-strong")}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-start gap-4 p-4 text-left">
        <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-lime bg-midnight text-lg font-bold text-lime">
          {club.logoUrl ? <Image src={club.logoUrl} alt="" fill sizes="56px" className={isRoundLogo(club.logoUrl) ? "object-cover" : "object-contain p-2"} /> : club.initials}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xl font-bold tracking-tight">{club.venue}</span>
          <span className="mt-0.5 flex items-center gap-1 text-sm text-silver">
            <MapPinIcon className="size-3.5 shrink-0" />
            <span className="truncate">{club.address || club.city}</span>
          </span>
          <span className="mt-2.5 flex flex-wrap gap-1.5">
            {club.chip && (
              <span
                className={cn(
                  "inline-flex h-7 items-center rounded-full px-3 text-xs font-semibold uppercase tracking-wide",
                  club.tonight ? "bg-lime text-midnight" : "border border-line-strong text-white",
                )}
              >
                {club.chip}
              </span>
            )}
            <span className="inline-flex h-7 items-center rounded-full border border-line-strong px-3 text-xs font-semibold uppercase tracking-wide text-silver">
              {club.events.length} {club.events.length === 1 ? "event" : "events"}
            </span>
            {club.distance !== undefined && (
              <span className="inline-flex h-7 items-center rounded-full border border-line-strong px-3 text-xs font-semibold tracking-wide text-silver">
                {club.distance < 1 ? `${Math.round(club.distance * 1000)} m` : `${club.distance.toLocaleString("nl-BE", { maximumFractionDigits: 1 })} km`}
              </span>
            )}
          </span>
        </span>
        <ChevronRightIcon className={cn("mt-1 size-5 shrink-0 text-silver transition-transform", open && "rotate-90 text-lime")} />
      </button>
      {open && (
        <ul className="divide-y divide-line border-t border-line">
          {club.events.map((e) => (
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
          {club.approximate && <li className="px-4 py-2 text-xs text-silver">Plek op de kaart bij benadering (centrum {club.city}).</li>}
        </ul>
      )}
      {open && <ClubActions club={club} />}
    </li>
  );
}

function ClubActions({ club }: { club: Club }) {
  const route = routeLinks({ name: club.venue, address: club.address || club.city, lat: club.lat, lng: club.lng, exact: club.exact });
  const btn = "inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3.5 text-xs font-semibold transition-colors hover:border-silver";
  return (
    <div className="flex flex-wrap gap-2 border-t border-line p-4">
      {club.venueSlug && (
        <Link href={`/clubs/${club.venueSlug}`} className={cn(btn, "border-lime bg-lime text-midnight hover:border-lime-hover hover:bg-lime-hover")}>
          Clubpagina <ArrowRightIcon className="size-3.5" />
        </Link>
      )}
      <a href={route.google} target="_blank" rel="noopener noreferrer" className={btn}>
        <NavigationIcon className="size-3.5" /> Google Maps
      </a>
      <a href={route.apple} target="_blank" rel="noopener noreferrer" className={btn}>
        <NavigationIcon className="size-3.5" /> Apple Kaarten
      </a>
    </div>
  );
}
