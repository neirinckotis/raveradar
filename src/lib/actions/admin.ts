"use server";

import { ARTIST_TYPES, PLATFORMS, toCountryCode, toVerification, validLink, type Platform } from "@/lib/artists/profile";
import { redirect } from "next/navigation";
import { refresh, revalidatePath, updateTag } from "next/cache";
import { getAdmin } from "@/lib/auth/server";
import { getGenres } from "@/lib/genres/queries";
import { parseEventForm } from "@/lib/submissions/payload";
import { slugify } from "@/lib/taxonomy";
import type { EventFormState } from "@/components/submissions/event-form";

/**
 * Admin mutations. Every one checks the role here, and the database checks it
 * again (RLS and the admin_* functions), so a non-admin can never get through.
 */

export type ActionResult = { error?: string; ok?: string; attempt?: number };

async function admin() {
  const a = await getAdmin();
  if (!a) throw new Error("Alleen beheerders mogen dit doen.");
  return a.supabase;
}

function publicDataChanged(...tags: string[]) {
  for (const t of ["events", ...tags]) updateTag(t);
}

const id = (f: FormData, key = "id") => String(f.get(key) ?? "");
const text = (f: FormData, key: string, max = 500) => String(f.get(key) ?? "").trim().slice(0, max);
const dbError = (e: { message: string } | null) => (e ? e.message.replace(/^.*?: /, "") : "Er ging iets mis.");

// ---------- submissions ----------
export async function approveSubmission(_: ActionResult, f: FormData): Promise<ActionResult> {
  const supabase = await admin();
  const { error } = await supabase.rpc("admin_approve_submission", { sub: id(f), note: text(f, "note") || null });
  if (error) return { error: dbError(error) };
  publicDataChanged("artists", "organizers");
  return { ok: "Goedgekeurd en online gezet." };
}

export async function rejectSubmission(_: ActionResult, f: FormData): Promise<ActionResult> {
  const supabase = await admin();
  const { error } = await supabase.rpc("admin_reject_submission", { sub: id(f), note: text(f, "note") || null });
  if (error) return { error: dbError(error) };
  refresh();
  return { ok: "Afgewezen." };
}

export async function reviewSubmission(state: ActionResult, f: FormData): Promise<ActionResult> {
  return f.get("decision") === "approve" ? approveSubmission(state, f) : rejectSubmission(state, f);
}

/**
 * Saves the admin's changes to a pending submission and, with intent=approve,
 * puts it online right away. Fields the form does not know (import bookkeeping)
 * are kept. admin_edited stops the nightly genre step from overwriting the edit.
 */
export async function saveSubmission(state: EventFormState, f: FormData): Promise<EventFormState> {
  const attempt = (state.attempt ?? 0) + 1;
  const supabase = await admin();
  const subId = id(f, "submission_id");
  const { data: sub, error: loadError } = await supabase
    .from("event_submissions")
    .select("id, status, payload")
    .eq("id", subId)
    .maybeSingle();
  if (loadError || !sub) return { errors: { form: "Deze inzending werd niet gevonden." }, attempt };
  const old = (sub.payload ?? {}) as Record<string, unknown>;
  const genres = (await getGenres()).map((g) => g.slug);
  const parsed = parseEventForm(f, genres, {
    requireFuture: false,
    keepCover: typeof old.cover_url === "string" ? old.cover_url : null,
  });
  if (!parsed.ok) return { errors: parsed.errors, values: parsed.values, attempt };
  if (sub.status === "approved") return { errors: { form: "Deze inzending is al goedgekeurd." }, values: parsed.values, attempt };

  const { error } = await supabase
    .from("event_submissions")
    .update({ payload: { ...old, ...parsed.payload, admin_edited: true }, organizer_id: parsed.organizerId })
    .eq("id", subId)
    .in("status", ["pending", "rejected"]);
  if (error) return { errors: { form: `Opslaan lukte niet: ${dbError(error)}` }, values: parsed.values, attempt };
  // A rejected submission that is only saved goes back to "Te keuren".
  if (sub.status === "rejected" && f.get("intent") !== "approve") {
    const { error: reopenError } = await supabase.rpc("admin_reopen_submission", { sub: subId });
    if (reopenError) return { errors: { form: `Bewaard, maar terugzetten naar Te keuren lukte niet: ${dbError(reopenError)}` }, values: parsed.values, attempt };
  }

  // Drop cached copies of the list and the edit page so they show the new values.
  revalidatePath("/admin/inzendingen", "layout");

  if (f.get("intent") !== "approve") {
    redirect(`/admin/inzendingen?aangepast=${subId}#inzending-${subId}`);
  }

  const { data: eventId, error: approveError } = await supabase.rpc("admin_approve_submission", { sub: subId, note: null });
  if (approveError) {
    return { errors: { form: `Je wijzigingen zijn bewaard, maar goedkeuren lukte niet: ${dbError(approveError)}` }, values: parsed.values, attempt };
  }
  // Mark the event as hand-edited so the nightly genre step leaves it alone
  // (it skips events changed more than 10 seconds after its own last run).
  if (eventId) {
    await supabase
      .from("events")
      .update({ auto_genres_at: new Date(Date.now() - 60_000).toISOString() })
      .eq("id", eventId as string);
  }
  publicDataChanged("artists", "organizers");
  redirect(`/admin/inzendingen?goedgekeurd=${subId}`);
}

