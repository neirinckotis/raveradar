import type { Metadata } from "next";
import { Container } from "@/components/ui/container";
import { SavedEvents } from "@/components/feed/saved-events";
import { DEMO_EVENTS } from "@/lib/events/demo-events";

export const metadata: Metadata = { title: "Bewaard", robots: { index: false } };

export default function SavedPage() {
  return (
    <Container className="py-10 sm:py-14">
      <p className="text-sm font-semibold uppercase tracking-[0.3em] text-lime">Jouw lijst</p>
      <h1 className="mt-2 text-5xl font-bold tracking-tight sm:text-6xl">Bewaard</h1>
      <p className="mt-3 max-w-xl text-silver">Events die je bewaart, verschijnen hier. Voorlopig worden ze op dit toestel bijgehouden.</p>
      <SavedEvents events={DEMO_EVENTS} />
    </Container>
  );
}
