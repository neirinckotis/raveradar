import { formatSetTime } from "@/lib/events/set-times";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, Empty, NoAccess } from "@/components/admin/admin-page";
import { ActionForm, IconSubmit, Submit } from "@/components/admin/action-form";
import { SwapIcon } from "@/components/ui/icons";
import { StatusTag } from "@/components/ui/status-tag";
import { getAdmin } from "@/lib/auth/server";
import { getGenres } from "@/lib/genres/queries";
import { approveAllImports, reviewSubmission, swapSubmission } from "@/lib/actions/admin";
import type { EventPayload } from "@/lib/submissions/payload";
import { formatDateTime, formatPrice, formatTimeRange } from "@/lib/format";
import { cn } from "@/lib/cn";
import { buttonClasses } from "@/components/ui/button";

export const metadata: Metadata = { title: "Inzendingen" };

export default function SubmissionsPage({ searchParams }: PageProps<"/admin/inzendingen">) {
  return (
    <AdminPage
      title="Inzendingen"
      intro="Events die organisatoren instuurden of die automatisch van hun websites gehaald werden. Pas na goedkeuring staan ze online."
    >
      <Submissions searchParams={searchParams} />
    </AdminPage>
  );
}

type Row = {
  id: string;
  status: string;
  created_at: string;
  updated_at: string;
  review_note: string | null;
  source: string;
  source_url: string | null;
  import_source: { name: string } | null;
  payload: EventPayload & { admin_edited?: boolean; possible_duplicate?: boolean };
  target_event_id: string | null;
  submitter: { display_name: string | null } | null;
  organizer: { name: string; status: string } | null;
  target: { slug: string; name: string } | null;
  event: { slug: string; status: string } | null;
};

type Duplicate = { id: string; slug: string; name: string; starts_at: string; venue: string; city: string; status: string; score: number };

const TABS = [
  { value: "pending", label: "Te keuren" },
  { value: "approved", label: "Goedgekeurd" },
  { value: "rejected", label: "Afgewezen" },
];

