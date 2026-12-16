import type { EventSummary } from "./types";
import { slugify } from "@/lib/taxonomy";
import { getArtist } from "@/lib/artists/demo-artists";

export const TIME_FILTERS = [
  { value: "alles", label: "Alles" },
  { value: "vandaag", label: "Vandaag" },
  { value: "morgen", label: "Morgen" },
  { value: "weekend", label: "Dit weekend" },
  { value: "volgend-weekend", label: "Volgend weekend" },
  { value: "maand", label: "Deze maand" },
] as const;
export type TimeFilter = (typeof TIME_FILTERS)[number]["value"];

export type FeedFilters = {
  q?: string;
  city?: string; // city slug
  genre?: string; // genre slug
  time?: TimeFilter;
  onlyIds?: Set<string>; // e.g. saved events
  artistSlugs?: Set<string>; // e.g. followed DJs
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

/** [from, to) window for a time filter, in the visitor's local time. */
export function timeWindow(filter: TimeFilter, now: Date): [Date, Date] | null {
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
    default:
      return null;
  }
}

export function filterEvents(events: EventSummary[], f: FeedFilters, now = new Date()) {
  const needle = f.q?.trim().toLowerCase();
  const window = f.time ? timeWindow(f.time, now) : null;
  return events.filter((e) => {
    if (f.onlyIds && !f.onlyIds.has(e.id)) return false;
    if (f.artistSlugs && !e.artists.some((a) => f.artistSlugs!.has(a))) return false;
    if (f.city && slugify(e.city) !== f.city) return false;
    if (f.genre && !e.genres.some((g) => slugify(g) === f.genre)) return false;
    if (window) {
      const start = new Date(e.startsAt);
      if (start < window[0] || start >= window[1]) return false;
    }
    if (needle) {
      const haystack = [e.name, e.venue, e.city, e.province, e.organizer.name, ...e.artists.map((a) => getArtist(a)?.name ?? a), ...e.genres]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
}
