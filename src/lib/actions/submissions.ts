"use server";

import { redirect } from "next/navigation";
import { refresh, updateTag } from "next/cache";
import { createSessionClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/auth/server";
import { getGenres } from "@/lib/genres/queries";
import { parseEventForm } from "@/lib/submissions/payload";
import { slugify } from "@/lib/taxonomy";
import type { EventFormState } from "@/components/submissions/event-form";

const next = (s: EventFormState) => (s.attempt ?? 0) + 1;

/** A visitor sends in an event (or a change to their own event) for review. */
export async function submitEvent(state: EventFormState, form: FormData): Promise<EventFormState> {
  const viewer = await getViewer();
  if (!viewer) return { errors: { form: "Je bent niet meer ingelogd. Log opnieuw in en probeer het nog eens." }, attempt: next(state) };

  const genres = (await getGenres()).map((g) => g.slug);
  const parsed = parseEventForm(form, genres);
  if (!parsed.ok) return { errors: parsed.errors, values: parsed.values, attempt: next(state) };

  const target = String(form.get("target_event_id") ?? "") || null;
  const supabase = await createSessionClient();
  // Only approved organizers submit, always for one of their own organizers (the database checks this too).
  const { data: own } = await supabase.from("organizers").select("id").eq("owner_id", viewer.id).eq("status", "approved");
  if (!parsed.organizerId || !own?.some((o) => o.id === parsed.organizerId)) {
    return { errors: { form: "Enkel goedgekeurde organisatoren kunnen events indienen." }, values: parsed.values, attempt: next(state) };
  }
  const { error } = await supabase.from("event_submissions").insert({
    submitted_by: viewer.id,
    organizer_id: parsed.organizerId,
    target_event_id: target,
    payload: parsed.payload,
  });
  if (error) {
    console.error("[raves.be] submitEvent", error.message);
    return { errors: { form: "Versturen lukte niet. Probeer het later opnieuw." }, values: parsed.values, attempt: next(state) };
  }
  redirect(target ? "/mijn-events?gewijzigd=1" : "/mijn-events?ingediend=1");
}

/** Withdraw your own submission while it is still waiting for review. */
export async function withdrawSubmission(form: FormData) {
  const id = String(form.get("id") ?? "");
  const supabase = await createSessionClient();
  await supabase.from("event_submissions").delete().eq("id", id).eq("status", "pending");
  refresh();
}

export type OrganizerFormState = { error?: string; ok?: string; attempt?: number };

function url(value: FormDataEntryValue | null, host?: string) {
  let v = String(value ?? "").trim().slice(0, 500);
  if (!v) return null;
  if (host && /^@?[A-Za-z0-9._-]+$/.test(v) && !v.includes(".")) v = `https://www.${host}/${v.replace(/^@/, "")}`;
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  try {
    return new URL(v).hostname.includes(".") ? v : undefined;
  } catch {
    return undefined;
  }
}

function organizerFields(form: FormData) {
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const description = String(form.get("description") ?? "").trim().slice(0, 5000) || null;
  const website_url = url(form.get("website_url"));
  const instagram = url(form.get("instagram"), "instagram.com");
  const facebook = url(form.get("facebook"), "facebook.com");
  const other = String(form.get("other_links") ?? "")
    .split(/\s+/)
    .map((l) => url(l))
    .filter((l): l is string => Boolean(l))
    .slice(0, 6)
    .map((u) => ({ url: u }));
  if (name.length < 2) return { error: "Geef de naam van je organisatie of collectief." };
  if (website_url === undefined || instagram === undefined || facebook === undefined) return { error: "Een van de links klopt niet. Kijk ze even na." };
  return { fields: { name, description, website_url, instagram, facebook, other_links: other } };
}

/** Ask to become an organizer: creates a pending organizer owned by you. */
export async function requestOrganizer(state: OrganizerFormState, form: FormData): Promise<OrganizerFormState> {
  const attempt = (state.attempt ?? 0) + 1;
  const viewer = await getViewer();
  if (!viewer) return { error: "Je bent niet meer ingelogd. Log opnieuw in.", attempt };
  const parsed = organizerFields(form);
  if (!parsed.fields) return { error: parsed.error, attempt };

  const supabase = await createSessionClient();
  const base = slugify(parsed.fields.name) || "organisator";
  for (let i = 1; i <= 6; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const { error } = await supabase.from("organizers").insert({ ...parsed.fields, slug, owner_id: viewer.id, status: "pending" });
    if (!error) redirect("/mijn-events?aanvraag=1");
    if (error.code !== "23505") {
      console.error("[raves.be] requestOrganizer", error.message);
      break;
    }
  }
  return { error: "Je aanvraag kon niet verstuurd worden. Probeer het later opnieuw.", attempt };
}

/** Owner edits the public profile of their organizer. */
export async function updateOrganizerProfile(state: OrganizerFormState, form: FormData): Promise<OrganizerFormState> {
  const attempt = (state.attempt ?? 0) + 1;
  const parsed = organizerFields(form);
  if (!parsed.fields) return { error: parsed.error, attempt };
  // The logo field only exists once the organizer is approved.
  const logo = form.has("logo_url") ? { logo_url: String(form.get("logo_url")).trim() || null } : {};
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from("organizers")
    .update({ ...parsed.fields, ...logo })
    .eq("id", String(form.get("id") ?? ""))
    .select("slug");
  if (error || !data?.length) return { error: "Opslaan lukte niet. Probeer het opnieuw.", attempt };
  updateTag("organizers");
  updateTag("events");
  return { ok: "Je organisatorprofiel is opgeslagen.", attempt };
}
