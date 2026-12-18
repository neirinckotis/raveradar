import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoader } from "@/components/ui/logo-loader";
import { RegionFeed } from "@/components/feed/region-feed";

export const metadata: Metadata = {
  title: "Alle raves in Nederland",
  description: "Raves, techno- en housefeesten in Nederland van organisatoren die ook in België feesten, op datum.",
  alternates: { canonical: "/nederland" },
};

export default function NetherlandsFeedPage() {
  return (
    <Suspense fallback={<PageLoader minHeight="70vh" />}>
      <RegionFeed region="nederland" />
    </Suspense>
  );
}
