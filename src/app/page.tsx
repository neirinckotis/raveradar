import Link from "next/link";
import { Container } from "@/components/ui/container";
import { ButtonLink } from "@/components/ui/button";
import { ArrowRightIcon } from "@/components/ui/icons";
import { SearchForm } from "@/components/layout/search-form";
import { EventCard } from "@/components/events/event-card";
import { SectionHeader } from "@/components/sections/section-header";
import { DemoNotice } from "@/components/sections/demo-notice";
import { DEMO_EVENTS } from "@/lib/events/demo-events";
import { GENRES, slugify } from "@/lib/taxonomy";

export default function HomePage() {
  return (
    <>
      <section className="border-b border-line">
        <Container className="flex flex-col gap-8 py-16 sm:py-24 lg:py-28">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-lime">Electronic music events · Belgium</p>
          <h1 className="max-w-4xl text-5xl font-bold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
            Find your next rave.
          </h1>
          <p className="max-w-xl text-lg text-silver sm:text-xl">
            Discover the best electronic music events across Belgium.
          </p>
          <div className="flex max-w-2xl flex-col gap-4">
            <SearchForm size="lg" />
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <ButtonLink href="/discover" variant="outline">
                Discover all events <ArrowRightIcon />
              </ButtonLink>
              <span className="text-sm text-silver">Search by event name, artist or location.</span>
            </div>
          </div>
        </Container>
      </section>

      <Container className="py-16">
        <SectionHeader title="Upcoming events" href="/discover" />
        <DemoNotice />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_EVENTS.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      </Container>

      <Container className="py-8">
        <SectionHeader title="Discover by genre" />
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {GENRES.map((genre) => (
            <li key={genre}>
              <Link
                href={`/discover?genre=${slugify(genre)}`}
                className="flex h-20 items-end rounded-md border border-line bg-surface p-4 text-lg font-semibold tracking-tight transition-colors hover:border-lime hover:text-lime"
              >
                {genre}
              </Link>
            </li>
          ))}
        </ul>
      </Container>

      <Container className="py-16">
        <div className="flex flex-col items-start justify-between gap-6 rounded-lg border border-line bg-surface p-8 sm:p-10 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Organizing an event?</h2>
            <p className="mt-2 max-w-lg text-silver">
              Put your event on RaveRadar and reach ravers across Belgium.
            </p>
          </div>
          <ButtonLink href="/organizers" size="lg">
            Add your event
          </ButtonLink>
        </div>
      </Container>
    </>
  );
}
