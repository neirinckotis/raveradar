import type { Metadata } from "next";
import { ComingSoon } from "@/components/sections/coming-soon";

export const metadata: Metadata = { title: "Kaart" };

export default function MapPage() {
  return (
    <ComingSoon
      title="Eventkaart"
      description="Binnenkort zie je alle events in België op een interactieve kaart. Tot dan vind je ze allemaal in de feed."
    />
  );
}
