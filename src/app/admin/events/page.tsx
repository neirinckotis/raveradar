import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, Empty, NoAccess } from "@/components/admin/admin-page";
import { ConfirmSubmit } from "@/components/admin/action-form";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { StatusTag } from "@/components/ui/status-tag";
import { Tag } from "@/components/ui/tag";
import { FormMessage } from "@/components/auth/ui";
import { getAdmin } from "@/lib/auth/server";
import { deleteEvent, setEventStatus, setFeatured } from "@/lib/actions/admin";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Events" };

export default function AdminEventsPage({ searchParams }: PageProps<"/admin/events">) {
  return (
    <AdminPage
      title="Events"
      intro="Alle events, ook offline en voorbij. Uitlichten zet een event bovenaan de feed."
      actions={<ButtonLink href="/admin/events/nieuw">Nieuw event</ButtonLink>}
    >
      <EventList searchParams={searchParams} />
    </AdminPage>
  );
}

const FILTERS = [
  { value: "komend", label: "Komend" },
  { value: "voorbij", label: "Voorbij" },
  { value: "offline", label: "Offline" },
  { value: "uitgelicht", label: "Uitgelicht" },
  { value: "demo", label: "Demo" },
  { value: "alles", label: "Alles" },
];

type Row = {
  id: string;
  slug: string;
  name: string;
  starts_at: string;
  status: string;
  featured: boolean;
  is_demo: boolean;
  source: string;
  location: { name: string; city: string } | null;
  organizer: { name: string } | null;
};

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

const SOURCE: Record<string, string> = { manual: "beheer", submission: "inzending" };

async function EventList({ searchParams }: { searchParams: PageProps<"/admin/events">["searchParams"] }) {
  const admin = await getAdmin();
  if (!admin) return <NoAccess />;
  const params = await searchParams;
  const filter = FILTERS.some((f) => f.value === params.filter) ? String(params.filter) : "komend";
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const saved = typeof params.opgeslagen === "string";

  const now = hoursAgo(12);
  let query = admin.supabase
    .from("events")
    .select("id, slug, name, starts_at, status, featured, is_demo, source, location:locations ( name, city ), organizer:organizers ( name )");
  if (filter === "komend") query = query.gte("starts_at", now).order("starts_at");
  else if (filter === "voorbij") query = query.lt("starts_at", now).order("starts_at", { ascending: false });
  else if (filter === "offline") query = query.in("status", ["draft", "cancelled", "rejected", "pending"]).order("starts_at", { ascending: false });
  else if (filter === "uitgelicht") query = query.eq("featured", true).order("starts_at", { ascending: false });
  else if (filter === "demo") query = query.eq("is_demo", true).order("starts_at");
  else query = query.order("starts_at", { ascending: false });
  if (q) query = query.ilike("name", `%${q.replace(/[%_]/g, "")}%`);
  const { data, error } = await query.limit(300);
  if (error) return <p className="text-danger">Laden lukte niet: {error.message}</p>;
  const rows = data as unknown as Row[];

  return (
    <>
      {saved && (
        <div className="mb-6">
          <FormMessage tone="success">Het event is opgeslagen.</FormMessage>
        </div>
      )}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Link
              key={f.value}
              href={`/admin/events?filter=${f.value}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className={cn(
                "inline-flex h-10 items-center rounded-full border px-4 text-sm",
                f.value === filter ? "border-lime bg-lime text-midnight" : "border-line-strong text-silver hover:text-white",
              )}
            >
              {f.label}
            </Link>
          ))}
        </div>
        <form className="flex gap-2 lg:ml-auto" action="/admin/events">
          <input type="hidden" name="filter" value={filter} />
          <input
            name="q"
            defaultValue={q}
            placeholder="Zoek op naam"
            className="h-10 w-56 rounded-md border border-line-strong bg-surface px-3 text-sm focus:border-lime focus:outline-none"
          />
          <button className={buttonClasses({ variant: "outline", size: "sm", className: "h-10" })}>Zoeken</button>
        </form>
      </div>

      {rows.length === 0 ? (
        <Empty>Geen events gevonden.</Empty>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
          {rows.map((e) => (
            <li key={e.id} className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusTag status={e.status} />
                  {e.featured && <Tag tone="accent">Uitgelicht</Tag>}
                  {e.is_demo && <Tag tone="demo">DEMO</Tag>}
                  <span className="text-xs text-silver">via {SOURCE[e.source] ?? e.source}</span>
                </div>
                <p className="mt-1.5 font-semibold">
                  {e.status === "published" ? (
                    <Link href={`/events/${e.slug}`} className="hover:text-lime">
                      {e.name}
                    </Link>
                  ) : (
                    e.name
                  )}
                </p>
                <p className="text-sm text-silver">
                  {formatDateTime(e.starts_at)} · {e.location?.name}, {e.location?.city} · {e.organizer?.name}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <Link href={`/admin/events/bewerken?id=${e.id}`} className={buttonClasses({ variant: "outline", size: "sm" })}>
                  Bewerken
                </Link>
                <form action={setFeatured}>
                  <input type="hidden" name="id" value={e.id} />
                  <input type="hidden" name="featured" value={e.featured ? "0" : "1"} />
                  <button className={buttonClasses({ variant: "ghost", size: "sm" })}>{e.featured ? "Niet meer uitlichten" : "Uitlichten"}</button>
                </form>
                <form action={setEventStatus}>
                  <input type="hidden" name="id" value={e.id} />
                  {e.status === "published" ? (
                    <button name="status" value="draft" className={buttonClasses({ variant: "ghost", size: "sm" })}>
                      Offline halen
                    </button>
                  ) : (
                    <button name="status" value="published" className={buttonClasses({ variant: "ghost", size: "sm" })}>
                      Online zetten
                    </button>
                  )}
                  {e.status !== "cancelled" && (
                    <button name="status" value="cancelled" className={buttonClasses({ variant: "ghost", size: "sm" })}>
                      Geannuleerd
                    </button>
                  )}
                </form>
                <form action={deleteEvent}>
                  <input type="hidden" name="id" value={e.id} />
                  <ConfirmSubmit>Verwijderen</ConfirmSubmit>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
