import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { failOrFallback, hasDatabase } from "@/lib/data/source";
import { getEvents } from "@/lib/events/queries";

export type OrganizerProfile = {
  id: string;
  slug: string;
  name: string;
  description?: string;
  logoUrl?: string;
  websiteUrl?: string;
  instagram?: string;
  facebook?: string;
  otherLinks: { label: string; url: string }[];
  isDemo: boolean;
};

type Row = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logo_url: string | null;
  website_url: string | null;
  instagram: string | null;
  facebook: string | null;
  other_links: unknown;
  is_demo: boolean;
};

const SELECT = "id, slug, name, description, logo_url, website_url, instagram, facebook, other_links, is_demo";

function links(value: unknown): { label: string; url: string }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((l) =>
    l && typeof l === "object" && typeof l.url === "string" && /^https?:\/\//.test(l.url)
      ? [{ label: typeof l.label === "string" && l.label ? l.label : new URL(l.url).hostname.replace(/^www\./, ""), url: l.url }]
      : [],
  );
}

const toProfile = (r: Row): OrganizerProfile => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  description: r.description ?? undefined,
  logoUrl: r.logo_url ?? undefined,
  websiteUrl: r.website_url ?? undefined,
  instagram: r.instagram ?? undefined,
  facebook: r.facebook ?? undefined,
  otherLinks: links(r.other_links),
  isDemo: r.is_demo,
});

/** Organizers from the events list, used when there is no database. */
async function fromEvents(): Promise<OrganizerProfile[]> {
  const events = await getEvents();
  const map = new Map<string, OrganizerProfile>();
  for (const e of events)
    map.set(e.organizer.slug, {
      id: e.organizer.slug,
      slug: e.organizer.slug,
      name: e.organizer.name,
      websiteUrl: e.organizer.websiteUrl,
      instagram: e.organizer.instagram,
      otherLinks: [],
      isDemo: e.isDemo,
    });
  return [...map.values()];
}

/** Approved organizers, alphabetically. */
export async function getOrganizerProfiles(): Promise<OrganizerProfile[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("organizers");
  if (!hasDatabase) return (await fromEvents()).sort((a, b) => a.name.localeCompare(b.name, "nl"));
  const { data, error } = await createPublicClient().from("organizers").select(SELECT).eq("status", "approved").eq("is_demo", false).order("name").limit(2000);
  if (error) return failOrFallback(error, () => [], "getOrganizerProfiles");
  return (data as Row[]).map(toProfile);
}

export async function getOrganizerProfile(slug: string): Promise<OrganizerProfile | undefined> {
  "use cache";
  cacheLife("minutes");
  cacheTag("organizers", `organizer:${slug}`);
  if (!hasDatabase) return (await fromEvents()).find((o) => o.slug === slug);
  const { data, error } = await createPublicClient().from("organizers").select(SELECT).eq("status", "approved").eq("is_demo", false).eq("slug", slug).maybeSingle();
  if (error) return failOrFallback(error, () => undefined, "getOrganizerProfile");
  return data ? toProfile(data as Row) : undefined;
}

export type PastEvent = { slug: string; name: string; startsAt: string; venue: string; city: string };

/** Published events of an organizer that already took place, newest first. */
export async function getOrganizerPastEvents(organizerId: string): Promise<PastEvent[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("events");
  if (!hasDatabase) return [];
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await createPublicClient()
    .from("events")
    .select("slug, name, starts_at, location:locations ( name, city )")
    .eq("status", "published")
    .eq("organizer_id", organizerId)
    .lt("starts_at", since)
    .order("starts_at", { ascending: false })
    .limit(50);
  if (error) return failOrFallback(error, () => [], "getOrganizerPastEvents");
  return (data as unknown as { slug: string; name: string; starts_at: string; location: { name: string; city: string } | null }[]).map((e) => ({
    slug: e.slug,
    name: e.name,
    startsAt: e.starts_at,
    venue: e.location?.name ?? "",
    city: e.location?.city ?? "",
  }));
}
