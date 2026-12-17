import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { Tag } from "@/components/ui/tag";
import { ChevronRightIcon, GlobeIcon, InstagramIcon, LinkIcon, MapPinIcon, MusicIcon } from "@/components/ui/icons";
import { ArtistAvatar } from "@/components/artists/artist-avatar";
import { FollowButton } from "@/components/artists/follow-button";
import { EventCard } from "@/components/events/event-card";
import { ShareButton } from "@/components/events/share-button";
import { getArtist, getArtists } from "@/lib/artists/queries";
import type { Artist } from "@/lib/artists/types";
import { getArtistEvents, getArtistPastEvents } from "@/lib/events/queries";
import type { EventSummary } from "@/lib/events/types";
import { formatDay } from "@/lib/format";
import { SITE_URL } from "@/lib/supabase/config";

export async function generateStaticParams() {
  const artists = await getArtists();
  return artists.length ? artists.map((a) => ({ slug: a.slug })) : [{ slug: "demo" }];
}

function describe(artist: Artist) {
  if (artist.bio) return artist.bio.replace(/\s+/g, " ").slice(0, 155);
  const genres = artist.genres.length ? ` (${artist.genres.join(", ")})` : "";
  return `${artist.name}${genres}: komende events en optredens in België. Volg ${artist.name} op Raves.be en mis geen enkele set.`;
}

export async function generateMetadata({ params }: PageProps<"/djs/[slug]">): Promise<Metadata> {
  const artist = await getArtist((await params).slug);
  if (!artist) return {};
  const description = describe(artist);
  return {
    title: artist.isDemo ? `${artist.name} (demo)` : `${artist.name} · DJ`,
    description,
    alternates: { canonical: `/djs/${artist.slug}` },
    openGraph: { title: artist.name, description, type: "profile", images: artist.photoUrl ? [artist.photoUrl] : undefined },
    robots: artist.isDemo ? { index: false } : undefined,
  };
}

/** schema.org Person (as a DJ) with links to their profiles and upcoming gigs. */
function artistJsonLd(artist: Artist, upcoming: EventSummary[]) {
  const sameAs = [artist.instagram, artist.soundcloud, artist.websiteUrl, ...artist.otherLinks.map((l) => l.url)].filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: artist.name,
    jobTitle: "DJ",
    url: `${SITE_URL}/djs/${artist.slug}`,
    image: artist.photoUrl,
    description: artist.bio,
    homeLocation: artist.city ? { "@type": "Place", name: artist.city } : undefined,
    knowsAbout: artist.genres.length ? artist.genres : undefined,
    sameAs: sameAs.length ? sameAs : undefined,
    performerIn: upcoming.slice(0, 10).map((e) => ({
      "@type": "Event",
      name: e.name,
      startDate: e.startsAt,
      url: `${SITE_URL}/events/${e.slug}`,
      location: { "@type": "Place", name: e.venue, address: { "@type": "PostalAddress", addressLocality: e.city, addressCountry: "BE" } },
    })),
  };
}

export default async function DjPage({ params }: PageProps<"/djs/[slug]">) {
  const artist = await getArtist((await params).slug);
  if (!artist) notFound();
  const [upcoming, past] = await Promise.all([getArtistEvents(artist.slug), getArtistPastEvents(artist.id)]);

  const links = [
    artist.instagram && { href: artist.instagram, label: "Instagram", Icon: InstagramIcon },
    artist.soundcloud && { href: artist.soundcloud, label: "SoundCloud", Icon: MusicIcon },
    artist.websiteUrl && { href: artist.websiteUrl, label: "Website", Icon: GlobeIcon },
    ...artist.otherLinks.map((l) => ({ href: l.url, label: l.label, Icon: LinkIcon })),
  ].filter(Boolean) as { href: string; label: string; Icon: typeof GlobeIcon }[];

  const cities = [...new Set(upcoming.map((e) => e.city))];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(artistJsonLd(artist, upcoming)).replace(/</g, "\\u003c") }} />
      <Container className="py-8 sm:py-12">
        <nav aria-label="Kruimelpad" className="mb-6 text-sm text-silver">
          <ol className="flex items-center gap-1">
            <li>
              <Link href="/djs" className="hover:text-white">
                DJ&apos;s
              </Link>
            </li>
            <ChevronRightIcon className="size-4" aria-hidden="true" />
            <li aria-current="page" className="text-white">
              {artist.name}
            </li>
          </ol>
        </nav>

        <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-center sm:text-left">
          <ArtistAvatar name={artist.name} photoUrl={artist.photoUrl} className="size-36 text-5xl sm:size-44" />
          <div className="flex flex-col items-center gap-3 sm:items-start">
            {artist.isDemo && <Tag tone="demo">DEMO</Tag>}
            <p className="text-sm font-semibold uppercase tracking-[0.3em] text-lime">DJ</p>
            <h1 className="text-5xl font-bold tracking-tight sm:text-6xl">{artist.name}</h1>
            <div className="flex flex-wrap items-center justify-center gap-2 text-silver sm:justify-start">
              {artist.city && (
                <span className="flex items-center gap-1">
                  <MapPinIcon className="size-4" /> {artist.city}
                </span>
              )}
              {artist.genres.map((g) => (
                <Tag key={g} className="uppercase">
                  {g}
                </Tag>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <FollowButton slug={artist.slug} name={artist.name} />
              <ShareButton path={`/djs/${artist.slug}`} title={artist.name} />
            </div>
          </div>
        </div>

        <dl className="mt-10 grid grid-cols-3 gap-3 sm:max-w-xl">
          <Fact label="Komende events" value={String(upcoming.length)} />
          <Fact label="Volgende" value={upcoming[0] ? formatDay(upcoming[0].startsAt) : "–"} />
          <Fact label="Steden" value={cities.length ? String(cities.length) : "–"} />
        </dl>

        {(artist.bio || links.length > 0) && (
          <section className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            {artist.bio ? (
              <div>
                <h2 className="mb-3 text-2xl font-semibold tracking-tight">Over {artist.name}</h2>
                <p className="whitespace-pre-line leading-relaxed text-silver">{artist.bio}</p>
              </div>
            ) : (
              <div />
            )}
            {links.length > 0 && (
              <div>
                <h2 className="mb-3 text-2xl font-semibold tracking-tight">Socials</h2>
                <ul className="flex flex-col gap-2">
                  {links.map(({ href, label, Icon }) => (
                    <li key={href}>
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 font-medium transition-colors hover:border-lime"
                      >
                        <Icon className="size-5 text-lime" /> {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        <section className="mt-14">
          <h2 className="mb-6 text-2xl font-semibold tracking-tight sm:text-3xl">Komende events</h2>
          {upcoming.length ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {upcoming.map((e) => (
                <EventCard key={e.id} event={e} />
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-line bg-surface px-6 py-12 text-center text-silver">
              Nog geen events gepland. Volg {artist.name} om niets te missen.
            </p>
          )}
        </section>

        {past.length > 0 && (
          <section className="mt-14">
            <h2 className="mb-4 text-2xl font-semibold tracking-tight sm:text-3xl">Eerder gedraaid</h2>
            <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
              {past.map((e) => (
                <li key={e.id}>
                  <Link href={`/events/${e.slug}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-surface-raised">
                    <span className="w-24 shrink-0 text-sm text-silver">{formatDay(e.startsAt)}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{e.name}</span>
                    <span className="hidden shrink-0 text-sm text-silver sm:block">
                      {e.venue}, {e.city}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Container>
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <dt className="text-xs text-silver">{label}</dt>
      <dd className="mt-1 text-xl font-bold">{value}</dd>
    </div>
  );
}
