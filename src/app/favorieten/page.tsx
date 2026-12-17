import type { Metadata } from "next";
import { Container } from "@/components/ui/container";
import { SavedEvents } from "@/components/feed/saved-events";
import { getEvents } from "@/lib/events/queries";

export const metadata: Metadata = { title: "Bewaard", robots: { index: false } };

export default async function SavedPage() {
  return (
    <Container className="py-10 sm:py-14">
      <p className="text-sm font-semibold uppercase tracking-[0.3em] text-lime">Jouw lijst</p>
      <h1 className="mt-2 text-5xl font-bold tracking-tight sm:text-6xl">Bewaard</h1>
      <p className="mt-3 max-w-xl text-silver">Events die je bewaart, verschijnen hier. Log in om ze op al je toestellen te zien.</p>
      <SavedEvents events={await getEvents()} />
    </Container>
  );
}
