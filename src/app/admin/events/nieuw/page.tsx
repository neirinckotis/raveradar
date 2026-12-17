import type { Metadata } from "next";
import { AdminPage, NoAccess } from "@/components/admin/admin-page";
import { EventForm } from "@/components/submissions/event-form";
import { getAdmin } from "@/lib/auth/server";
import { getGenres } from "@/lib/genres/queries";
import { saveEvent } from "@/lib/actions/admin";
import { EMPTY_FORM } from "@/lib/submissions/payload";

export const metadata: Metadata = { title: "Nieuw event" };

export default function NewEventPage() {
  return (
    <AdminPage title="Nieuw event" intro="Events die je hier toevoegt staan meteen online.">
      <NewEvent />
    </AdminPage>
  );
}

async function NewEvent() {
  const admin = await getAdmin();
  if (!admin) return <NoAccess />;
  const [genres, { data: orgs }] = await Promise.all([
    getGenres(),
    admin.supabase.from("organizers").select("id, name").eq("status", "approved").order("name"),
  ]);
  return (
    <div className="max-w-3xl">
      <EventForm
        action={saveEvent}
        initial={EMPTY_FORM}
        genres={genres}
        organizers={orgs ?? []}
        allowOtherOrganizer
        uploadFolder={`events/${admin.viewer.id}`}
        submitLabel="Event opslaan en online zetten"
      />
    </div>
  );
}
