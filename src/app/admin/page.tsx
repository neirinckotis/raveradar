import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, NoAccess } from "@/components/admin/admin-page";
import { getAdmin } from "@/lib/auth/server";
import { formatDay } from "@/lib/format";
import { getEvents } from "@/lib/events/queries";
import type { EventSummary } from "@/lib/events/types";
import { eventPoint } from "@/lib/geo";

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
  const [{ data, error }, events] = await Promise.all([admin.supabase.rpc("admin_stats"), getEvents()]);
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

      <AgendaStats events={events} />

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

function countBy(events: EventSummary[], keys: (e: EventSummary) => string[], top = 8) {
  const counts = new Map<string, number>();
  for (const e of events) for (const k of keys(e)) if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "nl")).slice(0, top);
}

/** Monday 00:00 (local) of the week the date falls in. */
function weekStart(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

/** What is in the agenda right now: computed from the published upcoming events. */
function AgendaStats({ events }: { events: EventSummary[] }) {
  const now = new Date();
  const upcoming = events.filter((e) => Date.parse(e.startsAt) >= now.getTime() - 12 * 3600_000);
  const cities = countBy(upcoming, (e) => [e.city]);
  const genres = countBy(upcoming, (e) => e.genres);
  const organizers = countBy(upcoming, (e) => [e.organizer.name]);
  const thisWeek = weekStart(now);
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const from = new Date(thisWeek);
    from.setDate(from.getDate() + i * 7);
    const to = new Date(from);
    to.setDate(to.getDate() + 7);
    const n = upcoming.filter((e) => {
      const t = Date.parse(e.startsAt);
      return t >= from.getTime() && t < to.getTime();
    }).length;
    return { label: i === 0 ? "Deze week" : from.toLocaleDateString("nl-BE", { day: "numeric", month: "short" }), n };
  });
  const maxWeek = Math.max(1, ...weeks.map((w) => w.n));
  const exact = upcoming.filter((e) => eventPoint(e)?.approximate === false).length;
  const noLineup = upcoming.filter((e) => e.artists.length === 0).length;
  const noGenre = upcoming.filter((e) => e.genres.length === 0).length;

  return (
    <section>
      <h2 className="mb-4 text-xl font-semibold">Agenda</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-line bg-surface p-5">
          <h3 className="text-lg font-semibold">Events per week</h3>
          <p className="text-sm text-silver">Komende 8 weken</p>
          <ul className="mt-5 flex h-40 items-end gap-2" aria-label="Events per week">
            {weeks.map((w) => (
              <li key={w.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${w.label}: ${w.n}`}>
                <span className="text-xs font-semibold">{w.n}</span>
                <span className="block w-full rounded-t-sm bg-lime" style={{ height: `${(w.n / maxWeek) * 100}%`, minHeight: 2 }} />
                <span className="whitespace-nowrap text-[10px] text-silver">{w.label}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-line bg-surface p-5">
          <h3 className="text-lg font-semibold">Kwaliteit van de agenda</h3>
          <p className="text-sm text-silver">Van {upcoming.length} komende events</p>
          <ul className="mt-4 flex flex-col gap-3 text-sm">
            <Meter label="Met exacte plek op de kaart" n={exact} total={upcoming.length} />
            <Meter label="Met line-up (DJ's)" n={upcoming.length - noLineup} total={upcoming.length} />
            <Meter label="Met genre" n={upcoming.length - noGenre} total={upcoming.length} />
          </ul>
        </div>
        <TopList title="Per stad" rows={cities} />
        <TopList title="Per genre" rows={genres} />
        <TopList title="Per organisator" rows={organizers} />
      </div>
    </section>
  );
}

function Meter({ label, n, total }: { label: string; n: number; total: number }) {
  const pct = total ? Math.round((n / total) * 100) : 0;
  return (
    <li>
      <div className="flex justify-between">
        <span>{label}</span>
        <span className="text-silver">
          {n} / {total} ({pct}%)
        </span>
      </div>
      <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-surface-raised">
        <span className="block h-full rounded-full bg-lime" style={{ width: `${pct}%` }} />
      </span>
    </li>
  );
}

function TopList({ title, rows }: { title: string; rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <div className="rounded-lg border border-line bg-surface p-5">
      <h3 className="text-lg font-semibold">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-silver">Nog geen komende events.</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-2.5 text-sm">
          {rows.map(([name, n]) => (
            <li key={name} className="grid grid-cols-[minmax(0,10rem)_1fr_2.5rem] items-center gap-3">
              <span className="truncate">{name}</span>
              <span className="block h-2 overflow-hidden rounded-full bg-surface-raised">
                <span className="block h-full rounded-full bg-lime" style={{ width: `${(n / max) * 100}%` }} />
              </span>
              <span className="text-right text-silver">{n}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
