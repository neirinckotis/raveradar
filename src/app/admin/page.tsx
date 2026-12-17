import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, NoAccess } from "@/components/admin/admin-page";
import { getAdmin } from "@/lib/auth/server";
import { formatDay } from "@/lib/format";

export const metadata: Metadata = { title: "Overzicht" };

type Stats = {
  upcoming_events: number;
  published_events: number;
  demo_events: number;
  featured_events: number;
  pending_submissions: number;
  pending_organizers: number;
  organizers: number;
  users: number;
  users_30d: number;
  artists: number;
  favorites: number;
  follows: number;
  views_7d: number;
  views_30d: number;
  submissions_30d: number;
  top_events: { slug: string; name: string; starts_at: string; views: number; saves: number }[];
  views_per_day: { day: string; views: number }[];
};

export default function AdminHome() {
  return (
    <AdminPage title="Overzicht" intro="Wat er te doen is en hoe Raves.be het doet.">
      <Overview />
    </AdminPage>
  );
}

function Stat({ label, value, sub, href, highlight }: { label: string; value: number; sub?: string; href?: string; highlight?: boolean }) {
  const body = (
    <>
      <span className="text-sm text-silver">{label}</span>
      <span className={highlight ? "text-4xl font-bold text-lime" : "text-4xl font-bold"}>{value.toLocaleString("nl-BE")}</span>
      {sub && <span className="text-xs text-silver">{sub}</span>}
    </>
  );
  const cls = "flex flex-col gap-1 rounded-lg border bg-surface p-5 " + (highlight ? "border-lime/50" : "border-line");
  return href ? (
    <Link href={href} className={cls + " hover:border-lime"}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

async function Overview() {
  const admin = await getAdmin();
  if (!admin) return <NoAccess />;
  const { data, error } = await admin.supabase.rpc("admin_stats");
  if (error) return <p className="text-danger">Statistieken laden lukte niet: {error.message}</p>;
  const s = data as Stats;
  const maxViews = Math.max(1, ...s.views_per_day.map((d) => d.views));

  return (
    <div className="flex flex-col gap-10">
      <section>
        <h2 className="mb-4 text-xl font-semibold">Te doen</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Inzendingen te keuren" value={s.pending_submissions} href="/admin/inzendingen" highlight={s.pending_submissions > 0} />
          <Stat label="Organisator-aanvragen" value={s.pending_organizers} href="/admin/organisatoren" highlight={s.pending_organizers > 0} />
          <Stat label="Uitgelichte events" value={s.featured_events} href="/admin/events?filter=uitgelicht" sub="komend en online" />
          <Stat label="Demo-events" value={s.demo_events} href="/admin/events?filter=demo" sub="fictief, met DEMO-label" />
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Statistieken</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Komende echte events" value={s.upcoming_events} sub={`${s.published_events} online in totaal`} href="/admin/events" />
          <Stat label="Gebruikers" value={s.users} sub={`${s.users_30d} nieuw in 30 dagen`} href="/admin/gebruikers" />
          <Stat label="Organisatoren" value={s.organizers} href="/admin/organisatoren" />
          <Stat label="DJ's" value={s.artists} href="/admin/djs" />
          <Stat label="Eventweergaven" value={s.views_7d} sub={`laatste 7 dagen · ${s.views_30d} in 30 dagen`} />
          <Stat label="Bewaarde events" value={s.favorites} sub="door ingelogde gebruikers" />
          <Stat label="Gevolgde DJ's" value={s.follows} sub="door ingelogde gebruikers" />
          <Stat label="Inzendingen" value={s.submissions_30d} sub="laatste 30 dagen" />
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-line bg-surface p-5">
          <h2 className="text-lg font-semibold">Weergaven per dag</h2>
          <p className="text-sm text-silver">Laatste 14 dagen</p>
          {s.views_per_day.length === 0 ? (
            <p className="mt-6 text-sm text-silver">Nog geen weergaven.</p>
          ) : (
            <ul className="mt-5 flex h-40 items-end gap-1.5" aria-label="Weergaven per dag">
              {s.views_per_day.map((d) => (
                <li key={d.day} className="group relative flex h-full flex-1 flex-col justify-end" title={`${d.day}: ${d.views}`}>
                  <span className="block rounded-t-sm bg-lime" style={{ height: `${(d.views / maxViews) * 100}%`, minHeight: 2 }} />
                  <span className="sr-only">
                    {d.day}: {d.views} weergaven
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-lg border border-line bg-surface p-5">
          <h2 className="text-lg font-semibold">Populairste events</h2>
          <p className="text-sm text-silver">Weergaven in de laatste 30 dagen</p>
          {s.top_events.length === 0 ? (
            <p className="mt-6 text-sm text-silver">Nog geen weergaven.</p>
          ) : (
            <ol className="mt-4 divide-y divide-line">
              {s.top_events.map((e, i) => (
                <li key={e.slug} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="w-5 text-silver">{i + 1}</span>
                  <Link href={`/events/${e.slug}`} className="min-w-0 flex-1 truncate font-medium hover:text-lime">
                    {e.name}
                  </Link>
                  <span className="text-silver">{formatDay(e.starts_at)}</span>
                  <span className="w-16 text-right">{e.views}×</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </div>
  );
}