/** Puts a submission online in place of an existing (duplicate) event; the old submission goes to Afgewezen. */
export async function swapSubmission(_: ActionResult, f: FormData): Promise<ActionResult> {
  const supabase = await admin();
  const sub = id(f);
  const { error } = await supabase.rpc("admin_swap_submission", { sub, target: id(f, "target") });
  if (error) return { error: dbError(error) };
  publicDataChanged("artists", "organizers");
  revalidatePath("/admin/inzendingen", "layout");
  redirect(`/admin/inzendingen?status=${text(f, "back") === "rejected" ? "rejected" : "pending"}&gewisseld=${sub}`);
}

// ---------- events ----------
export async function saveEvent(state: EventFormState, f: FormData): Promise<EventFormState> {
  const attempt = (state.attempt ?? 0) + 1;
  const supabase = await admin();
  const genres = (await getGenres()).map((g) => g.slug);
  const parsed = parseEventForm(f, genres, { requireFuture: false });
  if (!parsed.ok) return { errors: parsed.errors, values: parsed.values, attempt };
  const target = id(f, "target_event_id") || null;
  const { data, error } = await supabase.rpc("admin_save_event", { p: parsed.payload, target, org: parsed.organizerId });
  if (error) return { errors: { form: `Opslaan lukte niet: ${dbError(error)}` }, values: parsed.values, attempt };
  publicDataChanged("artists", "organizers");
  redirect(`/admin/events?opgeslagen=${data}`);
}

export async function setEventStatus(f: FormData) {
  const supabase = await admin();
  const status = text(f, "status");
  if (!["published", "draft", "cancelled"].includes(status)) return;
  await supabase
    .from("events")
    .update({ status, ...(status === "published" ? { published_at: new Date().toISOString() } : {}) })
    .eq("id", id(f));
  publicDataChanged();
}

export async function setFeatured(f: FormData) {
  const supabase = await admin();
  await supabase.from("events").update({ featured: f.get("featured") === "1" }).eq("id", id(f));
  publicDataChanged();
}

export async function deleteEvent(f: FormData) {
  const supabase = await admin();
  await supabase.from("events").delete().eq("id", id(f));
  publicDataChanged();
}

// ---------- organizers ----------
export async function reviewOrganizer(f: FormData) {
  const supabase = await admin();
  const decision = text(f, "decision");
  if (decision !== "approved" && decision !== "rejected") return;
  await supabase.rpc("admin_review_organizer", { org: id(f), decision });
  publicDataChanged("organizers");
}

function link(value: string) {
  if (!value) return null;
  const v = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    return new URL(v).hostname.includes(".") ? v : undefined;
  } catch {
    return undefined;
  }
}

