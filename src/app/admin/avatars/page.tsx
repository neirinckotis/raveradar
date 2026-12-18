import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, Empty, NoAccess } from "@/components/admin/admin-page";
import { ArtistAvatar } from "@/components/artists/artist-avatar";
import { DefaultAvatars } from "@/components/admin/default-avatars";
import { Tag } from "@/components/ui/tag";
import { buttonClasses } from "@/components/ui/button";
import { getAdmin } from "@/lib/auth/server";

export const metadata: Metadata = { title: "DJ Avatar Studio" };

const FILTERS = [
  { value: "", label: "Alle DJ's" },
  { value: "zonder", label: "Zonder foto of avatar" },
  { value: "standaard", label: "Met standaard-avatar" },
  { value: "eigen", label: "Met eigen avatar" },
  { value: "foto", label: "Met foto" },
];

export default function AvatarsPage({ searchParams }: PageProps<"/admin/avatars">) {
  return (
    <AdminPage
      title="DJ Avatar Studio"
      intro="Maak voor elke DJ een eigen getekend personage. Een echte foto gaat altijd voor; de avatar wordt getoond waar er geen foto is."
      actions={
        <Link href="/admin/avatars/studio?dj=demo" className={buttonClasses({ variant: "outline", size: "sm" })}>
          Studio uitproberen
        </Link>
      }
    >
      <Avatars searchParams={searchParams} />
    </AdminPage>
  );
}

type Row = { id: string; slug: string; name: string; photo_url: string | null };
type AvatarRow = { artist_id: string; image_url: string; kind: "default" | "custom" };

async function Avatars({ searchParams }: { searchParams: PageProps<"/admin/avatars">["searchParams"] }) {
  const admin = await getAdmin();
  if (!admin) return <NoAccess />;
  const sp = await searchParams;
  const q = String(sp.q ?? "").trim().slice(0, 80).toLowerCase();
  const filter = FILTERS.some((f) => f.value === sp.filter) ? String(sp.filter ?? "") : "";

  const [{ data, error }, avatarsRes] = await Promise.all([
    admin.supabase.from("artists").select("id, slug, name, photo_url").eq("is_demo", false).order("name").limit(2000),
    admin.supabase.from("dj_avatars").select("artist_id, image_url, kind").limit(5000),
  ]);
  if (error) return <p className="text-danger">Laden lukte niet: {error.message}</p>;
  const tableMissing = avatarsRes.error?.code === "PGRST205" || avatarsRes.error?.code === "42P01";
  const avatars = new Map(((avatarsRes.data ?? []) as AvatarRow[]).map((a) => [a.artist_id, a]));
  const all = (data as Row[]).map((r) => ({ ...r, avatar: avatars.get(r.id) }));

  let list = all;
  if (q) list = list.filter((a) => a.name.toLowerCase().includes(q));
  if (filter === "zonder") list = list.filter((a) => !a.photo_url && !a.avatar);
  if (filter === "standaard") list = list.filter((a) => a.avatar?.kind === "default");
  if (filter === "eigen") list = list.filter((a) => a.avatar?.kind === "custom");
  if (filter === "foto") list = list.filter((a) => a.photo_url);
  const needDefault = all.filter((a) => !a.photo_url && !a.avatar).map((a) => ({ id: a.id, slug: a.slug }));

  return (
    <>
      {tableMissing ? (
        <p className="mb-6 rounded-lg border border-line bg-surface p-4 text-sm text-silver">
          De avatar-tabel bestaat nog niet. Plak eerst <span className="text-white">raves-avatars.sql</span> in de Supabase SQL Editor. Uitproberen kan al via{" "}
          <Link href="/admin/avatars/studio?dj=demo" className="text-lime hover:underline">
            Studio uitproberen
          </Link>
          .
        </p>
      ) : (
        <div className="mb-6 rounded-lg border border-line bg-surface p-4">
          <DefaultAvatars djs={needDefault} />
        </div>
      )}

      <form className="mb-4 flex flex-wrap items-center gap-2" action="/admin/avatars">
        <input name="q" defaultValue={q} placeholder="Zoek een DJ" className="h-10 w-52 rounded-md border border-line-strong bg-surface px-3 text-sm focus:border-lime focus:outline-none" />
        <select name="filter" defaultValue={filter} aria-label="Toon" className="h-10 rounded-md border border-line-strong bg-surface px-3 text-sm">
          {FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        <button className={buttonClasses({ variant: "outline", size: "sm", className: "h-10" })}>Toon</button>
        <span className="text-sm text-silver">{list.length} getoond</span>
      </form>

      {list.length === 0 ? (
        <Empty>Geen DJ&apos;s gevonden.</Empty>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((a) => (
            <li key={a.id} className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3">
              <ArtistAvatar name={a.name} photoUrl={a.photo_url ?? undefined} avatarUrl={a.avatar?.image_url} className="size-14 text-base" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{a.name}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {a.photo_url && <Tag>Foto</Tag>}
                  {a.avatar?.kind === "custom" && <Tag tone="accent">Eigen avatar</Tag>}
                  {a.avatar?.kind === "default" && <Tag>Standaard-avatar</Tag>}
                  {!a.photo_url && !a.avatar && <span className="text-xs text-silver">Nog niets</span>}
                </div>
              </div>
              <Link href={`/admin/avatars/studio?dj=${a.id}`} className={buttonClasses({ variant: a.avatar?.kind === "custom" ? "outline" : "primary", size: "sm" })}>
                {a.avatar?.kind === "custom" ? "Bewerken" : "Maken"}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
