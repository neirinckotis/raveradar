import { PageLoader } from "@/components/ui/logo-loader";
import { Suspense } from "react";
import { Feed } from "@/components/feed/feed";
import { getEvents, getOrganizers } from "@/lib/events/queries";

export default function FeedPage() {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <FeedWithEvents />
    </Suspense>
  );
}

async function FeedWithEvents() {
  const events = await getEvents();
  return <Feed events={events} organizers={getOrganizers(events)} />;
}

function FeedSkeleton() {
  return <PageLoader minHeight="70vh" />;
}
