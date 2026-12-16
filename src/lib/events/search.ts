import type { EventSummary } from "./types";
import { slugify } from "@/lib/taxonomy";

/** Simple text + genre filter. Replaced by a database query in phase 3. */
export function filterEvents(events: EventSummary[], { q, genre }: { q?: string; genre?: string }) {
  const needle = q?.trim().toLowerCase();
  return events.filter((e) => {
    if (genre && !e.genres.some((g) => slugify(g) === genre)) return false;
    if (!needle) return true;
    const haystack = [e.name, e.venue, e.city, e.province, e.organizer.name, ...e.artists, ...e.genres]
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });
}
