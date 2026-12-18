import { redirect } from "next/navigation";
import { Feed } from "@/components/feed/feed";
import { getEvents } from "@/lib/events/queries";
import { getGenres } from "@/lib/genres/queries";
import { REGIONS, regionOf, type RegionKey } from "@/lib/regions";

/**
 * One feed: België (home page), Nederland or Rest van de wereld. The last two
 * only exist while they have events (Otis); otherwise they lead back home.
 */
export async function RegionFeed({ region }: { region: RegionKey }) {
  const [events, genres] = await Promise.all([getEvents(), getGenres()]);
  const regions = REGIONS.filter((r) => r.key === "belgie" || events.some((e) => regionOf(e.country) === r.key)).map((r) => r.key);
  if (!regions.includes(region)) redirect("/");
  return <Feed events={events.filter((e) => regionOf(e.country) === region)} genres={genres} region={region} regions={regions} />;
}
