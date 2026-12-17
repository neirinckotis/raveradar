import type { Metadata } from "next";
import { ArtistDirectory } from "@/components/artists/artist-directory";
import { DemoNotice } from "@/components/sections/demo-notice";
import { getArtists } from "@/lib/artists/queries";
import { getEvents } from "@/lib/events/queries";
import { getGenres } from "@/lib/genres/queries";

export const metadata: Metadata = {
  title: "DJ's",
  description: "Ontdek en volg DJ's uit de elektronische muziekscene in België.",
};

export default async function DjsPage() {
  const [artists, events, genres] = await Promise.all([getArtists(), getEvents(), getGenres()]);
  const upcoming: Record<string, number> = {};
  for (const e of events) for (const a of e.artists) upcoming[a.slug] = (upcoming[a.slug] ?? 0) + 1;

  return (
    <div className="px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      <header className="flex flex-col items-center text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-lime">Line-ups</p>
        <h1 className="mt-2 text-5xl font-bold tracking-tight sm:text-6xl">DJ&apos;s</h1>
        <p className="mt-3 max-w-md text-silver">Volg je favoriete DJ&apos;s en zie meteen waar ze draaien.</p>
      </header>
      {artists.some((a) => a.isDemo) && (
        <div className="mt-8">
          <DemoNotice text="De DJ's met een DEMO-label zijn fictief en tonen enkel het ontwerp." />
        </div>
      )}
      <ArtistDirectory artists={artists} upcoming={upcoming} genres={genres.map((g) => g.name)} />
    </div>
  );
}
