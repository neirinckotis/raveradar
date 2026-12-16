import type { EventSummary, Organizer } from "./types";
import { DEMO_EVENTS } from "./demo-events";
import { sortEvents } from "./filters";

/**
 * Data access for events. Today this reads the demo array; in phase 3 these
 * functions query Supabase (published events only) with the same return types.
 */
export function getEvents(): EventSummary[] {
  return DEMO_EVENTS;
}

export function getEvent(slug: string) {
  return DEMO_EVENTS.find((e) => e.slug === slug);
}

/** All organizers that have at least one event, alphabetically. */
export function getOrganizers(events: EventSummary[] = DEMO_EVENTS): Organizer[] {
  const map = new Map<string, Organizer>();
  for (const e of events) map.set(e.organizer.slug, e.organizer);
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "nl"));
}

/** Other events by the same organizer, soonest first. */
export function getOrganizerEvents(event: EventSummary, limit = 3) {
  return sortEvents(DEMO_EVENTS.filter((e) => e.id !== event.id && e.organizer.slug === event.organizer.slug)).slice(0, limit);
}

/**
 * Similar events: shared genres weigh most, then same city/province, then shared
 * DJs and the same event type. Events in `exclude` (e.g. the organizer list) are skipped.
 */
export function getSimilarEvents(event: EventSummary, exclude: EventSummary[] = [], limit = 3) {
  const skip = new Set([event.id, ...exclude.map((e) => e.id)]);
  return DEMO_EVENTS.filter((e) => !skip.has(e.id))
    .map((e) => {
      let score = 3 * e.genres.filter((g) => event.genres.includes(g)).length;
      if (e.city === event.city) score += 2;
      else if (e.province === event.province) score += 1;
      score += 2 * e.artists.filter((a) => event.artists.includes(a)).length;
      if (e.type === event.type) score += 1;
      return { e, score };
    })
    .filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score || Date.parse(a.e.startsAt) - Date.parse(b.e.startsAt))
    .slice(0, limit)
    .map((x) => x.e);
}
