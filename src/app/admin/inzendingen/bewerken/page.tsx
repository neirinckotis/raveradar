import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, NoAccess } from "@/components/admin/admin-page";
import { EventForm } from "@/components/submissions/event-form";
import { getAdmin } from "@/lib/auth/server";
import { getGenres } from "@/lib/genres/queries";
import { saveSubmission } from "@/lib/actions/admin";
import { payloadToForm, type EventPayload } from "@/lib/submissions/payload";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Inzending aanpassen" };

export default function EditSubmissionPage({ searchParams }: PageProps<"/admin/inzendingen/bewerken">) {
  return (
    <AdminPage title="Inzending aanpassen" intro="Verbeter wat nodig is en zet het event meteen online, of bewaar je wijzigingen en keur later goed.">
      <EditSubmission searchParams={searchParams} />
    </AdminPage>
  );
}

type Row = {
  id: string;
  status: string;
  created_at: string;
  updated_at: string;
  source: string;
  source_url: string | null;
  organizer_id: string | null;
  payload: EventPayload;
  import_source: { name: string } | null;
  submitter: { display_name: string | null } | null;
};

async function EditSubmission({ searchParams }: { searchParams: PageProps<"/admin/inzendingen/bewerken">["searchParams"] }) {
  const admin = await getAdmin();
  if (!admin) return <NoAccess />;
  const id = String((await searchParams).id ?? "");
  const back = (
    <Link href="/admin/inzendingen" className="text-sm text-lime hover:underline">
      Terug naar Inzendingen
    </Link>
  );
  if (!/^[0-9a-f-]{36}$/.test(id)) return <p className="text-silver">Inzending niet gevonden. {back}</p>;

  const [genres, { data: orgs }, { data }] = await Promise.all([
    getGenres(),
    admin.supabase.from("organizers").select("id, name").order("name"),
    admin.supabase
      .from("event_submissions")
      .select(
        `id, status, created_at, updated_at, source, source_url, organizer_id, payload,
         import_source:import_sources ( name ),
         submitter:profiles!event_submissions_submitted_by_fkey ( display_name )`,
      )
      .eq("id", id)
      .maybeSingle(),
  ]);
  const sub = data as unknown as Row | null;
  if (!sub) return <p className="text-silver">Inzending niet gevonden. {back}</p>;
  if (sub.status === "approved") return <p className="text-silver">Deze inzending is al goedgekeurd. {back}</p>;
  const rejected = sub.status === "rejected";

  return (
    <div className="max-w-3xl">
      <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-silver">
        {back}
        {rejected && <span className="text-amber-200">Deze inzending werd afgewezen. Je kan ze hier alsnog aanpassen en goedkeuren.</span>}
        <span>
          {sub.source === "import" ? (
            <>
              Automatisch geïmporteerd {formatDateTime(sub.created_at)} van {sub.import_source?.name ?? "een website"}
              {sub.source_url && (
                <>
                  {" "}
                  (
                  <a href={sub.source_url} target="_blank" rel="noopener noreferrer nofollow" className="underline">
                    bekijk de bron
                  </a>
                  )
                </>
              )}
            </>
          ) : (
            <>
              Ingediend {formatDateTime(sub.created_at)} door {sub.submitter?.display_name ?? "onbekend"}
            </>
          )}
        </span>
      </div>
      <EventForm
        // A kept-alive earlier copy of this page would otherwise still show the old values.
        key={sub.updated_at}
        action={saveSubmission}
        initial={payloadToForm(sub.payload, sub.organizer_id ?? "")}
        genres={genres}
        organizers={orgs ?? []}
        allowOtherOrganizer
        uploadFolder={`events/${admin.viewer.id}`}
        submitLabel="Opslaan en goedkeuren"
        submitValue={{ name: "intent", value: "approve" }}
        secondarySubmit={{ label: rejected ? "Opslaan en terug naar Te keuren" : "Enkel opslaan", name: "intent", value: "save" }}
        hidden={{ submission_id: sub.id }}
      />
    </div>
  );
}
