import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { EventType, Province } from "@/lib/taxonomy";
import type { EventPayload } from "./payload";

type Row = {
  id: string;
  slug: string;
  name: string;
  type: string;
  description: string | null;
  starts_at: string;
  ends_at: string | null;
  price_from: number | string | null;
  ticket_url: string | null;
  website_url: string | null;
  instagram: string | null;
  facebook: string | null;
  min_age: number | null;
  cover_url: string | null;
  status: string;
  featured: boolean;
  organizer_id: string;
  location: { name: string; street: string | null; postal_code: string | null; city: string; province: string; country: string | null } | null;
  organizer: { name: string } | null;
  event_genres: { genre: { slug: string } | null }[];
  event_artists: { position: number; set_start?: string | null; set_end?: string | null; artist: { name: string } | null }[];
};

const SELECT = `id, slug, name, type, description, starts_at, ends_at, price_from, ticket_url, website_url, instagram, facebook,
  min_age, cover_url, status, featured, organizer_id,
  location:locations ( name, street, postal_code, city, province, country ), organizer:organizers ( name ),
  event_genres ( genre:genres ( slug ) ), event_artists ( position, set_start, set_end, artist:artists ( name ) )`;
// Before the set-times SQL has run, event_artists has no set_start/set_end yet.
const OLD_SELECT = SELECT.replace("position, set_start, set_end,", "position,");

/** An existing event as form payload (for admin edits and organizer change requests). RLS decides what is visible. */
export async function loadEventPayload(supabase: SupabaseClient, by: { slug: string } | { id: string }) {
  const run = (select: string) => {
    const query = supabase.from("events").select(select);
    return ("slug" in by ? query.eq("slug", by.slug) : query.eq("id", by.id)).maybeSingle();
  };
  const first = await run(SELECT);
  let data = first.data;
  if (first.error?.code === "42703" || first.error?.code === "PGRST200") ({ data } = await run(OLD_SELECT));
  if (!data) return null;
  const r = data as unknown as Row;
  const artists = [...r.event_artists].sort((a, b) => a.position - b.position).filter((a) => a.artist);
  const times = artists.map((a) => (a.set_start ? (a.set_end ? `${a.set_start}-${a.set_end}` : a.set_start) : null));
  const payload: EventPayload = {
    name: r.name,
    type: r.type as EventType,
    description: r.description,
    starts_at: r.starts_at,
    ends_at: r.ends_at,
    venue: r.location?.name ?? "",
    street: r.location?.street ?? null,
    postal_code: r.location?.postal_code ?? null,
    city: r.location?.city ?? "",
    province: (r.location?.province ?? "") as Province,
    country: r.location?.country?.trim() || "BE",
    genres: r.event_genres.flatMap((g) => (g.genre ? [g.genre.slug] : [])),
    lineup: artists.map((a) => a.artist!.name),
    ...(times.some(Boolean) ? { lineup_times: times } : {}),
    organizer_name: null,
    ticket_url: r.ticket_url,
    website_url: r.website_url,
    instagram: r.instagram,
    facebook: r.facebook,
    price_from: r.price_from === null ? null : Number(r.price_from),
    min_age: r.min_age,
    cover_url: r.cover_url,
  };
  return { id: r.id, slug: r.slug, status: r.status, featured: r.featured, organizerId: r.organizer_id, organizerName: r.organizer?.name ?? "", payload };
}
