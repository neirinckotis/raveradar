import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { ChevronRightIcon, GlobeIcon, InstagramIcon, MapPinIcon, NavigationIcon } from "@/components/ui/icons";
import { EventCard } from "@/components/events/event-card";
import { ShareButton } from "@/components/events/share-button";
import { ClubMiniMap } from "@/components/map/club-mini-map";
import { isRoundLogo } from "@/lib/logo";
import { getClub, getClubEvents, getClubs, type Club } from "@/lib/clubs/queries";
import type { EventSummary } from "@/lib/events/types";
import { eventPoint, routeLinks } from "@/lib/geo";
import { formatDay } from "@/lib/format";
import { SITE_URL } from "@/lib/supabase/config";

export async function generateStaticParams() {
  const clubs = await getClubs();
  return clubs.length ? clubs.map((c) => ({ slug: c.slug })) : [{ slug: "demo" }];
}

function address(c: Club) {
  return [c.street, [c.postalCode, c.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
}

export async function generateMetadata({ params }: PageProps<"/clubs/[slug]">): Promise<Metadata> {
  const club = await getClub((await params).slug);
  if (!club) return {};
  const events = await getClubEvents(club.slug);
  const description = `${club.name} in ${club.city}: ${events.length ? `${events.length} komende raves en feesten` : "komende raves en feesten"}, adres, route en line-ups. Alles op Raves.be.`;
  return {
    title: `${club.name} · ${club.city}`,
    description,
    alternates: { canonical: `/clubs/${club.slug}` },
    openGraph: { title: `${club.name} (${club.city})`, description, images: club.organizer?.logoUrl ? [club.organizer.logoUrl] : undefined },
  };
}

/** schema.org NightClub with its upcoming events. */
function clubJsonLd(c: Club, events: EventSummary[]) {
  const sameAs = [c.organizer?.websiteUrl, c.organizer?.instagram].filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "NightClub",
    name: c.name,
    url: `${SITE_URL}/clubs/${c.slug}`,
    image: c.organizer?.logoUrl,
    address: { "@type": "PostalAddress", streetAddress: c.street, postalCode: c.postalCode, addressLocality: c.city, addressRegion: c.country === "BE" ? c.province : undefined, addressCountry: c.country === "ZZ" ? c.province : c.country },
    geo: c.lat !== undefined && c.lng !== undefined ? { "@type": "GeoCoordinates", latitude: c.lat, longitude: c.lng } : undefined,
    sameAs: sameAs.length ? sameAs : undefined,
    event: events.slice(0, 20).map((e) => ({ "@type": "Event", name: e.name, startDate: e.startsAt, url: `${SITE_URL}/events/${e.slug}` })),
  };
}

export default async function ClubPage({ params }: PageProps<"/clubs/[slug]">) {
  const club = await getClub((await params).slug);
  if (!club) notFound();
  const events = await getClubEvents(club.slug);
  const addr = address(club);
  const point = eventPoint({ lat: club.lat, lng: club.lng, venue: club.name, city: club.city, province: club.province });
  const route = routeLinks({ name: club.name, address: addr || club.city, lat: point?.lat, lng: point?.lng, exact: point?.exact });
  const initials = club.name.replace(/^(club|the)\s+/i, "").slice(0, 2).toUpperCase();
  const logo = club.organizer?.logoUrl;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(clubJsonLd(club, events)).replace(/</g, "\\u003c") }} />
      <Container className="py-8 sm:py-12">
        <nav aria-label="Kruimelpad" className="mb-6 text-sm text-silver">
          <ol className="flex items-center gap-1">
            <li>
              <Link href="/kaart" className="hover:text-white">
                Kaart
              </Link>
            </li>
            <ChevronRightIcon className="size-4" aria-hidden="true" />
            <li aria-current="page" className="text-white">
              {club.name}
            </li>
          </ol>
        </nav>

        <header className="flex flex-col items-center gap-6 text-center sm:flex-row sm:text-left">
          <span className="relative grid size-28 shrink-0 place-items-center overflow-hidden rounded-full border-[3px] border-lime bg-midnight text-3xl font-bold text-lime shadow-[0_0_0_8px_rgb(183_255_53/0.15)]">
            {logo ? <Image src={logo} alt="" fill sizes="112px" className={isRoundLogo(logo) ? "object-cover" : "object-contain p-4"} /> : initials}
          </span>
          <div className="flex flex-col items-center gap-2 sm:items-start">
            <p className="text-sm font-semibold uppercase tracking-[0.3em] text-lime">Club</p>
            <h1 className="text-5xl font-bold tracking-tight sm:text-6xl">{club.name}</h1>
            <p className="flex items-center gap-1.5 text-silver">
              <MapPinIcon className="size-4" /> {addr || club.city}
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
              <a href={route.google} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full bg-lime px-4 text-sm font-semibold text-midnight hover:bg-lime-hover">
                <NavigationIcon className="size-4" /> Route met Google Maps
              </a>
              <a href={route.apple} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-semibold hover:border-silver">
                <NavigationIcon className="size-4" /> Apple Kaarten
              </a>
              {club.organizer?.websiteUrl && (
                <a href={club.organizer.websiteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-semibold hover:border-silver">
                  <GlobeIcon className="size-4" /> Website
                </a>
              )}
              {club.organizer?.instagram && (
                <a href={club.organizer.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="grid size-10 place-items-center rounded-full border border-line-strong hover:border-silver">
                  <InstagramIcon className="size-4" />
                </a>
              )}
              <ShareButton path={`/clubs/${club.slug}`} title={club.name} />
            </div>
          </div>
        </header>

        {point && (
          <section className="mt-10" aria-label="Ligging">
            <ClubMiniMap
              pin={{
                key: club.slug,
                lat: point.lat,
                lng: point.lng,
                name: club.name,
                initials,
                logoUrl: logo,
                chip: events[0] ? capitalize(formatDay(events[0].startsAt).replace(".", "")) : undefined,
                tonight: false,
                approximate: point.approximate,
                exact: point.exact,
              }}
            />
          </section>
        )}

        <section className="mt-12">
          <h2 className="mb-6 text-2xl font-semibold tracking-tight sm:text-3xl">Komende events</h2>
          {events.length ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {events.map((e) => (
                <EventCard key={e.id} event={e} />
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-line bg-surface px-6 py-12 text-center text-silver">Nog geen events gepland in {club.name}.</p>
          )}
        </section>
      </Container>
    </>
  );
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
