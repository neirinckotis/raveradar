import type { Metadata } from "next";
import { PageLoader } from "@/components/ui/logo-loader";
import { Suspense } from "react";
import { RegionFeed } from "@/components/feed/region-feed";

export const metadata: Metadata = {
  title: { absolute: "Raves.be · Alle raves in België" },
  description: "Alle raves, techno- en housefeesten in België, op datum. Filter op stad (Antwerpen, Gent, Brussel), genre en datum.",
  alternates: { canonical: "/" },
};

export default function FeedPage() {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <RegionFeed region="belgie" />
    </Suspense>
  );
}

function FeedSkeleton() {
  return <PageLoader minHeight="70vh" />;
}
