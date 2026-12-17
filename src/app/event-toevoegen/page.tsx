import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { ButtonLink } from "@/components/ui/button";
import { PageLoader } from "@/components/ui/logo-loader";
import { LoginRequired, PageHeader } from "@/components/sections/page-header";
import { EventForm } from "@/components/submissions/event-form";
import { getViewer } from "@/lib/auth/server";
import { getGenres } from "@/lib/genres/queries";
import { createSessionClient } from "@/lib/supabase/server";
import { submitEvent } from "@/lib/actions/submissions";
import { EMPTY_FORM, payloadToForm, type EventPayload } from "@/lib/submissions/payload";
import { loadEventPayload } from "@/lib/submissions/load";

export const metadata: Metadata = {
  title: "Event toevoegen",
  description: "Organiseer je een elektronisch event in België? Voeg het gratis toe aan Raves.be.",
};

export default function AddEventPage({ searchParams }: PageProps<"/event-toevoegen">) {
  return (
    <Container className="max-w-3xl py-10 sm:py-14">
      <Suspense fallback={<PageLoader minHeight="50vh" />}>
        <AddEvent searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function AddEvent({ searchParams }: { searchParams: PageProps<"/event-toevoegen">["searchParams"] }) {
  const params = await searchParams;
  const changeSlug = typeof params.wijzig === "string" ? params.wijzig : null;
  const viewer = await getViewer();

  if (!viewer) {
    return (
      <>
        <PageHeader
          eyebrow="Voor organisatoren"
          title="Event toevoegen"
          intro="Zet je event gratis op Raves.be. We kijken elk event kort na voor het online komt."
        />
        <LoginRequired next={changeSlug ? `/event-toevoegen?wijzig=${changeSlug}` : "/event-toevoegen"} text="Events indienen kan met een goedgekeurd organisatorprofiel. Log in of maak eerst een gratis account." />
      </>
    );
  }

  const supabase = await createSessionClient();
  const [genres, { data: orgs }] = await Promise.all([
    getGenres(),
    supabase.from("organizers").select("id, name").eq("owner_id", viewer.id).eq("status", "approved").order("name"),
  ]);

  if (!orgs?.length) {
    const { data: pending } = await supabase.from("organizers").select("name").eq("owner_id", viewer.id).eq("status", "pending").limit(1);
    return (
      <>
        <PageHeader eyebrow="Voor organisatoren" title="Event toevoegen" />
        <div className="rounded-lg border border-line bg-surface p-6">
          {pending?.length ? (
            <>
              <p className="text-lg font-semibold">Je aanvraag voor {pending[0].name} wordt nagekeken</p>
              <p className="mt-1 text-silver">Zodra je organisatorprofiel goedgekeurd is, kan je hier events indienen.</p>
            </>
          ) : (
            <>
              <p className="text-lg font-semibold">Enkel voor organisatoren</p>
              <p className="mt-1 text-silver">
                Events indienen kan met een goedgekeurd organisatorprofiel. Vraag er gratis een aan; na goedkeuring kan je meteen je events toevoegen.
              </p>
              <ButtonLink href="/organisator-worden" className="mt-5">
                Organisator worden
              </ButtonLink>
            </>
          )}
        </div>
      </>
    );
  }

  // Change request for one of your own published events.
  let target: { id: string; payload: EventPayload; organizerId: string } | null = null;
  if (changeSlug) {
    target = await loadEventPayload(supabase, { slug: changeSlug });
    if (!target || !orgs?.some((o) => o.id === target!.organizerId)) {
      return (
        <>
          <PageHeader eyebrow="Wijziging" title="Event niet gevonden" intro="Je kan enkel events van je eigen organisatie aanpassen." />
          <Link href="/mijn-events" className="text-lime hover:underline">
            Naar mijn events
          </Link>
        </>
      );
    }
  }

  return (
    <>
      <PageHeader
        eyebrow={target ? "Wijziging doorgeven" : "Voor organisatoren"}
        title={target ? target.payload.name : "Event toevoegen"}
        intro={
          target
            ? "Pas aan wat er veranderd is. We kijken de wijziging na en zetten ze dan online."
            : "Vul de gegevens van je event in. Na een korte controle staat het op Raves.be. Je ziet de status bij Mijn events."
        }
      />
      <EventForm
        action={submitEvent}
        initial={target ? payloadToForm(target.payload, target.organizerId) : { ...EMPTY_FORM, organizer_id: orgs[0].id }}
        genres={genres}
        organizers={orgs ?? []}
        uploadFolder={`submissions/${viewer.id}`}
        submitLabel={target ? "Wijziging versturen" : "Event indienen"}
        hidden={target ? { target_event_id: target.id } : undefined}
        footnote="Door in te dienen bevestig je dat de info klopt en dat je de foto mag gebruiken."
      />
    </>
  );
}
