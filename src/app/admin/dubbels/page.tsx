import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, Empty, NoAccess } from "@/components/admin/admin-page";
import { ConfirmSubmit } from "@/components/admin/action-form";
import { StatusTag } from "@/components/ui/status-tag";
import { getAdmin } from "@/lib/auth/server";
import { deleteEvent } from "@/lib/actions/admin";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Dubbele events" };

type Pair = {
  a_id: string;
  a_slug: string;
  a_name: string;
  a_starts: string;
  a_venue: string;
  a_status: string;
  b_id: string;
  b_slug: string;
  b_name: string;
  b_starts: string;
  b_venue: string;
  b_status: string;
  same_venue: boolean;
  name_score: number;
};

export default function DuplicatesPage() {
  return (
    <AdminPage
      title="Dubbele events"
      intro="Komende events op dezelfde avond met dezelfde locatie of een gelijkaardige naam. Kijk ze na en verwijder het overbodige exemplaar."
    >
      <Duplicates />
    </AdminPage>
  );
}

function Side({ id, slug, name, starts, venue, status }: { id: string; slug: string; name: string; starts: string; venue: string; status: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5 rounded-md border border-line p-4">
      <StatusTag status={status} />
      <p className="font-semibold">{status === "published" ? <Link href={`/events/${slug}`} className="hover:text-lime">{name}</Link> : name}</p>
      <p className="text-sm text-silver">
        {formatDateTime(starts)} · {venue}
      </p>
      <div className="mt-1 flex flex-wrap gap-1">
        <Link href={`/admin/events/bewerken?id=${id}`} className="text-sm text-lime hover:underline">
          Bewerken
        </Link>
        <form action={deleteEvent} className="ml-auto">
          <input type="hidden" name="id" value={id} />
          <ConfirmSubmit>Deze verwijderen</ConfirmSubmit>
        </form>
      </div>
    </div>
  );
}

async function Duplicates() {
  const admin = await getAdmin();
  if (!admin) return <NoAccess />;
  const { data, error } = await admin.supabase.rpc("admin_duplicate_pairs");
  if (error) return <p className="text-danger">Laden lukte niet: {error.message}</p>;
  const pairs = data as Pair[];
  if (!pairs.length) return <Empty>Geen mogelijke dubbels gevonden.</Empty>;
  return (
    <ul className="flex flex-col gap-4">
      {pairs.map((p) => (
        <li key={`${p.a_id}-${p.b_id}`} className="rounded-lg border border-line bg-surface p-4">
          <p className="mb-3 text-sm text-amber-200">
            {p.same_venue ? "Zelfde locatie en avond" : "Gelijkaardige naam op dezelfde avond"}
            {p.name_score > 0.3 && ` · naam ${Math.round(p.name_score * 100)}% gelijk`}
          </p>
          <div className="flex flex-col gap-3 md:flex-row">
            <Side id={p.a_id} slug={p.a_slug} name={p.a_name} starts={p.a_starts} venue={p.a_venue} status={p.a_status} />
            <Side id={p.b_id} slug={p.b_slug} name={p.b_name} starts={p.b_starts} venue={p.b_venue} status={p.b_status} />
          </div>
        </li>
      ))}
    </ul>
  );
}
