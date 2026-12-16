import Link from "next/link";
import type { EventSummary } from "@/lib/events/types";
import { formatEventDate, formatPrice } from "@/lib/format";
import { Tag } from "@/components/ui/tag";
import { CalendarIcon, MapPinIcon } from "@/components/ui/icons";
import { EventCover } from "./event-cover";
import { FavoriteButton } from "./favorite-button";

export function EventCard({ event }: { event: EventSummary }) {
  const href = `/events/${event.slug}`;
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-lg border border-line bg-surface transition-colors duration-200 hover:border-line-strong">
      <div className="relative">
        <EventCover
          name={event.name}
          seed={event.id}
          src={event.coverUrl}
          className="transition-transform duration-300 ease-out-soft"
        />
        <div className="absolute left-3 top-3 flex gap-2">
          {event.isDemo && <Tag tone="demo">Demo</Tag>}
        </div>
        <FavoriteButton eventId={event.id} eventName={event.name} className="absolute right-2 top-2 z-10" />
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <p className="flex items-center gap-1.5 text-sm font-medium text-lime">
          <CalendarIcon className="size-4" />
          <time dateTime={event.startsAt}>{formatEventDate(event.startsAt)}</time>
        </p>

        <h3 className="text-lg font-semibold leading-snug tracking-tight">
          {/* Stretched link: whole card is clickable, favorite button stays separate. */}
          <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none group-has-[a:focus-visible]:underline">
            {event.name}
          </Link>
        </h3>

        <p className="flex items-center gap-1.5 text-sm text-silver">
          <MapPinIcon className="size-4 shrink-0" />
          <span className="truncate">
            {event.venue}, {event.city}
          </span>
        </p>

        <ul className="flex flex-wrap gap-1.5" aria-label="Genres">
          {event.genres.map((g) => (
            <li key={g}>
              <Tag>{g}</Tag>
            </li>
          ))}
        </ul>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3 text-sm">
          <span className="truncate text-silver">
            by <span className="text-white">{event.organizer.name}</span>
          </span>
          {event.priceFrom !== undefined && (
            <span className="shrink-0 font-medium">from {formatPrice(event.priceFrom)}</span>
          )}
        </div>
      </div>
    </article>
  );
}
