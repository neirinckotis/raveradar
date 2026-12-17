import type { EventSummary } from "./types";
import { slugify } from "@/lib/taxonomy";

export const TIME_FILTERS = [
  { value: "alles", label: "Aankomend" },
  { value: "vandaag", label: "Vandaag" },
  { value: "morgen", label: "Morgen" },
  { value: "weekend", label: "Dit weekend" },
  { value: "volgend-weekend", label: "Volgend weekend" },
  { value: "maand", label: "Deze maand" },
  { value: "eigen", label: "Eigen datum" },
] as const;
export type TimeFilter = (typeof TIME_FILTERS)[number]["value"];

export const SORT_OPTIONS = [
  { value: "datum", label: "Datum" },
  { value: "populair", label: "Populair" },
] as const;
export type SortOption = (typeof SORT_OPTIONS)[number]["value"];

export type EventFilters = {
  q?: string;
  city?: string; // city slug
  province?: string; // province slug
  genre?: string; // genre slug
  genreSlugs?: Set<string>; // any of these genres (a whole group)
  type?: string; // event type slug
  organizer?: string; // organizer slug
  time?: TimeFilter;
  /** Custom range (time = "eigen"), yyyy-mm-dd, both inclusive. */
  from?: string;
  to?: string;
  onlySlugs?: Set<string>; // e.g. saved events
  artistSlugs?: Set<string>; // e.g. followed DJs
  sort?: SortOption;
};

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
/** "2027-01-16" as local midnight (Date parses date-only strings as UTC). */
function parseDay(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "2027-01-16" for a date input, in local time. */
export function toDayValue(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** [from, to) window for a time filter, in the visitor's local time. */
export function timeWindow(filter: TimeFilter, now: Date, range?: { from?: string; to?: string }): [Date, Date] | null {
  const today = startOfDay(now);
  switch (filter) {
    case "vandaag":
      return [today, addDays(today, 1)];
    case "morgen":
      return [addDays(today, 1), addDays(today, 2)];
    case "weekend":
    case "volgend-weekend": {
      // Weekend = Friday 00:00 until Monday 00:00. On a weekend day "dit weekend" is the current one.
      const day = today.getDay(); // 0 sun … 6 sat
      const toFriday = day === 0 ? -2 : day === 6 ? -1 : 5 - day;
      let friday = addDays(today, toFriday);
      if (filter === "volgend-weekend") friday = addDays(friday, 7);
      return [friday, addDays(friday, 3)];
    }
    case "maand":
      return [today, new Date(today.getFullYear(), today.getMonth() + 1, 1)];
    case "eigen": {
      const from = parseDay(range?.from);
      const to = parseDay(range?.to);
      if (!from && !to) return null;
      return [from ?? today, to ? addDays(to, 1) : new Date(8640000000000000)];
    }
    default:
      return null;
  }
}

/** An event is over once its end time (or start + 12h when unknown) has passed. */
export function isPast(e: EventSummary, now: Date) {
  const end = e.endsAt ? new Date(e.endsAt) : new Date(new Date(e.startsAt).getTime() + 12 * 3600_000);
  return end < now;
}

export function filterEvents(events: EventSummary[], f: EventFilters, now = new Date()) {
  const needle = f.q?.trim().toLowerCase();
  const window = f.time ? timeWindow(f.time, now, f) : null;
  const results = events.filter((e) => {
    if (isPast(e, now)) return false;
    if (f.onlySlugs && !f.onlySlugs.has(e.slug)) return false;
    if (f.artistSlugs && !e.artists.some((a) => f.artistSlugs!.has(a.slug))) return false;
    if (f.city && slugify(e.city) !== f.city) return false;
    if (f.province && slugify(e.province) !== f.province) return false;
    if (f.genre && !e.genres.some((g) => slugify(g) === f.genre)) return false;
    if (f.genreSlugs && !e.genres.some((g) => f.genreSlugs!.has(slugify(g)))) return false;
    if (f.type && slugify(e.type) !== f.type) return false;
    if (f.organizer && e.organizer.slug !== f.organizer) return false;
    if (window) {
      // An event belongs to the day it starts; for "vandaag" a party that is still going also counts.
      const start = new Date(e.startsAt);
      const startsInWindow = start >= window[0] && start < window[1];
      if (!startsInWindow && !(f.time === "vandaag" && start < window[0])) return false;
    }
    if (needle) {
      const haystack = [
        e.name,
        e.venue,
        e.city,
        e.province,
        e.type,
        e.organizer.name,
        ...e.artists.map((a) => a.name),
        ...e.genres,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
  return sortEvents(results, f.sort);
}

export function sortEvents(events: EventSummary[], sort: SortOption = "datum") {
  const byDate = (a: EventSummary, b: EventSummary) => Date.parse(a.startsAt) - Date.parse(b.startsAt) || a.name.localeCompare(b.name);
  return [...events].sort(sort === "populair" ? (a, b) => b.popularity - a.popularity || byDate(a, b) : byDate);
}
