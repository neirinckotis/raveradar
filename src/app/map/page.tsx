import type { Metadata } from "next";
import { ComingSoon } from "@/components/sections/coming-soon";

export const metadata: Metadata = { title: "Map" };

export default function MapPage() {
  return (
    <ComingSoon
      title="Event map"
      description="An interactive map of every event in Belgium is on the way. Until then, browse all events in Discover."
    />
  );
}
