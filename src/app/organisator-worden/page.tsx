import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { PageLoader } from "@/components/ui/logo-loader";
import { LoginRequired, PageHeader } from "@/components/sections/page-header";
import { OrganizerForm } from "@/components/organizers/organizer-form";
import { ButtonLink } from "@/components/ui/button";
import { getViewer } from "@/lib/auth/server";
import { createSessionClient } from "@/lib/supabase/server";
import { requestOrganizer } from "@/lib/actions/submissions";

export const metadata: Metadata = {
  title: "Organisator worden",
  description: "Vraag een gratis organisatorprofiel aan op Raves.be en beheer je eigen events.",
};

export default function BecomeOrganizerPage() {
  return (
    <Container className="max-w-3xl py-10 sm:py-14">
      <PageHeader
        eyebrow="Voor organisatoren"
        title="Organisator worden"
        intro="Met een organisatorprofiel krijg je een eigen pagina met al je events, en dien je events sneller in. We keuren elke aanvraag even na."
      />
      <Suspense fallback={<PageLoader minHeight="40vh" />}>
        <Request />
      </Suspense>
    </Container>
  );
}

async function Request() {
  const viewer = await getViewer();
  if (!viewer) return <LoginRequired next="/organisator-worden" text="Maak eerst een gratis account. Daarna vraag je hier je organisatorprofiel aan." />;

  const supabase = await createSessionClient();
  const { data: pending } = await supabase.from("organizers").select("name").eq("owner_id", viewer.id).eq("status", "pending");
  if (pending?.length) {
    return (
      <div className="rounded-lg border border-line bg-surface p-6">
        <p className="text-lg font-semibold">Je aanvraag voor {pending[0].name} wordt nagekeken</p>
        <p className="mt-1 text-silver">Je hoeft niets te doen. Bij Mijn events zie je zodra ze goedgekeurd is. Je kan intussen al events indienen.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <ButtonLink href="/event-toevoegen">Event toevoegen</ButtonLink>
          <ButtonLink href="/mijn-events" variant="outline">
            Mijn events
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <section className="rounded-lg border border-line bg-surface p-5 sm:p-6">
      <OrganizerForm
        action={requestOrganizer}
        initial={{ name: "", description: "", website_url: "", instagram: "", facebook: "", other_links: "", logo_url: "" }}
        submitLabel="Aanvraag versturen"
      />
    </section>
  );
}
