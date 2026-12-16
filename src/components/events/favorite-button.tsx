"use client";

import { HeartIcon } from "@/components/ui/icons";
import { toggleFavorite, useIsFavorite } from "@/lib/favorites";
import { cn } from "@/lib/cn";

export function FavoriteButton({ eventId, eventName, className }: { eventId: string; eventName: string; className?: string }) {
  const active = useIsFavorite(eventId);
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? `Remove ${eventName} from favorites` : `Save ${eventName} to favorites`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite(eventId);
      }}
      className={cn(
        "grid size-11 place-items-center rounded-md bg-midnight/70 backdrop-blur-sm transition-colors",
        active ? "text-lime" : "text-white hover:text-lime",
        className,
      )}
    >
      <HeartIcon className={cn("size-5", active && "fill-current")} />
    </button>
  );
}
