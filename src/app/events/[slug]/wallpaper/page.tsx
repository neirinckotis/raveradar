import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { buttonClasses } from "@/components/ui/button";
import { WallpaperEditor } from "@/components/wallpaper/wallpaper-editor";
import { getEvent, getEvents } from "@/lib/events/queries";
import { formatLongDay } from "@/lib/format";
import { toWallpaperEvent } from "@/lib/wallpaper/event";

export async function generateStaticParams() {
  const events = await getEvents();
  // At least one param is required for build-time validation with Cache Components.
  const withLineup = events.filter((e) => e.artists.length);
  return withLineup.length ? withLineup.map((e) => ({ slug: e.slug })) : [{ slug: "demo" }];
}

export async function generateMetadata({ params }: PageProps<"/events/[slug]/wallpaper">): Promise<Metadata> {
  const event = await getEvent((await params).slug);
  if (!event) return {};
  return {
    title: `Rave Wallpaper · ${event.name}`,
    description: `Maak je eigen smartphone-wallpaper met de line-up van ${event.name}.`,
    alternates: { canonical: `/events/${event.slug}/wallpaper` },
    robots: { index: false, follow: true },
  };
}

export default async function WallpaperPage({ params }: PageProps<"/events/[slug]/wallpaper">) {
  const event = await getEvent((await params).slug);
  if (!event) notFound();

  return (
    <Container className="pb-28 pt-6 sm:pt-10 lg:pb-12">
      <Link href={`/events/${event.slug}`} className="mb-5 inline-flex items-center gap-1 text-sm text-silver hover:text-white">
        <ChevronLeftIcon className="size-4" /> Terug naar {event.name}
      </Link>
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Rave Wallpaper</h1>
      <p className="mb-8 mt-2 text-silver">
        {event.name} · <span className="first-letter:uppercase">{formatLongDay(event.startsAt)}</span> · {event.venue}
      </p>
      {event.artists.length ? (
        <WallpaperEditor initialEvent={toWallpaperEvent(event)} />
      ) : (
        <div className="rounded-lg border border-line bg-surface p-6">
          <p className="text-lg font-semibold">Nog geen line-up</p>
          <p className="mt-1 text-silver">Zodra de organisator de line-up deelt, kan je hier je eigen Rave Wallpaper maken.</p>
          <Link href={`/events/${event.slug}`} className={buttonClasses({ variant: "outline", className: "mt-4" })}>
            Terug naar het event
          </Link>
        </div>
      )}
    </Container>
  );
}
