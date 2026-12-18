import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Container } from "@/components/ui/container";
import { Tag } from "@/components/ui/tag";
import {
  CalendarIcon,
  ChevronRightIcon,
  ClockIcon,
  ExternalLinkIcon,
  FacebookIcon,
  GlobeIcon,
  InfoIcon,
  InstagramIcon,
  MapPinIcon,
  NavigationIcon,
  PhoneIcon,
  TicketIcon,
} from "@/components/ui/icons";
import { EventCover } from "@/components/events/event-cover";
import { FavoriteButton } from "@/components/events/favorite-button";
import { ShareButton } from "@/components/events/share-button";
import { ArtistAvatar } from "@/components/artists/artist-avatar";
import { FollowButton } from "@/components/artists/follow-button";
import { DemoNotice } from "@/components/sections/demo-notice";
import { ViewTracker } from "@/components/events/view-tracker";
import { getEvent, getEvents } from "@/lib/events/queries";
import type { EventSummary } from "@/lib/events/types";
import { formatBadge, formatDay, formatLongDay, formatPrice, formatTimeRange } from "@/lib/format";
import { slugify } from "@/lib/taxonomy";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { eventPoint, routeLinks } from "@/lib/geo";

export async function generateStaticParams() {
  const events = await getEvents();
  // At least one param is required for build-time validation with Cache Components.
  return events.length ? events.map((e) => ({ slug: e.slug })) : [{ slug: "demo" }];
}

export async function generateMetadata({ params }: PageProps<"/events/[slug]">): Promise<Metadata> {
  const event = await getEvent((await params).slug);
  if (!event) return {};
  const title = event.isDemo ? `${event.name} (demo)` : event.name;
  const description = `${formatDay(event.startsAt)} in ${event.venue}, ${event.city}. ${event.genres.join(", ")}.`;
  return {
    title,
    description,
    alternates: { canonical: `/events/${event.slug}` },
    openGraph: { title, description, type: "website", images: event.coverUrl ? [event.coverUrl] : undefined },
    // Demo pages must never be indexed as real events.
    robots: event.isDemo ? { index: false, follow: false } : undefined,
  };
}

function fullAddress(e: EventSummary) {
  return [e.venue, e.street, [e.postalCode, e.city].filter(Boolean).join(" "), "België"].filter(Boolean).join(", ");
}

/** schema.org Event, see https://developers.google.com/search/docs/appearance/structured-data/event */
function eventJsonLd(e: EventSummary) {
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.name,
    startDate: e.startsAt,
    endDate: e.endsAt,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    description: e.description,
    image: e.coverUrl ? [e.coverUrl] : undefined,
    location: {
      "@type": "Place",
      name: e.venue,
      address: {
        "@type": "PostalAddress",
        streetAddress: e.street,
        postalCode: e.postalCode,
        addressLocality: e.city,
        addressRegion: e.country === "BE" ? e.province : undefined,
        addressCountry: e.country === "ZZ" ? e.province : e.country,
      },
    },
    performer: e.artists.map((a) => ({ "@type": "PerformingGroup", name: a.name })),
    organizer: { "@type": "Organization", name: e.organizer.name, url: e.organizer.websiteUrl },
    offers:
      e.priceFrom !== undefined || e.ticketUrl
        ? {
            "@type": "Offer",
            price: e.priceFrom,
            priceCurrency: "EUR",
            url: e.ticketUrl,
            availability: "https://schema.org/InStock",
          }
        : undefined,
    typicalAgeRange: e.minAge ? `${e.minAge}-` : undefined,
  };
}

/** The DJ's who play B2B with the DJ at index i (B2B partners sit next to each other in the line-up). */
function b2bPartners(artists: EventSummary["artists"], i: number) {
  let start = i;
  while (start > 0 && artists[start].b2bWithPrevious) start--;
  let end = i;
  while (end + 1 < artists.length && artists[end + 1].b2bWithPrevious) end++;
  return artists.slice(start, end + 1).filter((_, j) => start + j !== i).map((a) => a.name);
}

