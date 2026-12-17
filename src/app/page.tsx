import { Suspense } from "react";
import { Feed } from "@/components/feed/feed";
import { getEvents } from "@/lib/events/queries";

export default function FeedPage() {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <FeedWithEvents />
    </Suspense>
  );
}

async function FeedWithEvents() {
  return <Feed events={await getEvents()} />;
}

function FeedSkeleton() {
  return (
    <div className="px-4 py-8 sm:px-6 lg:px-10 lg:py-12" aria-hidden="true">
      <div className="mx-auto h-28 max-w-sm animate-pulse rounded-lg bg-surface" />
      <div className="mt-10 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-96 animate-pulse rounded-lg bg-surface" />
        ))}
      </div>
    </div>
  );
}