export async function saveOrganizer(state: ActionResult, f: FormData): Promise<ActionResult> {
  const attempt = (state.attempt ?? 0) + 1;
  const supabase = await admin();
  const name = text(f, "name", 120);
  const fields = {
    name,
    description: text(f, "description", 5000) || null,
    website_url: link(text(f, "website_url")),
    instagram: link(text(f, "instagram")),
    facebook: link(text(f, "facebook")),
    logo_url: text(f, "logo_url") || null,
  };
  if (name.length < 2) return { error: "Geef een naam.", attempt };
  if (Object.values(fields).some((v) => v === undefined)) return { error: "Een van de links klopt niet.", attempt };
  const orgId = id(f);
  if (orgId) {
    const { error } = await supabase.from("organizers").update(fields).eq("id", orgId);
    if (error) return { error: dbError(error), attempt };
    const slug = text(f, "slug", 80);
    const owner = text(f, "owner_email", 200);
    if (slug || owner) {
      const { error: e2 } = await supabase.rpc("admin_update_organizer", { org: orgId, new_slug: slug, new_owner_email: owner || null });
      if (e2) return { error: dbError(e2), attempt };
    }
  } else {
    const { error } = await supabase.from("organizers").insert({ ...fields, slug: slugify(name) || "organisator", status: "approved" });
    if (error) return { error: error.code === "23505" ? "Er bestaat al een organisator met deze naam." : dbError(error), attempt };
  }
  publicDataChanged("organizers");
  return { ok: "Opgeslagen.", attempt };
}

export async function deleteOrganizer(_: ActionResult, f: FormData): Promise<ActionResult> {
  const supabase = await admin();
  const { error } = await supabase.from("organizers").delete().eq("id", id(f));
  if (error) return { error: error.code === "23503" ? "Deze organisator heeft nog events. Verwijder of verplaats die eerst." : dbError(error) };
  publicDataChanged("organizers");
  return { ok: "Verwijderd." };
}

// ---------- users ----------
export async function setUserRole(_: ActionResult, f: FormData): Promise<ActionResult> {
  const supabase = await admin();
  const role = text(f, "role");
  if (!["user", "organizer", "admin"].includes(role)) return { error: "Onbekende rol." };
  const { error } = await supabase.rpc("set_user_role", { target: id(f), new_role: role });
  if (error) return { error: dbError(error) };
  refresh();
  return { ok: "Rol aangepast." };
}

