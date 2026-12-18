import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoader } from "@/components/ui/logo-loader";
import { RegionFeed } from "@/components/feed/region-feed";

export const metadata: Metadata = {
  title: "Alle raves in de rest van de wereld",
  description: "Raves, techno- en housefeesten buiten België en Nederland van organisatoren die ook in België feesten, op datum.",
  alternates: { canonical: "/wereld" },
};

export default function WorldFeedPage() {
  return (
    <Suspense fallback={<PageLoader minHeight="70vh" />}>
      <RegionFeed region="wereld" />
    </Suspense>
  );
}
