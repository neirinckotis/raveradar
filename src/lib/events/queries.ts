import type { EventSummary, Organizer } from "./types";
import { DEMO_EVENTS } from "./demo-events";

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
