"use client";

import { useSyncExternalStore } from "react";
import type { EventSummary } from "@/lib/events/types";
import { LayoutOneIcon, LayoutThreeIcon, LayoutTwoIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { EventCard } from "./event-card";

// ---- grid density (1/2/3 columns), remembered on this device ----
const COLS_KEY = "ravesbe:feed-cols";
const listeners = new Set<() => void>();
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
function getCols() {
  const v = Number(window.localStorage.getItem(COLS_KEY));
  return v === 1 || v === 2 || v === 3 ? v : 3;
}
function setCols(v: number) {
  window.localStorage.setItem(COLS_KEY, String(v));
  listeners.forEach((l) => l());
}
export function useColumns() {
  return useSyncExternalStore(subscribe, getCols, () => 3);
}

const GRID: Record<number, string> = {
  1: "mx-auto max-w-xl grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 xl:grid-cols-3",
};

/** 1/2/3-column switch. Hidden on phones, where cards are always one column. */
export function ColumnToggle({ className }: { className?: string }) {
  const cols = useColumns();
  return (
    <div role="group" aria-label="Weergave" className={cn("hidden shrink-0 rounded-full border border-line-strong p-1 sm:flex", className)}>
      {[
        { n: 1, Icon: LayoutOneIcon, label: "1 kolom" },
        { n: 2, Icon: LayoutTwoIcon, label: "2 kolommen" },
        { n: 3, Icon: LayoutThreeIcon, label: "3 kolommen" },
      ].map(({ n, Icon, label }) => (
        <button
          key={n}
          type="button"
          aria-pressed={cols === n}
          aria-label={label}
          onClick={() => setCols(n)}
          className={cn(
            "grid size-9 place-items-center rounded-full transition-colors",
            cols === n ? "bg-lime text-midnight" : "text-silver hover:text-white",
          )}
        >
          <Icon className="size-[18px]" />
        </button>
      ))}
    </div>
  );
}

export function EventGrid({ events }: { events: EventSummary[] }) {
  const cols = useColumns();
  return (
    <div className={cn("grid gap-5", GRID[cols])}>
      {events.map((event) => (
        <EventCard key={event.id} event={event} />
      ))}
    </div>
  );
}
