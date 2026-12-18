"use client";

import Link from "next/link";
import type { EventSummary } from "@/lib/events/types";
import { useFavoriteIds } from "@/lib/favorites";
import { EventCard } from "@/components/events/event-card";

export function SavedEvents({ events }: { events: EventSummary[] }) {
  const ids = useFavoriteIds();
  const saved = events.filter((e) => ids.includes(e.slug));
  if (!saved.length) {
    return (
      <div className="mt-8 rounded-lg border border-line bg-surface px-6 py-16 text-center">
        <p className="text-lg font-semibold">Nog niets bewaard</p>
        <p className="mt-2 text-silver">Tik op &ldquo;Bewaar&rdquo; bij een event om het hier terug te vinden.</p>
        <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-md bg-lime px-5 font-medium text-midnight hover:bg-lime-hover">
          Naar de feed
        </Link>
      </div>
    );
  }
  return (
    <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {saved.map((e) => (
        <EventCard key={e.id} event={e} />
      ))}
    </div>
  );
}
