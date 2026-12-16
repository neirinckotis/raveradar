import Link from "next/link";
import type { EventSummary } from "@/lib/events/types";
import { formatDay, formatPrice, formatTimeRange } from "@/lib/format";
import { Tag } from "@/components/ui/tag";
import { ClockIcon, HeadphonesIcon, MapPinIcon, UsersIcon } from "@/components/ui/icons";
import { EventCover } from "./event-cover";
import { FavoriteButton } from "./favorite-button";
import { ShareButton } from "./share-button";
import { getArtist } from "@/lib/artists/demo-artists";

export function EventCard({ event }: { event: EventSummary }) {
  const href = `/events/${event.slug}`;
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-lg border border-line bg-surface transition-colors duration-200 hover:border-line-strong">
      <div className="relative">
        <EventCover name={event.name} seed={event.id} src={event.coverUrl} />
        <span className="absolute right-3 top-3 rounded-md bg-midnight/80 px-2.5 py-1.5 text-center text-xs font-semibold uppercase leading-tight tracking-wide backdrop-blur-sm">
          {formatDay(event.startsAt)}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <ul className="flex flex-wrap gap-1.5" aria-label="Labels">
          {event.isDemo && (
            <li>
              <Tag tone="demo">DEMO</Tag>
            </li>
          )}
          {event.genres.map((g) => (
            <li key={g}>
              <Tag className="uppercase">{g}</Tag>
            </li>
          ))}
        </ul>

        <h3 className="text-2xl font-bold leading-tight tracking-tight">
          {/* Stretched link: the whole card opens the event; buttons sit above it. */}
          <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none group-has-[a:focus-visible]:underline">
            {event.name}
          </Link>
        </h3>

        <div className="flex flex-col gap-1.5 text-[15px]">
          <p className="flex items-center gap-2 text-silver">
            <ClockIcon className="size-[18px] shrink-0" />
            <time dateTime={event.startsAt}>{formatTimeRange(event.startsAt, event.endsAt)}</time>
          </p>
          <p className="flex items-center gap-2 font-medium">
            <MapPinIcon className="size-[18px] shrink-0 text-silver" />
            <span className="truncate">
              {event.venue}, {event.city}
            </span>
          </p>
          {event.artists.length > 0 && (
            <p className="flex items-start gap-2 text-silver">
              <HeadphonesIcon className="mt-0.5 size-[18px] shrink-0" />
              <span>
                {event.artists.map((slug, i) => {
                  const artist = getArtist(slug);
                  return (
                    <span key={slug}>
                      {i > 0 && ", "}
                      {artist ? (
                        <Link href={`/djs/${slug}`} className="relative z-10 text-white hover:text-lime">
                          {artist.name}
                        </Link>
                      ) : (
                        slug
                      )}
                    </span>
                  );
                })}
              </span>
            </p>
          )}
          <p className="flex items-center gap-2 text-silver">
            <UsersIcon className="size-[18px] shrink-0" />
            <span className="truncate">{event.organizer.name}</span>
          </p>
        </div>

        <div className="mt-auto flex items-center gap-2 pt-2">
          <FavoriteButton eventId={event.id} eventName={event.name} />
          {event.priceFrom !== undefined && (
            <span className="ml-1 text-sm text-silver">vanaf {formatPrice(event.priceFrom)}</span>
          )}
          <ShareButton path={href} title={event.name} className="ml-auto" />
        </div>
      </div>
    </article>
  );
}
