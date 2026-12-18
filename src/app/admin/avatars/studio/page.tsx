import type { Metadata } from "next";
import { AdminPage, NoAccess } from "@/components/admin/admin-page";
import { AvatarStudio, type StudioArtist } from "@/components/admin/avatar-studio";
import { getAdmin } from "@/lib/auth/server";
import { sanitizeConfig } from "@/lib/avatar/catalog";

export const metadata: Metadata = { title: "DJ Avatar Studio" };

export default function StudioPage({ searchParams }: PageProps<"/admin/avatars/studio">) {
  return (
    <AdminPage title="DJ Avatar Studio">
      <Studio searchParams={searchParams} />
    </AdminPage>
  );
}

const DEMO: StudioArtist = { id: "demo", slug: "demo", name: "Voorbeeld-DJ" };

async function Studio({ searchParams }: { searchParams: PageProps<"/admin/avatars/studio">["searchParams"] }) {
  const sp = await searchParams;
  const dj = String(sp.dj ?? "");
  // Local development: the demo works without logging in, so the studio can be tried and photographed.
  if (dj === "demo" && process.env.NODE_ENV === "development") return <Heading artist={DEMO} demo />;
  const admin = await getAdmin();
  if (!admin) return <NoAccess />;
  if (dj === "demo") return <Heading artist={DEMO} demo />;
  if (!/^[0-9a-f-]{36}$/i.test(dj)) return <p className="text-danger">Kies eerst een DJ.</p>;

  const [{ data: artist }, { data: avatar }] = await Promise.all([
    admin.supabase.from("artists").select("id, slug, name, photo_url").eq("id", dj).maybeSingle(),
    admin.supabase.from("dj_avatars").select("config, image_url, kind").eq("artist_id", dj).maybeSingle(),
  ]);
  if (!artist) return <p className="text-danger">Deze DJ bestaat niet (meer).</p>;
  return (
    <Heading
      artist={{
        id: artist.id,
        slug: artist.slug,
        name: artist.name,
        photoUrl: artist.photo_url ?? undefined,
        avatar: avatar ? { config: sanitizeConfig(avatar.config), imageUrl: avatar.image_url, kind: avatar.kind } : undefined,
      }}
    />
  );
}

function Heading({ artist, demo }: { artist: StudioArtist; demo?: boolean }) {
  return (
    <>
      <p className="-mt-3 mb-6 text-silver">
        Avatar voor <span className="font-semibold text-white">{artist.name}</span>
        {demo && " · demo, er wordt niets opgeslagen"}
      </p>
      <AvatarStudio artist={artist} demo={demo} />
    </>
  );
}
