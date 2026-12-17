import type { Metadata } from "next";
import Link from "next/link";
import { ArtistAvatar } from "@/components/artists/artist-avatar";
import { ButtonLink } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import { getOrganizerProfiles } from "@/lib/organizers/queries";
import { getEvents } from "@/lib/events/queries";

export const metadata: Metadata = {
  title: "Organisatoren",
  description: "Organisatoren van elektronische events in België en hun komende events.",
};

export default async function OrganizersPage() {
  const [organizers, events] = await Promise.all([getOrganizerProfiles(), getEvents()]);
  const upcoming: Record<string, number> = {};
  for (const e of events) upcoming[e.organizer.slug] = (upcoming[e.organizer.slug] ?? 0) + 1;

  return (
    <div className="px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      <header className="flex flex-col items-center text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-lime">Achter de events</p>
        <h1 className="mt-2 text-5xl font-bold tracking-tight sm:text-6xl">Organisatoren</h1>
        <p className="mt-3 max-w-md text-silver">De collectieven, clubs en festivals die de scene draaiende houden.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/organisator-worden">Organisator worden</ButtonLink>
          <ButtonLink href="/event-toevoegen" variant="outline">
            Event toevoegen
          </ButtonLink>
        </div>
      </header>

      {organizers.length === 0 ? (
        <p className="mx-auto mt-12 max-w-xl rounded-lg border border-line bg-surface px-6 py-12 text-center text-silver">Nog geen organisatoren.</p>
      ) : (
        <ul className="mx-auto mt-12 grid max-w-6xl gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {organizers.map((o) => (
            <li key={o.id}>
              <Link href={`/organisatoren/${o.slug}`} className="flex items-center gap-4 rounded-lg border border-line bg-surface p-4 hover:border-lime">
                <ArtistAvatar name={o.name} photoUrl={o.logoUrl} className="size-16 text-xl" />
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-lg font-semibold">{o.name}</span>
                    {o.isDemo && <Tag tone="demo">DEMO</Tag>}
                  </span>
                  <span className="text-sm text-silver">
                    {upcoming[o.slug] ? `${upcoming[o.slug]} komende ${upcoming[o.slug] === 1 ? "event" : "events"}` : "Geen komende events"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
