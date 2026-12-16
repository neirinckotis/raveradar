import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { SearchForm } from "@/components/layout/search-form";
import { EventCard } from "@/components/events/event-card";
import { DemoNotice } from "@/components/sections/demo-notice";
import { DEMO_EVENTS } from "@/lib/events/demo-events";
import { filterEvents } from "@/lib/events/search";
import { GENRES, slugify } from "@/lib/taxonomy";

export const metadata: Metadata = {
  title: "Discover events",
  description: "Browse electronic music events across Belgium.",
};

export default function DiscoverPage({ searchParams }: PageProps<"/discover">) {
  return (
    <Container className="py-10 sm:py-14">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Discover</h1>
      <p className="mt-3 text-silver">All electronic music events across Belgium. Advanced filters arrive in the next release.</p>
      <Suspense fallback={<ResultsSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/discover">["searchParams"] }) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : undefined;
  const genre = typeof params.genre === "string" ? params.genre : undefined;
  const genreLabel = GENRES.find((g) => slugify(g) === genre);
  const events = filterEvents(DEMO_EVENTS, { q, genre });

  return (
    <>
      <SearchForm className="mt-8 max-w-2xl" defaultValue={q} key={q} />
      <p className="mb-6 mt-8 text-sm text-silver" aria-live="polite">
        {events.length} {events.length === 1 ? "event" : "events"}
        {q && <> for “<span className="text-white">{q}</span>”</>}
        {genreLabel && <> in <span className="text-white">{genreLabel}</span></>}
      </p>
      <DemoNotice />
      {events.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-line bg-surface px-6 py-12 text-center text-silver">
          No events found. Try another name, artist or city.
        </p>
      )}
    </>
  );
}

function ResultsSkeleton() {
  return (
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-80 animate-pulse rounded-lg bg-surface" />
      ))}
    </div>
  );
}
