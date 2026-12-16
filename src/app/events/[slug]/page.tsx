import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { Tag } from "@/components/ui/tag";
import { CalendarIcon, MapPinIcon } from "@/components/ui/icons";
import { EventCover } from "@/components/events/event-cover";
import { FavoriteButton } from "@/components/events/favorite-button";
import { DEMO_EVENTS } from "@/lib/events/demo-events";
import { formatEventDate, formatPrice } from "@/lib/format";

function getEvent(slug: string) {
  return DEMO_EVENTS.find((e) => e.slug === slug);
}

export function generateStaticParams() {
  return DEMO_EVENTS.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: PageProps<"/events/[slug]">): Promise<Metadata> {
  const event = getEvent((await params).slug);
  if (!event) return {};
  return {
    title: event.isDemo ? `${event.name} (demo)` : event.name,
    // Demo pages must never be indexed as real events.
    robots: event.isDemo ? { index: false } : undefined,
  };
}

/** Basic detail page. The full version (line-up, tickets, map) is built in phase 2. */
export default async function EventPage({ params }: PageProps<"/events/[slug]">) {
  const event = getEvent((await params).slug);
  if (!event) notFound();

  return (
    <Container className="py-8 sm:py-12">
      <div className="overflow-hidden rounded-lg border border-line">
        <EventCover name={event.name} seed={event.id} src={event.coverUrl} className="aspect-[21/9]" sizes="100vw" />
      </div>
      <div className="mt-8 flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-col gap-4">
          {event.isDemo && (
            <Tag tone="demo" className="self-start">
              Demo event
            </Tag>
          )}
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{event.name}</h1>
          <p className="flex items-center gap-2 text-lg font-medium text-lime">
            <CalendarIcon className="size-5" />
            <time dateTime={event.startsAt}>{formatEventDate(event.startsAt)}</time>
          </p>
          <p className="flex items-center gap-2 text-silver">
            <MapPinIcon className="size-5" /> {event.venue}, {event.city} ({event.province})
          </p>
          <ul className="flex flex-wrap gap-2" aria-label="Genres">
            {event.genres.map((g) => (
              <li key={g}>
                <Tag>{g}</Tag>
              </li>
            ))}
          </ul>
          <p className="text-silver">
            Line-up: <span className="text-white">{event.artists.join(", ")}</span>
          </p>
          <p className="text-silver">
            Organizer: <span className="text-white">{event.organizer.name}</span>
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-line bg-surface p-4">
          {event.priceFrom !== undefined && (
            <span className="text-lg font-semibold">from {formatPrice(event.priceFrom)}</span>
          )}
          <FavoriteButton eventId={event.id} eventName={event.name} className="bg-surface-raised" />
        </div>
      </div>
    </Container>
  );
}
