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
  event_artists: {
    position: number;
    set_start?: string | null;
    set_end?: string | null;
    b2b_with_previous?: boolean | null;
    set_type?: string | null;
    artist: { name: string } | null;
  }[];
};

const SELECT = `id, slug, name, type, description, starts_at, ends_at, price_from, ticket_url, website_url, instagram, facebook,
  min_age, cover_url, status, featured, organizer_id,
  location:locations ( name, street, postal_code, city, province, country ), organizer:organizers ( name ),
  event_genres ( genre:genres ( slug ) ), event_artists ( position, set_start, set_end, b2b_with_previous, set_type, artist:artists ( name ) )`;
// Before the B2B / set-times SQL has run, event_artists misses those columns.
const OLDER_SELECTS = [
  SELECT.replace("set_end, b2b_with_previous, set_type,", "set_end,"),
  SELECT.replace("position, set_start, set_end, b2b_with_previous, set_type,", "position,"),
];

/** An existing event as form payload (for admin edits and organizer change requests). RLS decides what is visible. */
export async function loadEventPayload(supabase: SupabaseClient, by: { slug: string } | { id: string }) {
  const run = (select: string) => {
    const query = supabase.from("events").select(select);
    return ("slug" in by ? query.eq("slug", by.slug) : query.eq("id", by.id)).maybeSingle();
  };
  let { data, error } = await run(SELECT);
  for (const older of OLDER_SELECTS) {
    if (error?.code !== "42703" && error?.code !== "PGRST200") break;
    ({ data, error } = await run(older));
  }
  if (!data) return null;
  const r = data as unknown as Row;
  // One form line per set: DJ's playing B2B go back on one line ("BLNK B2B EXPROZ"), "(ANL)" / "(ADL)" after it.
  const sets: { names: string[]; time: string | null; type?: string | null }[] = [];
  for (const a of [...r.event_artists].sort((x, y) => x.position - y.position)) {
    if (!a.artist) continue;
    const prev = sets.at(-1);
    if (a.b2b_with_previous && prev) prev.names.push(a.artist.name);
    else sets.push({ names: [a.artist.name], time: a.set_start ? (a.set_end ? `${a.set_start}-${a.set_end}` : a.set_start) : null, type: a.set_type });
  }
  const times = sets.map((x) => x.time);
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
    lineup: sets.map((x) => x.names.join(" B2B ") + (x.type === "anl" ? " (ANL)" : x.type === "adl" ? " (ADL)" : "")),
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
