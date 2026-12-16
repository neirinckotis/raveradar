"use client";

import { HeartIcon } from "@/components/ui/icons";
import { toggleFavorite, useIsFavorite } from "@/lib/favorites";
import { cn } from "@/lib/cn";

/** "Bewaar" pill: saves the event on this device (accounts follow in phase 3). */
export function FavoriteButton({ eventId, eventName, className }: { eventId: string; eventName: string; className?: string }) {
  const active = useIsFavorite(eventId);
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? `${eventName} niet meer bewaren` : `${eventName} bewaren`}
      onClick={() => toggleFavorite(eventId)}
      className={cn(
        "relative z-10 inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors",
        active ? "border-lime/50 bg-lime/10 text-lime" : "border-line-strong text-white hover:border-silver",
        className,
      )}
    >
      <HeartIcon className={cn("size-[18px]", active && "fill-current")} />
      {active ? "Bewaard" : "Bewaar"}
    </button>
  );
}
