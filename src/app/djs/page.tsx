import type { Metadata } from "next";
import { ArtistDirectory } from "@/components/artists/artist-directory";
import { DemoNotice } from "@/components/sections/demo-notice";
import { DEMO_ARTISTS } from "@/lib/artists/demo-artists";
import { DEMO_EVENTS } from "@/lib/events/demo-events";

export const metadata: Metadata = {
  title: "DJ's",
  description: "Ontdek en volg DJ's uit de elektronische muziekscene in België.",
};

export default function DjsPage() {
  const upcoming: Record<string, number> = {};
  for (const e of DEMO_EVENTS) for (const a of e.artists) upcoming[a] = (upcoming[a] ?? 0) + 1;

  return (
    <div className="px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      <header className="flex flex-col items-center text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-lime">Line-ups</p>
        <h1 className="mt-2 text-5xl font-bold tracking-tight sm:text-6xl">DJ&apos;s</h1>
        <p className="mt-3 max-w-md text-silver">Volg je favoriete DJ&apos;s en zie meteen waar ze draaien.</p>
      </header>
      <div className="mt-8">
        <DemoNotice text="Dit zijn fictieve demo-DJ's om het ontwerp te tonen. Echte DJ-profielen verschijnen zodra de database live is." />
      </div>
      <ArtistDirectory artists={DEMO_ARTISTS} upcoming={upcoming} />
    </div>
  );
}
