import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { PageLoader } from "@/components/ui/logo-loader";
import { LoginRequired, PageHeader } from "@/components/sections/page-header";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { StatusTag } from "@/components/ui/status-tag";
import { FormMessage } from "@/components/auth/ui";
import { OrganizerForm } from "@/components/organizers/organizer-form";
import { getViewer } from "@/lib/auth/server";
import { createSessionClient } from "@/lib/supabase/server";
import { updateOrganizerProfile, withdrawSubmission } from "@/lib/actions/submissions";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Mijn events", robots: { index: false } };

const NOTICES: Record<string, string> = {
  ingediend: "Bedankt! Je event is ingediend. We kijken het zo snel mogelijk na.",
  gewijzigd: "Bedankt! Je wijziging is doorgegeven en wordt nagekeken.",
  aanvraag: "Bedankt! Je aanvraag als organisator is verstuurd. We laten het hier weten zodra ze goedgekeurd is.",
};

export default function MyEventsPage({ searchParams }: PageProps<"/mijn-events">) {
  return (
    <Container className="max-w-4xl py-10 sm:py-14">
      <PageHeader eyebrow="Jouw Rave" title="Mijn events" intro="Je ingediende events, hun status en je organisatorprofiel.">
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href="/event-toevoegen">Event toevoegen</ButtonLink>
        </div>
      </PageHeader>
      <Suspense fallback={<PageLoader minHeight="40vh" />}>
        <MyEvents searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

type Submission = {
  id: string;
  status: string;
  created_at: string;
  review_note: string | null;
  payload: { name?: string; starts_at?: string; city?: string };
  target_event_id: string | null;
  event: { slug: string; status: string } | null;
};

type Org = {
  id: string;
  slug: string;
  name: string;
  status: string;
  description: string | null;
  logo_url: string | null;
  website_url: string | null;
  instagram: string | null;
  facebook: string | null;
  other_links: { url: string }[] | null;
};

async function MyEvents({ searchParams }: { searchParams: PageProps<"/mijn-events">["searchParams"] }) {
  const params = await searchParams;
  const notice = Object.keys(NOTICES).find((k) => params[k]);
  const viewer = await getViewer();
  if (!viewer) return <LoginRequired next="/mijn-events" text="Log in om je ingediende events te zien." />;

  const supabase = await createSessionClient();
  const [{ data: subs }, { data: orgs }] = await Promise.all([
    supabase
      .from("event_submissions")
      .select("id, status, created_at, review_note, payload, target_event_id, event:events!event_submissions_event_id_fkey ( slug, status )")
      .eq("submitted_by", viewer.id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("organizers")
      .select("id, slug, name, status, description, logo_url, website_url, instagram, facebook, other_links")
      .eq("owner_id", viewer.id)
      .order("created_at"),
  ]);
  const approved = ((orgs ?? []) as Org[]).filter((o) => o.status === "approved");
  const { data: events } = approved.length
    ? await supabase
        .from("events")
        .select("id, slug, name, starts_at, status, organizer_id")
        .in("organizer_id", approved.map((o) => o.id))
        .order("starts_at", { ascending: false })
        .limit(200)
    : { data: [] };
  const submissions = (subs ?? []) as unknown as Submission[];

  return (
    <div className="flex flex-col gap-10">
      {notice && <FormMessage tone="success">{NOTICES[notice]}</FormMessage>}

      <section>
        <h2 className="text-2xl font-semibold tracking-tight">Ingediende events</h2>
        {submissions.length === 0 ? (
          <p className="mt-3 text-silver">
            Je hebt nog geen events ingediend.{" "}
            <Link href="/event-toevoegen" className="text-lime hover:underline">
              Voeg je eerste event toe
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {submissions.map((s) => (
              <li key={s.id} className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {s.payload.name ?? "Event"}
                    {s.target_event_id && <span className="text-xs font-normal text-silver">(wijziging)</span>}
                  </p>
                  <p className="text-sm text-silver">
                    {s.payload.starts_at ? formatDateTime(s.payload.starts_at) : ""}
                    {s.payload.city ? ` · ${s.payload.city}` : ""} · ingediend op {formatDateTime(s.created_at)}
                  </p>
                  {s.review_note && <p className="mt-1 text-sm">Opmerking: {s.review_note}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <StatusTag status={s.status} />
                  {s.status === "approved" && s.event?.status === "published" && (
                    <Link href={`/events/${s.event.slug}`} className="text-sm text-lime hover:underline">
                      Bekijken
                    </Link>
                  )}
                  {s.status === "pending" && (
                    <form action={withdrawSubmission}>
                      <input type="hidden" name="id" value={s.id} />
                      <button type="submit" className={buttonClasses({ variant: "ghost", size: "sm" })}>
                        Intrekken
                      </button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-2xl font-semibold tracking-tight">Organisator</h2>
        {!orgs?.length ? (
          <div className="mt-3 rounded-lg border border-line bg-surface p-5">
            <p className="text-silver">Organiseer je zelf events? Vraag een gratis organisatorprofiel aan: je krijgt een eigen pagina en kan je events indienen.</p>
            <ButtonLink href="/organisator-worden" variant="outline" className="mt-4">
              Organisator worden
            </ButtonLink>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-6">
            {(orgs as Org[]).map((o) => {
              const own = (events ?? []).filter((e) => e.organizer_id === o.id);
              return (
                <div key={o.id} className="rounded-lg border border-line bg-surface p-5 sm:p-6">
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-xl font-semibold">{o.name}</p>
                    <StatusTag status={o.status} />
                    {o.status === "approved" && (
                      <Link href={`/organisatoren/${o.slug}`} className="ml-auto text-sm text-lime hover:underline">
                        Bekijk je pagina
                      </Link>
                    )}
                  </div>
                  {o.status === "pending" && <p className="mt-2 text-sm text-silver">Je aanvraag wordt nagekeken. Na goedkeuring kan je events indienen.</p>}
                  {o.status === "rejected" && <p className="mt-2 text-sm text-silver">Deze aanvraag werd niet goedgekeurd. Neem contact op als je denkt dat dit een vergissing is.</p>}

                  {o.status === "approved" && (
                    <>
                      <h3 className="mt-6 text-lg font-semibold">Jullie events</h3>
                      {own.length === 0 ? (
                        <p className="mt-2 text-sm text-silver">Nog geen events. Ingediende events verschijnen hier na goedkeuring.</p>
                      ) : (
                        <ul className="mt-3 divide-y divide-line">
                          {own.map((e) => (
                            <li key={e.id} className="flex flex-wrap items-center gap-3 py-3">
                              <span className="min-w-0 flex-1">
                                <span className="block font-medium">{e.name}</span>
                                <span className="text-sm text-silver">{formatDateTime(e.starts_at)}</span>
                              </span>
                              <StatusTag status={e.status} />
                              {e.status === "published" && (
                                <Link href={`/events/${e.slug}`} className="text-sm text-silver hover:text-white">
                                  Bekijken
                                </Link>
                              )}
                              {Date.parse(e.starts_at) > Date.now() - 86_400_000 && (
                                <Link href={`/event-toevoegen?wijzig=${e.slug}`} className="text-sm text-lime hover:underline">
                                  Wijziging doorgeven
                                </Link>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}

                  <details className="mt-6 border-t border-line pt-4">
                    <summary className="cursor-pointer font-medium text-lime">Profiel bewerken</summary>
                    <div className="mt-5">
                      <OrganizerForm
                        action={updateOrganizerProfile}
                        submitLabel="Profiel opslaan"
                        logoFolder={o.status === "approved" ? `organizers/${o.id}` : undefined}
                        initial={{
                          id: o.id,
                          name: o.name,
                          description: o.description ?? "",
                          website_url: o.website_url ?? "",
                          instagram: o.instagram ?? "",
                          facebook: o.facebook ?? "",
                          other_links: (o.other_links ?? []).map((l) => l.url).join(" "),
                          logo_url: o.logo_url ?? "",
                        }}
                      />
                    </div>
                  </details>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
