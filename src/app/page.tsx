import { PageLoader } from "@/components/ui/logo-loader";
import { Suspense } from "react";
import { Feed } from "@/components/feed/feed";
import { getEvents } from "@/lib/events/queries";
import { getGenres } from "@/lib/genres/queries";

export default function FeedPage() {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <FeedWithEvents />
    </Suspense>
  );
}

async function FeedWithEvents() {
  const [events, genres] = await Promise.all([getEvents(), getGenres()]);
  return <Feed events={events} genres={genres.map((g) => g.name)} />;
}

function FeedSkeleton() {
  return <PageLoader minHeight="70vh" />;
}
