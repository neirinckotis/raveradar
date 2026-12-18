import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoader } from "@/components/ui/logo-loader";
import { EventMap } from "@/components/map/event-map";
import { getEvents } from "@/lib/events/queries";
import { getGenres } from "@/lib/genres/queries";

export const metadata: Metadata = {
  title: "Kaart",
  description: "Alle raves en technofeesten in België op een interactieve kaart. Filter op stad, datum en genre.",
  alternates: { canonical: "/kaart" },
};

export default function MapPage() {
  return (
    <Suspense fallback={<PageLoader minHeight="70vh" />}>
      <MapWithEvents />
    </Suspense>
  );
}

async function MapWithEvents() {
  const [events, genres] = await Promise.all([getEvents(), getGenres()]);
  // The map is about Belgium; events abroad have their own feeds (/nederland, /wereld).
  return <EventMap events={events.filter((e) => e.country === "BE")} genres={genres} />;
}
