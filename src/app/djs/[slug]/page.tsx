import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { Tag } from "@/components/ui/tag";
import { MapPinIcon } from "@/components/ui/icons";
import { ArtistAvatar } from "@/components/artists/artist-avatar";
import { FollowButton } from "@/components/artists/follow-button";
import { EventCard } from "@/components/events/event-card";
import { ShareButton } from "@/components/events/share-button";
import { getArtist, getArtists } from "@/lib/artists/queries";
import { getArtistEvents } from "@/lib/events/queries";

export async function generateStaticParams() {
  const artists = await getArtists();
  return artists.length ? artists.map((a) => ({ slug: a.slug })) : [{ slug: "demo" }];
}

export async function generateMetadata({ params }: PageProps<"/djs/[slug]">): Promise<Metadata> {
  const artist = await getArtist((await params).slug);
  if (!artist) return {};
  return {
    title: artist.isDemo ? `${artist.name} (demo)` : artist.name,
    robots: artist.isDemo ? { index: false } : undefined,
  };
}

export default async function DjPage({ params }: PageProps<"/djs/[slug]">) {
  const artist = await getArtist((await params).slug);
  if (!artist) notFound();
  const events = await getArtistEvents(artist.slug);

  return (
    <Container className="py-10 sm:py-14">
      <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-center sm:text-left">
        <ArtistAvatar name={artist.name} photoUrl={artist.photoUrl} className="size-36 text-5xl" />
        <div className="flex flex-col items-center gap-3 sm:items-start">
          {artist.isDemo && <Tag tone="demo">DEMO</Tag>}
          <h1 className="text-5xl font-bold tracking-tight">{artist.name}</h1>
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

      <section className="mt-14">
        <h2 className="mb-6 text-2xl font-semibold tracking-tight sm:text-3xl">Komende events</h2>
        {events.length ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {events.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-line bg-surface px-6 py-12 text-center text-silver">
            Nog geen events gepland. Volg {artist.name} om niets te missen.
          </p>
        )}
      </section>
    </Container>
  );
}
