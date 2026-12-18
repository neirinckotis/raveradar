import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { Tag } from "@/components/ui/tag";
import { ExternalLinkIcon, FacebookIcon, GlobeIcon, InstagramIcon } from "@/components/ui/icons";
import { ArtistAvatar } from "@/components/artists/artist-avatar";
import { EventCard } from "@/components/events/event-card";
import { ShareButton } from "@/components/events/share-button";
import { buttonClasses } from "@/components/ui/button";
import { getOrganizerPastEvents, getOrganizerProfile, getOrganizerProfiles } from "@/lib/organizers/queries";
import { getOrganizerEvents } from "@/lib/events/queries";
import { formatLongDay } from "@/lib/format";

export async function generateStaticParams() {
  const list = await getOrganizerProfiles();
  return list.length ? list.map((o) => ({ slug: o.slug })) : [{ slug: "demo" }];
}

export async function generateMetadata({ params }: PageProps<"/organisatoren/[slug]">): Promise<Metadata> {
  const o = await getOrganizerProfile((await params).slug);
  if (!o) return {};
  return {
    title: o.isDemo ? `${o.name} (demo)` : o.name,
    description: o.description?.slice(0, 160) ?? `Komende events van ${o.name} op Raves.be.`,
    robots: o.isDemo ? { index: false } : undefined,
  };
}

export default async function OrganizerPage({ params }: PageProps<"/organisatoren/[slug]">) {
  const organizer = await getOrganizerProfile((await params).slug);
  if (!organizer) notFound();
  const [upcoming, past] = await Promise.all([getOrganizerEvents(organizer.slug), getOrganizerPastEvents(organizer.id)]);
  const links = [
    organizer.websiteUrl && { href: organizer.websiteUrl, label: "Website", icon: GlobeIcon },
    organizer.instagram && { href: organizer.instagram, label: "Instagram", icon: InstagramIcon },
    organizer.facebook && { href: organizer.facebook, label: "Facebook", icon: FacebookIcon },
    ...organizer.otherLinks.map((l) => ({ href: l.url, label: l.label, icon: ExternalLinkIcon })),
  ].filter((l): l is { href: string; label: string; icon: typeof GlobeIcon } => Boolean(l));

  return (
    <Container className="py-10 sm:py-14">
      <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-start sm:text-left">
        <ArtistAvatar name={organizer.name} photoUrl={organizer.logoUrl} className="size-36 text-5xl" />
        <div className="flex flex-col items-center gap-3 sm:items-start">
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-lime">Organisator</p>
          {organizer.isDemo && <Tag tone="demo">DEMO</Tag>}
          <h1 className="text-5xl font-bold tracking-tight">{organizer.name}</h1>
          {organizer.description && <p className="max-w-2xl whitespace-pre-line text-silver">{organizer.description}</p>}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            {links.map(({ href, label, icon: Icon }) => (
              <a key={href} href={href} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "outline", size: "sm" })}>
                <Icon /> {label}
              </a>
            ))}
            <ShareButton path={`/organisatoren/${organizer.slug}`} title={organizer.name} />
          </div>
        </div>
      </div>

      <section className="mt-14">
        <h2 className="mb-6 text-2xl font-semibold tracking-tight sm:text-3xl">Komende events</h2>
        {upcoming.length ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {upcoming.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-line bg-surface px-6 py-12 text-center text-silver">Nog geen events gepland.</p>
        )}
      </section>

      {past.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-4 text-2xl font-semibold tracking-tight sm:text-3xl">Voorbije events</h2>
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {past.map((e) => (
              <li key={e.slug}>
                <Link href={`/events/${e.slug}`} className="flex flex-col gap-1 px-5 py-4 hover:bg-surface-raised sm:flex-row sm:items-center sm:gap-4">
                  <span className="font-medium">{e.name}</span>
                  <span className="text-sm text-silver sm:ml-auto">
                    {formatLongDay(e.startsAt)} · {e.venue}, {e.city}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Container>
  );
}