export default async function EventPage({ params }: PageProps<"/events/[slug]">) {
  const event = await getEvent((await params).slug);
  if (!event) notFound();

  const address = fullAddress(event);
  const point = eventPoint(event);
  const route = routeLinks({ name: event.venue, address, lat: point?.lat, lng: point?.lng, exact: point?.exact });
  const hasTimetable = event.artists.some((a) => a.setStart);
  const badge = formatBadge(event.startsAt);
  const path = `/events/${event.slug}`;

  const links = [
    event.websiteUrl && { href: event.websiteUrl, label: "Website", Icon: GlobeIcon },
    event.instagram && { href: event.instagram, label: "Instagram", Icon: InstagramIcon },
    event.facebook && { href: event.facebook, label: "Facebook", Icon: FacebookIcon },
  ].filter(Boolean) as { href: string; label: string; Icon: typeof GlobeIcon }[];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(eventJsonLd(event)).replace(/</g, "\\u003c") }}
      />
      <Container className="pb-28 pt-6 sm:pt-10 lg:pb-12">
        <nav aria-label="Kruimelpad" className="mb-5 text-sm text-silver">
          <ol className="flex flex-wrap items-center gap-1">
            <li>
              <Link href="/" className="hover:text-white">
                Feed
              </Link>
            </li>
            <ChevronRightIcon className="size-4" aria-hidden="true" />
            <li>
              {event.city ? (
                <Link href={`/?stad=${slugify(event.city)}`} className="hover:text-white">
                  {event.city}
                </Link>
              ) : (
                event.city
              )}
            </li>
            <ChevronRightIcon className="size-4" aria-hidden="true" />
            <li aria-current="page" className="truncate text-white">
              {event.name}
            </li>
          </ol>
        </nav>

        <div className="relative overflow-hidden rounded-lg border border-line">
          <EventCover
            name={event.name}
            seed={event.slug}
            src={event.coverUrl}
            className="aspect-[16/10] sm:aspect-[21/9]"
            sizes="(min-width: 1280px) 1216px, 100vw"
          />
          {event.isDemo && (
            <Tag tone="demo" className="absolute left-3 top-3">
              DEMO
            </Tag>
          )}
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12">
          {/* Title block */}
          <header className="flex min-w-0 flex-col gap-4">
            <ul className="flex flex-wrap gap-1.5" aria-label="Labels">
              <li>
                <Tag tone="accent" className="uppercase">
                  {event.type}
                </Tag>
              </li>
              {event.genres.map((g) => (
                <li key={g}>
                  <Link href={`/?genre=${slugify(g)}`}>
                    <Tag className="uppercase hover:border-silver hover:text-white">{g}</Tag>
                  </Link>
                </li>
              ))}
            </ul>
            <h1 className="break-words text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">{event.name}</h1>
            <div className="flex flex-col gap-2 text-[17px]">
              <p className="flex items-center gap-2.5 font-medium text-lime">
                <CalendarIcon className="size-5 shrink-0" />
                <time dateTime={event.startsAt} className="first-letter:uppercase">
                  {formatLongDay(event.startsAt)}
                </time>
              </p>
              <p className="flex items-center gap-2.5 text-silver">
                <ClockIcon className="size-5 shrink-0" />
                {formatTimeRange(event.startsAt, event.endsAt)}
              </p>
              <p className="flex items-center gap-2.5">
                <MapPinIcon className="size-5 shrink-0 text-silver" />
                <a href="#locatie" className="hover:text-lime">
                  {event.venue}, {event.city}
                </a>
              </p>
            </div>
          </header>

          {/* Ticket panel: right column on desktop, right under the title on phones */}
          <aside className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <div className="flex flex-col gap-5 rounded-lg border border-line bg-surface p-5 lg:sticky lg:top-8">
              <div className="hidden items-center gap-4 lg:flex">
                <div className="grid w-14 shrink-0 place-items-center rounded-md border border-line-strong py-1.5 text-center leading-tight">
                  <span className="text-xs font-semibold uppercase tracking-wide text-lime">{badge.month}</span>
                  <span className="text-2xl font-bold">{badge.day}</span>
                </div>
                <div className="min-w-0">
                  <p className="font-semibold first-letter:uppercase">{formatLongDay(event.startsAt)}</p>
                  <p className="text-sm text-silver">{formatTimeRange(event.startsAt, event.endsAt)}</p>
                </div>
              </div>

              <div className="lg:border-t lg:border-line lg:pt-5">
                <p className="text-sm text-silver">Tickets</p>
                <p className="mt-0.5 text-2xl font-bold">
                  {event.priceFrom !== undefined ? `vanaf ${formatPrice(event.priceFrom)}` : "Prijs nog niet bekend"}
                </p>
                <TicketButton event={event} className="mt-4 w-full" />
                {!event.ticketUrl && (
                  <p className="mt-2.5 flex items-start gap-2 text-sm text-silver">
                    <InfoIcon className="mt-0.5 size-4 shrink-0" />
                    {event.isDemo
                      ? "Dit is een demo-event, er zijn geen echte tickets."
                      : "De organisator heeft nog geen ticketlink gedeeld."}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <FavoriteButton eventSlug={event.slug} eventName={event.name} className="h-11 flex-1 justify-center" />
                <ShareButton path={path} title={event.name} className="size-11" />
              </div>

              {(event.minAge || links.length > 0) && (
                <ul className="flex flex-col gap-2 border-t border-line pt-5 text-sm">
                  {event.minAge && (
                    <li className="flex items-center gap-2 text-silver">
                      <InfoIcon className="size-4" /> Minimumleeftijd {event.minAge} jaar
                    </li>
                  )}
                  {links.map(({ href, label, Icon }) => (
                    <li key={label}>
                      <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-lime">
                        <Icon className="size-4" /> {label}
                        <ExternalLinkIcon className="size-3.5 text-silver" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>

          {/* Details */}
          <div className="flex min-w-0 flex-col gap-10">
            {event.isDemo && (
              <DemoNotice text="Dit is een fictief demo-event om het ontwerp te tonen. Naam, locatie, adres, organisator en DJ's bestaan niet." />
            )}

            {event.description && (
              <Section title="Over dit event">
                <p className="max-w-2xl whitespace-pre-line text-[17px] leading-relaxed text-silver">{event.description}</p>
              </Section>
            )}

            {event.artists.length > 0 && (
              <Section title="Line-up">
                <Link
                  href={`/events/${event.slug}/wallpaper`}
                  className={buttonClasses({ size: "lg", className: "mb-4 w-full uppercase tracking-wide sm:w-auto" })}
                >
                  <PhoneIcon /> Create my Rave Wallpaper
                </Link>
                <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
                  {event.artists.map((artist, i) => {
                    const slug = artist.slug;
                    const partners = b2bPartners(event.artists, i);
                    const setNote = [
                      partners.length > 0 && `B2B met ${partners.join(" & ")}`,
                      artist.setType === "anl" && "All night long",
                      artist.setType === "adl" && "All day long",
                    ].filter(Boolean);
                    return (
                      <li key={slug} className="relative flex items-center gap-4 px-4 py-3 transition-colors hover:bg-surface-raised">
                        {hasTimetable && (
                          <div className="w-14 shrink-0 text-center tabular-nums leading-tight">
                            {artist.setStart ? (
                              <>
                                <p className="font-semibold text-lime">{artist.setStart}</p>
                                {artist.setEnd && <p className="text-xs text-silver">tot {artist.setEnd}</p>}
                              </>
                            ) : (
                              <p className="text-silver">–</p>
                            )}
                          </div>
                        )}
                        <ArtistAvatar name={artist.name} photoUrl={artist.photoUrl} className="size-12 text-sm" />
                        <div className="min-w-0 flex-1">
                          <Link href={`/djs/${slug}`} className="font-semibold after:absolute after:inset-0 hover:text-lime">
                            {artist.name}
                          </Link>
                          {setNote.length > 0 && <p className="text-sm font-medium text-lime">{setNote.join(" · ")}</p>}
                          {artist.genres.length > 0 && <p className="truncate text-sm text-silver">{artist.genres.join(" · ")}</p>}
                        </div>
                        <FollowButton slug={slug} name={artist.name} className="relative z-10" />
                      </li>
                    );
                  })}
                </ul>
              </Section>
            )}

            <Section title="Locatie" id="locatie">
              <div className="rounded-lg border border-line bg-surface p-5">
                {event.venueSlug ? (
                  <Link href={`/clubs/${event.venueSlug}`} className="text-lg font-semibold hover:text-lime">
                    {event.venue}
                  </Link>
                ) : (
                  <p className="text-lg font-semibold">{event.venue}</p>
                )}
                <address className="mt-1 not-italic text-silver">
                  {event.street && (
                    <>
                      {event.street.split("\n")[0]}
                      <br />
                    </>
                  )}
                  {[event.postalCode, event.city].filter(Boolean).join(" ")} · {event.province}
                </address>
                <div className="mt-5 flex flex-wrap gap-2">
                  <a href={route.google} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "outline" })}>
                    <NavigationIcon /> Route met Google Maps
                  </a>
                  <a href={route.apple} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "outline" })}>
                    <NavigationIcon /> Apple Kaarten
                  </a>
                  {event.venueSlug && (
                    <Link href={`/clubs/${event.venueSlug}`} className={buttonClasses({ variant: "outline" })}>
                      <MapPinIcon /> Clubpagina
                    </Link>
                  )}
                </div>
              </div>
            </Section>

            <Section title="Organisator">
              <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-lg font-semibold">{event.organizer.name}</p>
                  {(event.organizer.websiteUrl || event.organizer.instagram) && (
                    <p className="mt-1 flex gap-4 text-sm">
                      {event.organizer.websiteUrl && (
                        <a href={event.organizer.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-silver hover:text-lime">
                          Website
                        </a>
                      )}
                      {event.organizer.instagram && (
                        <a href={event.organizer.instagram} target="_blank" rel="noopener noreferrer" className="text-silver hover:text-lime">
                          Instagram
                        </a>
                      )}
                    </p>
                  )}
                </div>
                <Link href={`/organisatoren/${event.organizer.slug}`} className={buttonClasses({ variant: "secondary" })}>
                  Bekijk organisator
                </Link>
              </div>
            </Section>
          </div>
        </div>

        {!event.isDemo && <ViewTracker slug={event.slug} />}
      </Container>

      {/* Phones: price + ticket button always in reach, just above the tab bar. */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-midnight/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{event.name}</p>
            <p className="text-sm text-silver">
              {formatDay(event.startsAt)} · {event.priceFrom !== undefined ? `vanaf ${formatPrice(event.priceFrom)}` : "prijs onbekend"}
            </p>
          </div>
          {event.ticketUrl ? <TicketButton event={event} short /> : <FavoriteButton eventSlug={event.slug} eventName={event.name} className="h-11" />}
        </div>
      </div>
    </>
  );
}

function TicketButton({ event, className, short }: { event: EventSummary; className?: string; short?: boolean }) {
  const label = short ? "Tickets" : "Tickets kopen";
  if (event.ticketUrl) {
    return (
      <a
        href={event.ticketUrl}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className={buttonClasses({ size: short ? "md" : "lg", className })}
      >
        <TicketIcon /> {label}
        {!short && <ExternalLinkIcon className="opacity-70" />}
      </a>
    );
  }
  return (
    <button type="button" disabled className={buttonClasses({ variant: "outline", size: short ? "md" : "lg", className: cn(className) })}>
      <TicketIcon /> {event.isDemo ? "Geen tickets (demo)" : "Nog geen tickets"}
    </button>
  );
}

function Section({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20" aria-labelledby={id ? `${id}-title` : undefined}>
      <h2 id={id ? `${id}-title` : undefined} className="mb-4 text-2xl font-bold tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}
