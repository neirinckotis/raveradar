import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, Empty, NoAccess } from "@/components/admin/admin-page";
import { ActionForm, ConfirmSubmit, Submit } from "@/components/admin/action-form";
import { Tag } from "@/components/ui/tag";
import { buttonClasses } from "@/components/ui/button";
import { CheckboxChips, TextArea, TextField } from "@/components/forms/fields";
import { ImageUpload } from "@/components/forms/image-upload";
import { ArtistAvatar } from "@/components/artists/artist-avatar";
import { getAdmin } from "@/lib/auth/server";
import { getGenres, type GenreOption } from "@/lib/genres/queries";
import { deleteArtist, saveArtist } from "@/lib/actions/admin";

export const metadata: Metadata = { title: "DJ's" };

type Artist = {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  bio: string | null;
  photo_url: string | null;
  website_url: string | null;
  instagram: string | null;
  soundcloud: string | null;
  other_links: { label?: string; url?: string }[] | null;
  is_demo: boolean;
  artist_genres: { genre: { slug: string } | null }[];
  event_artists: { count: number }[];
};

export default function AdminDjsPage({ searchParams }: PageProps<"/admin/djs">) {
  return (
    <AdminPage title="DJ's" intro="DJ's uit line-ups worden automatisch toegevoegd. Hier vul je foto, bio en links aan.">
      <Djs searchParams={searchParams} />
    </AdminPage>
  );
}

function ArtistFields({ a, genres, folder }: { a?: Artist; genres: GenreOption[]; folder: string }) {
  const k = (n: string) => `${a?.id ?? "new"}-${n}`;
  return (
    <>
      {a && <input type="hidden" name="id" value={a.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Naam" name="name" id={k("name")} defaultValue={a?.name} maxLength={120} required />
        <TextField label="Stad" name="city" id={k("city")} optional defaultValue={a?.city ?? ""} maxLength={60} />
      </div>
      <TextArea label="Bio" name="bio" id={k("bio")} optional defaultValue={a?.bio ?? ""} maxLength={5000} />
      <ImageUpload name="photo_url" folder={folder} label="Foto" defaultUrl={a?.photo_url ?? ""} shape="square" crop="circle" hint="Na het kiezen plaats je de foto zelf in de cirkel, zoals ze op de DJ-pagina komt." />
      <CheckboxChips
        legend="Genres"
        name="genres"
        options={genres.map((g) => ({ value: g.slug, label: g.name }))}
        defaultValue={a?.artist_genres.flatMap((g) => (g.genre ? [g.genre.slug] : [])) ?? []}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Website" name="website_url" id={k("website_url")} optional defaultValue={a?.website_url ?? ""} />
        <TextField label="Instagram" name="instagram" id={k("instagram")} optional defaultValue={a?.instagram ?? ""} />
        <TextField label="SoundCloud" name="soundcloud" id={k("soundcloud")} optional defaultValue={a?.soundcloud ?? ""} />
      </div>
      <TextArea
        label="Andere links"
        name="other_links"
        id={k("other_links")}
        optional
        rows={3}
        hint="Eén per regel, bv. Resident Advisor https://ra.co/dj/… of Spotify https://open.spotify.com/…"
        defaultValue={(a?.other_links ?? []).map((l) => [l.label, l.url].filter(Boolean).join(" ")).join("\n")}
      />
    </>
  );
}

async function Djs({ searchParams }: { searchParams: PageProps<"/admin/djs">["searchParams"] }) {
  const admin = await getAdmin();
  if (!admin) return <NoAccess />;
  const q = String((await searchParams).q ?? "").trim().slice(0, 80);
  let query = admin.supabase
    .from("artists")
    .select("id, slug, name, city, bio, photo_url, website_url, instagram, soundcloud, other_links, is_demo, artist_genres ( genre:genres ( slug ) ), event_artists ( count )")
    .order("name");
  if (q) query = query.ilike("name", `%${q.replace(/[%_]/g, "")}%`);
  const [{ data, error }, genres] = await Promise.all([query.limit(500), getGenres()]);
  if (error) return <p className="text-danger">Laden lukte niet: {error.message}</p>;
  const artists = data as unknown as Artist[];

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <form className="flex gap-2" action="/admin/djs">
          <input
            name="q"
            defaultValue={q}
            placeholder="Zoek een DJ"
            className="h-10 w-60 rounded-md border border-line-strong bg-surface px-3 text-sm focus:border-lime focus:outline-none"
          />
          <button className={buttonClasses({ variant: "outline", size: "sm", className: "h-10" })}>Zoeken</button>
        </form>
      </div>
      <details className="mb-4 rounded-lg border border-line bg-surface p-5">
        <summary className="cursor-pointer font-medium text-lime">DJ toevoegen</summary>
        <ActionForm action={saveArtist} className="mt-5 flex flex-col gap-4">
          <ArtistFields genres={genres} folder="artists/nieuw" />
          <Submit size="md" className="self-start">
            Toevoegen
          </Submit>
        </ActionForm>
      </details>
      {artists.length === 0 ? (
        <Empty>Geen DJ&apos;s gevonden.</Empty>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
          {artists.map((a) => (
            <li key={a.id} className="p-4">
              <div className="flex flex-wrap items-center gap-3">
                <ArtistAvatar name={a.name} photoUrl={a.photo_url ?? undefined} className="size-10 text-sm" />
                <span className="font-semibold">{a.name}</span>
                {a.is_demo && <Tag tone="demo">DEMO</Tag>}
                <span className="text-sm text-silver">
                  {a.city && `${a.city} · `}
                  {a.event_artists[0]?.count ?? 0} events
                </span>
                <span className="ml-auto flex items-center gap-1">
                  <Link href={`/djs/${a.slug}`} className="px-2 text-sm text-silver hover:text-white">
                    Pagina
                  </Link>
                  <form action={deleteArtist}>
                    <input type="hidden" name="id" value={a.id} />
                    <ConfirmSubmit>Verwijderen</ConfirmSubmit>
                  </form>
                </span>
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer text-sm text-lime">Bewerken</summary>
                <ActionForm action={saveArtist} className="mt-4 flex flex-col gap-4">
                  <ArtistFields a={a} genres={genres} folder={`artists/${a.id}`} />
                  <Submit size="md" className="self-start">
                    Opslaan
                  </Submit>
                </ActionForm>
              </details>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