async function Submissions({ searchParams }: { searchParams: PageProps<"/admin/inzendingen">["searchParams"] }) {
  const admin = await getAdmin();
  if (!admin) return <NoAccess />;
  const params = await searchParams;
  const status = TABS.some((t) => t.value === params.status) ? String(params.status) : "pending";

  const { data, error } = await admin.supabase
    .from("event_submissions")
    .select(
      `id, status, created_at, updated_at, review_note, source, source_url, payload, target_event_id,
       import_source:import_sources ( name ),
       submitter:profiles!event_submissions_submitted_by_fkey ( display_name ),
       organizer:organizers ( name, status ),
       target:events!event_submissions_target_event_id_fkey ( slug, name ),
       event:events!event_submissions_event_id_fkey ( slug, status )`,
    )
    .eq("status", status)
    .order("created_at", { ascending: status === "pending" })
    .limit(100);
  if (error) return <p className="text-danger">Laden lukte niet: {error.message}</p>;
  const rows = data as unknown as Row[];
  const genreNames = new Map((await getGenres()).map((g) => [g.slug, g.name]));

  // Look for events that already exist on the same night (for open and rejected submissions).
  const duplicates = new Map<string, Duplicate[]>();
  if (status !== "approved") {
    await Promise.all(
      rows.map(async (r) => {
        const { data: d } = await admin.supabase.rpc("find_event_duplicates", {
          p_name: r.payload.name,
          p_starts: r.payload.starts_at,
          p_venue: r.payload.venue,
          p_city: r.payload.city,
          p_exclude: r.target_event_id,
        });
        if (d?.length) duplicates.set(r.id, d as Duplicate[]);
      }),
    );
  }

  const notice = params.gewisseld
    ? "Gewisseld. Het event op de site toont nu de gegevens van deze inzending; de vorige inzending staat bij Afgewezen."
    : params.goedgekeurd
    ? "Aangepast, goedgekeurd en online gezet."
    : params.aangepast
      ? "Je wijzigingen zijn bewaard. De inzending staat nog bij Te keuren."
      : null;

  return (
    <>
      {notice && (
        <p role="status" className="mb-6 rounded-md border border-lime/40 bg-lime/10 px-4 py-3 text-sm text-lime">
          {notice}
        </p>
      )}
      <div className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={`/admin/inzendingen?status=${t.value}`}
            className={cn(
              "inline-flex h-10 items-center rounded-full border px-4 text-sm",
              t.value === status ? "border-lime bg-lime text-midnight" : "border-line-strong text-silver hover:text-white",
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {status === "pending" && rows.some((r) => r.source === "import") && (
        <ActionForm action={approveAllImports} className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface p-4 text-sm">
          <span className="flex-1 basis-64 text-silver">
            Keur in één keer alle geïmporteerde events goed waarvoor geen mogelijke dubbel gevonden werd. De rest blijft hier staan.
          </span>
          <Submit variant="outline">Alle imports zonder dubbel goedkeuren</Submit>
        </ActionForm>
      )}

      {rows.length === 0 ? (
        <Empty>{status === "pending" ? "Niets te keuren. Alles is bij!" : "Geen inzendingen."}</Empty>
      ) : (
        <ul className="flex flex-col gap-5">
          {rows.map((r) => {
            const p = r.payload;
            const dups = duplicates.get(r.id) ?? [];
            return (
              <li key={r.id} id={`inzending-${r.id}`} className="scroll-mt-24 rounded-lg border border-line bg-surface p-5 sm:p-6">
                <div className="flex flex-col gap-5 md:flex-row">
                  {p.cover_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.cover_url} alt="" className="aspect-[16/9] w-full self-start rounded-md object-cover md:w-64" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusTag status={r.status} />
                      {p.admin_edited && <span className="rounded-full border border-line-strong px-2 py-0.5 text-xs text-silver">Aangepast door beheer</span>}
                      {r.target && (
                        <span className="text-sm text-lime">
                          Wijziging voor{" "}
                          <Link href={`/events/${r.target.slug}`} className="underline">
                            {r.target.name}
                          </Link>
                        </span>
                      )}
                      <span className="text-xs text-silver">
                        {r.source === "import" ? (
                          <>
                            Automatisch geïmporteerd {formatDateTime(r.created_at)} van {r.import_source?.name ?? "een website"}
                            {r.source_url && (
                              <>
                                {" "}
                                (
                                <a href={r.source_url} target="_blank" rel="noopener noreferrer nofollow" className="underline">
                                  bekijk de bron
                                </a>
                                )
                              </>
                            )}
                          </>
                        ) : (
                          <>
                            Ingediend {formatDateTime(r.created_at)} door {r.submitter?.display_name ?? "onbekend"}
                          </>
                        )}
                      </span>
                    </div>
                    <h2 className="mt-2 text-2xl font-bold tracking-tight">{p.name}</h2>
                    <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-[8rem_1fr]">
                      <dt className="text-silver">Wanneer</dt>
                      <dd>
                        {formatDateTime(p.starts_at)} ({formatTimeRange(p.starts_at, p.ends_at ?? undefined)})
                      </dd>
                      <dt className="text-silver">Waar</dt>
                      <dd>
                        {p.venue}, {[p.street, [p.postal_code, p.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")} ({p.province})
                      </dd>
                      <dt className="text-silver">Soort</dt>
                      <dd>
                        {p.type}
                        {p.genres.length > 0 && ` · ${p.genres.map((g) => genreNames.get(g) ?? g).join(", ")}`}
                      </dd>
                      <dt className="text-silver">Organisator</dt>
                      <dd>
                        {r.organizer ? `${r.organizer.name} (eigen profiel)` : p.organizer_name ?? "–"}
                      </dd>
                      {p.lineup.length > 0 && (
                        <>
                          <dt className="text-silver">Line-up</dt>
                          <dd>{p.lineup.map((n, i) => (p.lineup_times?.[i] ? `${formatSetTime(p.lineup_times[i])} ${n}` : n)).join(", ")}</dd>
                        </>
                      )}
                      {(p.price_from != null || p.min_age != null) && (
                        <>
                          <dt className="text-silver">Prijs / leeftijd</dt>
                          <dd>
                            {p.price_from != null ? `vanaf ${formatPrice(p.price_from)}` : "prijs onbekend"}
                            {p.min_age != null && ` · ${p.min_age}+`}
                          </dd>
                        </>
                      )}
                      {[p.ticket_url, p.website_url, p.instagram, p.facebook].some(Boolean) && (
                        <>
                          <dt className="text-silver">Links</dt>
                          <dd className="flex flex-wrap gap-x-3">
                            {[
                              ["Tickets", p.ticket_url],
                              ["Website", p.website_url],
                              ["Instagram", p.instagram],
                              ["Facebook", p.facebook],
                            ].map(([label, href]) =>
                              href ? (
                                <a key={label} href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-lime underline">
                                  {label}
                                </a>
                              ) : null,
                            )}
                          </dd>
                        </>
                      )}
                    </dl>
                    {p.description && <p className="mt-3 line-clamp-6 whitespace-pre-line text-sm text-silver">{p.description}</p>}
                  </div>
                </div>

                {dups.length > 0 && (
                  <div className="mt-5 rounded-md border border-amber-300/40 bg-amber-300/10 p-4 text-sm">
                    <p className="font-semibold text-amber-200">Mogelijk dubbel. Deze events bestaan al op dezelfde avond:</p>
                    <ul className="mt-2 flex flex-col gap-2">
                      {dups.map((d) => (
                        <li key={d.id} className="flex items-center gap-3">
                          <ActionForm action={swapSubmission} className="flex flex-col">
                            <input type="hidden" name="id" value={r.id} />
                            <input type="hidden" name="target" value={d.id} />
                            <input type="hidden" name="back" value={r.status} />
                            <IconSubmit label={`Wissel: zet deze inzending online in de plaats van "${d.name}"`}>
                              <SwapIcon className="size-4" />
                            </IconSubmit>
                          </ActionForm>
                          <span className="min-w-0">
                            <Link href={`/admin/events/bewerken?id=${d.id}`} className="underline">
                              {d.name}
                            </Link>{" "}
                            · {d.venue}, {d.city} · {formatDateTime(d.starts_at)} · <StatusTag status={d.status} />
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-xs text-silver">
                      Staat er in deze inzending meer info? Klik op de pijltjes om ze te wisselen. Het event behoudt zijn pagina en link.
                    </p>
                  </div>
                )}

                {dups.length === 0 && p.possible_duplicate && r.status !== "approved" && (
                  <div className="mt-5 rounded-md border border-amber-300/40 bg-amber-300/10 p-4 text-sm">
                    <p className="font-semibold text-amber-200">Mogelijk dubbel</p>
                    <p className="mt-1 text-silver">
                      Dit event leek bij het importeren op een ander event of een andere inzending van dezelfde avond. Kijk even na of het er niet al
                      staat.
                    </p>
                  </div>
                )}

                {r.status === "rejected" ? (
                  <ActionForm action={reviewSubmission} className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-5">
                    <input type="hidden" name="id" value={r.id} />
                    <span className="min-w-0 flex-1 basis-64 text-sm text-silver">
                      {r.review_note ? `Opmerking: ${r.review_note}` : "Afgewezen."}
                    </span>
                    <Submit name="decision" value="approve">
                      Toch goedkeuren
                    </Submit>
                    <Link
                      href={`/admin/inzendingen/bewerken?id=${r.id}&v=${Date.parse(r.updated_at)}`}
                      prefetch={false}
                      className={buttonClasses({ variant: "secondary", size: "sm" })}
                    >
                      Aanpassen
                    </Link>
                  </ActionForm>
                ) : r.status === "pending" ? (
                  <ActionForm action={reviewSubmission} className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-5">
                    <input type="hidden" name="id" value={r.id} />
                    <input
                      name="note"
                      maxLength={500}
                      placeholder="Opmerking voor de indiener (optioneel)"
                      className="h-9 min-w-0 flex-1 basis-64 rounded-md border border-line-strong bg-midnight px-3 text-sm focus:border-lime focus:outline-none"
                    />
                    <Submit name="decision" value="approve">
                      Goedkeuren
                    </Submit>
                    {/* v: a new URL after every change, so the browser never reuses an older copy of the form. */}
                    <Link
                      href={`/admin/inzendingen/bewerken?id=${r.id}&v=${Date.parse(r.updated_at)}`}
                      prefetch={false}
                      className={buttonClasses({ variant: "secondary", size: "sm" })}
                    >
                      Aanpassen
                    </Link>
                    <Submit name="decision" value="reject" variant="outline">
                      Afwijzen
                    </Submit>
                  </ActionForm>
                ) : (
                  <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-5 text-sm text-silver">
                    {r.review_note && <span>Opmerking: {r.review_note}</span>}
                    {r.event && (
                      <Link href={`/events/${r.event.slug}`} className="text-lime underline">
                        Bekijk het event
                      </Link>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
