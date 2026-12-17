import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, NoAccess } from "@/components/admin/admin-page";
import { EventForm } from "@/components/submissions/event-form";
import { StatusTag } from "@/components/ui/status-tag";
import { getAdmin } from "@/lib/auth/server";
import { getGenres } from "@/lib/genres/queries";
import { saveEvent } from "@/lib/actions/admin";
import { payloadToForm } from "@/lib/submissions/payload";
import { loadEventPayload } from "@/lib/submissions/load";

export const metadata: Metadata = { title: "Event bewerken" };

export default function EditEventPage({ searchParams }: PageProps<"/admin/events/bewerken">) {
  return (
    <AdminPage title="Event bewerken">
      <EditEvent searchParams={searchParams} />
    </AdminPage>
  );
}

async function EditEvent({ searchParams }: { searchParams: PageProps<"/admin/events/bewerken">["searchParams"] }) {
  const admin = await getAdmin();
  if (!admin) return <NoAccess />;
  const id = String((await searchParams).id ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return <p className="text-silver">Event niet gevonden.</p>;
  const [genres, { data: orgs }, event] = await Promise.all([
    getGenres(),
    admin.supabase.from("organizers").select("id, name").order("name"),
    loadEventPayload(admin.supabase, { id }),
  ]);
  if (!event) return <p className="text-silver">Event niet gevonden.</p>;
  return (
    <div className="max-w-3xl">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <StatusTag status={event.status} />
        {event.status === "published" && (
          <Link href={`/events/${event.slug}`} className="text-sm text-lime hover:underline">
            Bekijk op de site
          </Link>
        )}
        <span className="text-sm text-silver">Online zetten, uitlichten en verwijderen doe je in de lijst met events.</span>
      </div>
      <EventForm
        action={saveEvent}
        initial={payloadToForm(event.payload, event.organizerId)}
        genres={genres}
        organizers={orgs ?? []}
        allowOtherOrganizer
        uploadFolder={`events/${admin.viewer.id}`}
        submitLabel="Wijzigingen opslaan"
        hidden={{ target_event_id: event.id }}
      />
    </div>
  );
}