// ---------- artists ----------
/** Makes "@naam", "instagram.com/naam?hl=nl" … into the clean profile link, or undefined when it is not one. */
function platformLink(platform: Platform, value: string): string | null | undefined {
  let v = value.trim();
  if (!v) return null;
  const handle = v.replace(/^@/, "");
  const social = platform === "instagram" || platform === "tiktok";
  if (/^@?[A-Za-z0-9._-]+$/.test(v) && (social || !v.includes("."))) {
    if (platform === "instagram") v = `https://www.instagram.com/${handle}`;
    else if (platform === "tiktok") v = `https://www.tiktok.com/@${handle}`;
    else if (platform === "soundcloud") v = `https://soundcloud.com/${handle}`;
  }
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  if (platform !== "website") {
    v = v.replace(/^http:/i, "https:").replace(/[?#].*$/, "").replace(/\/+$/, "");
    if (platform === "spotify") v = v.replace(/\/intl-[a-z-]+\//i, "/");
  }
  return validLink(platform, v);
}

export async function saveArtist(state: ActionResult, f: FormData): Promise<ActionResult> {
  const attempt = (state.attempt ?? 0) + 1;
  const supabase = await admin();
  const name = text(f, "name", 120);
  if (name.length < 1 || !slugify(name)) return { error: "Geef een naam.", attempt };
  const country = toCountryCode(text(f, "country", 60));
  if (country === undefined) return { error: "Dat land herken ik niet. Schrijf bv. België of BE.", attempt };
  const fields: Record<string, unknown> = {
    name,
    real_name: text(f, "real_name", 120) || null,
    city: text(f, "city", 60) || null,
    country,
    origin: text(f, "origin", 120) || null,
    artist_types: ARTIST_TYPES.map((t) => t.value).filter((t) => f.getAll("artist_types").includes(t)),
    bio: text(f, "bio", 5000) || null,
    photo_url: text(f, "photo_url") || null,
    photo_credit: text(f, "photo_credit", 300) || null,
    photo_source_url: link(text(f, "photo_source_url")),
    verification_status: toVerification(text(f, "verification_status")),
  };
  if (fields.photo_source_url === undefined) return { error: "De bron van de foto is geen geldige link.", attempt };
  for (const p of PLATFORMS) {
    const v = platformLink(p.key, text(f, p.column));
    if (v === undefined) return { error: `De ${p.label}-link klopt niet. Voorbeeld: ${p.example}`, attempt };
    fields[p.column] = v;
  }
  if (f.get("checked_today")) fields.last_verified_at = new Date().toISOString();
  // Extra links, one per line: "https://…" or "Label https://…".
  const otherLinks = [];
  for (const line of text(f, "other_links", 2000).split(/\r?\n/)) {
    const m = line.trim().match(/^(.*?)\s*(https?:\/\/\S+)$/i);
    if (!line.trim()) continue;
    if (!m) return { error: `Deze link klopt niet: ${line.trim().slice(0, 60)}`, attempt };
    otherLinks.push({ label: m[1].replace(/[:\-–]\s*$/, "").trim() || new URL(m[2]).hostname.replace(/^www\./, ""), url: m[2] });
  }
  fields.other_links = otherLinks.slice(0, 10);
  const slugs = f.getAll("genres").map(String);
  const { data: genreRows } = await supabase.from("genres").select("id, slug").in("slug", slugs.length ? slugs : ["-"]);
  const primarySlug = text(f, "primary_genre", 80);
  fields.primary_genre_id = genreRows?.find((g) => g.slug === primarySlug)?.id ?? null;
  let artistId = id(f);
  if (artistId) {
    const { error } = await supabase.from("artists").update(fields).eq("id", artistId);
    if (error) return { error: dbError(error), attempt };
  } else {
    const { data, error } = await supabase.from("artists").insert({ ...fields, slug: slugify(name) }).select("id").single();
    if (error) return { error: error.code === "23505" ? "Deze DJ bestaat al." : dbError(error), attempt };
    artistId = data.id;
  }
  await supabase.from("artist_genres").delete().eq("artist_id", artistId);
  if (genreRows?.length) await supabase.from("artist_genres").insert(genreRows.map((g) => ({ artist_id: artistId, genre_id: g.id })));
  publicDataChanged("artists");
  return { ok: "Opgeslagen.", attempt };
}

export async function deleteArtist(f: FormData) {
  const supabase = await admin();
  await supabase.from("artists").delete().eq("id", id(f));
  publicDataChanged("artists");
}

// ---------- genres ----------
export async function saveGenre(state: ActionResult, f: FormData): Promise<ActionResult> {
  const attempt = (state.attempt ?? 0) + 1;
  const supabase = await admin();
  const name = text(f, "name", 40);
  const sort = Number(text(f, "sort_order") || 0);
  if (!name || !slugify(name)) return { error: "Geef een naam.", attempt };
  const group_name = text(f, "group_name", 40) || null;
  const genreId = id(f);
  const { error } = genreId
    ? await supabase.from("genres").update({ name, group_name, sort_order: Number.isFinite(sort) ? sort : 0 }).eq("id", Number(genreId))
    : await supabase.from("genres").insert({ name, group_name, slug: slugify(name), sort_order: Number.isFinite(sort) ? sort : 0 });
  if (error) return { error: error.code === "23505" ? "Dit genre bestaat al." : dbError(error), attempt };
  publicDataChanged("genres", "artists");
  return { ok: "Opgeslagen.", attempt };
}

export async function deleteGenre(f: FormData) {
  const supabase = await admin();
  await supabase.from("genres").delete().eq("id", Number(id(f)));
  publicDataChanged("genres", "artists");
}

export async function saveGenreGroup(state: ActionResult, f: FormData): Promise<ActionResult> {
  const attempt = (state.attempt ?? 0) + 1;
  const supabase = await admin();
  const name = text(f, "name", 40);
  const sort = Number(text(f, "sort_order") || 0);
  if (!name) return { error: "Geef een naam.", attempt };
  const groupId = id(f);
  const row = { name, sort_order: Number.isFinite(sort) ? sort : 0 };
  const { error } = groupId
    ? await supabase.from("genre_groups").update(row).eq("id", Number(groupId))
    : await supabase.from("genre_groups").insert(row);
  if (error) return { error: error.code === "23505" ? "Deze categorie bestaat al." : dbError(error), attempt };
  publicDataChanged("genres", "artists");
  return { ok: "Opgeslagen.", attempt };
}

/** Removes a category; its genres move to the category chosen in the form. */
export async function deleteGenreGroup(state: ActionResult, f: FormData): Promise<ActionResult> {
  const attempt = (state.attempt ?? 0) + 1;
  const supabase = await admin();
  const name = text(f, "name", 40);
  const moveTo = text(f, "move_to", 40) || null;
  if (moveTo === name) return { error: "Kies een andere categorie voor de genres.", attempt };
  const moved = await supabase.from("genres").update({ group_name: moveTo }).eq("group_name", name);
  if (moved.error) return { error: dbError(moved.error), attempt };
  const { error } = await supabase.from("genre_groups").delete().eq("id", Number(id(f)));
  if (error) return { error: dbError(error), attempt };
  publicDataChanged("genres", "artists");
  return { ok: "Verwijderd.", attempt };
}

// ---------- import sources ----------
const PROVINCE_FOR_CITY: Record<string, string> = { Antwerpen: "Antwerpen", Gent: "Oost-Vlaanderen", Brussel: "Brussel" };

export async function saveImportSource(state: ActionResult, f: FormData): Promise<ActionResult> {
  const attempt = (state.attempt ?? 0) + 1;
  const supabase = await admin();
  const name = text(f, "name", 120);
  const url = text(f, "url", 500);
  const city = text(f, "city", 60);
  if (!name) return { error: "Geef een naam.", attempt };
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) throw new Error();
  } catch {
    return { error: "Geef het volledige adres van de agendapagina, beginnend met https://", attempt };
  }
  const genres = f.getAll("genres").map(String).filter(Boolean);
  const row = {
    name,
    url,
    organizer_name: text(f, "organizer_name", 120) || null,
    venue: text(f, "venue", 120) || null,
    city: city || null,
    province: PROVINCE_FOR_CITY[city] ?? null,
    genres,
  };
  const sourceId = id(f);
  const { error } = sourceId
    ? await supabase.from("import_sources").update(row).eq("id", sourceId)
    : await supabase.from("import_sources").insert(row);
  if (error) return { error: error.code === "23505" ? "Deze naam of dit adres staat al in de lijst." : dbError(error), attempt };
  refresh();
  return { ok: sourceId ? "Opgeslagen." : "Toegevoegd. Vannacht wordt deze bron voor het eerst gelezen.", attempt };
}

export async function toggleImportSource(f: FormData) {
  const supabase = await admin();
  await supabase.from("import_sources").update({ active: f.get("active") === "true" }).eq("id", id(f));
  refresh();
}

export async function deleteImportSource(f: FormData) {
  const supabase = await admin();
  await supabase.from("import_sources").delete().eq("id", id(f));
  refresh();
}

export async function approveAllImports(): Promise<ActionResult> {
  const supabase = await admin();
  const { data, error } = await supabase.rpc("admin_approve_imports");
  if (error) return { error: dbError(error) };
  publicDataChanged("artists", "organizers");
  const n = Number(data ?? 0);
  return { ok: n ? `${n} events goedgekeurd en online gezet.` : "Er was niets zonder mogelijke dubbel om goed te keuren." };
}
