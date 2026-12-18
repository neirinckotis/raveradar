import type { Metadata } from "next";
import Link from "next/link";
import { GenrePicker } from "@/components/forms/genre-picker";
import { AdminPage, Empty, NoAccess } from "@/components/admin/admin-page";
import { ActionForm, ConfirmSubmit, Submit } from "@/components/admin/action-form";
import { Tag } from "@/components/ui/tag";
import { buttonClasses } from "@/components/ui/button";
import { SelectField, TextArea, TextField } from "@/components/forms/fields";
import { ImageUpload } from "@/components/forms/image-upload";
import { ArtistAvatar } from "@/components/artists/artist-avatar";
import { CompletenessMeter, CompletenessParts } from "@/components/artists/completeness-meter";
import { getAdmin } from "@/lib/auth/server";
import { getGenres, type GenreOption } from "@/lib/genres/queries";
import { deleteArtist, saveArtist } from "@/lib/actions/admin";
import {
  ARTIST_TYPES,
  PLATFORMS,
  VERIFICATION_LABEL,
  completeness,
  countryName,
  toVerification,
  validLink,
  type ArtistLinks,
  type CompletenessPart,
} from "@/lib/artists/profile";
import { formatDay } from "@/lib/format";

export const metadata: Metadata = { title: "DJ's" };

type Row = {
  id: string;
  slug: string;
  name: string;
  real_name: string | null;
  city: string | null;
  country: string | null;
  origin: string | null;
  artist_types: string[] | null;
  bio: string | null;
  photo_url: string | null;
  photo_credit: string | null;
  photo_source_url: string | null;
  other_links: { label?: string; url?: string }[] | null;
  verification_status: string | null;
  last_verified_at: string | null;
  is_demo: boolean;
  primary_genre: { slug: string } | null;
  artist_genres: { genre: { slug: string } | null }[];
  event_artists: { count: number }[];
} & Record<string, unknown>;

type Scored = Row & { score: number; parts: CompletenessPart[]; links: ArtistLinks };

const COLUMNS =
  "id, slug, name, real_name, city, country, origin, artist_types, bio, photo_url, photo_credit, photo_source_url, other_links, verification_status, last_verified_at, is_demo, " +
  PLATFORMS.map((p) => p.column).join(", ") +
  ", primary_genre:genres!artists_primary_genre_id_fkey ( slug ), artist_genres ( genre:genres ( slug ) ), event_artists ( count )";

const SORTS = [
  { value: "score", label: "Minst complete eerst" },
  { value: "score-desc", label: "Meest complete eerst" },
  { value: "naam", label: "Naam" },
  { value: "events", label: "Meeste events" },
];
const FILTERS = [
  { value: "", label: "Alle DJ's" },
  { value: "foto", label: "Zonder foto" },
  { value: "genres", label: "Zonder genres" },
  { value: "locatie", label: "Zonder stad of land" },
  { value: "socials", label: "Zonder socials" },
  { value: "bio", label: "Zonder bio" },
  { value: "onbekend", label: "Niet gecontroleerd" },
];

export default function AdminDjsPage({ searchParams }: PageProps<"/admin/djs">) {
  return (
    <AdminPage title="DJ's" intro="DJ's uit line-ups worden automatisch toegevoegd. Hier zie je welke profielen nog info missen en vul je die aan.">
      <Djs searchParams={searchParams} />
    </AdminPage>
  );
}

function score(a: Row): Scored {
  const links: ArtistLinks = {};
  for (const p of PLATFORMS) {
    const url = validLink(p.key, a[p.column] as string | null);
    if (url) links[p.key] = url;
  }
  const c = completeness({
    photoUrl: a.photo_url,
    genreCount: a.artist_genres.filter((g) => g.genre).length,
    bio: a.bio,
    city: a.city,
    country: a.country,
    links,
    otherLinkCount: (a.other_links ?? []).filter((l) => l.url).length,
  });
  return { ...a, ...c, links };
}

const hasSocials = (a: Scored) => Object.keys(a.links).some((k) => k !== "website");

function ArtistFields({ a, genres, folder }: { a?: Row; genres: GenreOption[]; folder: string }) {
  const k = (n: string) => `${a?.id ?? "new"}-${n}`;
  return (
    <>
      {a && <input type="hidden" name="id" value={a.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Artiestennaam" name="name" id={k("name")} defaultValue={a?.name} maxLength={120} required />
        <TextField label="Echte naam" name="real_name" id={k("real_name")} optional defaultValue={a?.real_name ?? ""} maxLength={120} hint="Enkel als die publiek bekend is." />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Stad (thuisbasis)" name="city" id={k("city")} optional defaultValue={a?.city ?? ""} maxLength={60} hint="Waar de artiest vandaan werkt, bv. Antwerpen." />
        <TextField label="Land" name="country" id={k("country")} optional defaultValue={countryName(a?.country) ?? ""} maxLength={60} hint="bv. België of BE" />
        <TextField label="Afkomstig uit" name="origin" id={k("origin")} optional defaultValue={a?.origin ?? ""} maxLength={120} hint="Enkel als dat anders is dan de thuisbasis." />
      </div>
      <fieldset className="flex flex-wrap items-center gap-4">
        <legend className="mb-2 text-sm font-medium">Type artiest</legend>
        {ARTIST_TYPES.map((t) => (
          <label key={t.value} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="artist_types" value={t.value} defaultChecked={a?.artist_types?.includes(t.value)} className="size-4 accent-lime" />
            {t.label}
          </label>
        ))}
      </fieldset>
      <TextArea label="Bio (Engels)" name="bio" id={k("bio")} optional defaultValue={a?.bio ?? ""} maxLength={5000} hint="Kort en feitelijk, 50 à 100 woorden." />
      <ImageUpload name="photo_url" folder={folder} label="Foto" defaultUrl={a?.photo_url ?? ""} shape="square" crop="circle" hint="Na het kiezen plaats je de foto zelf in de cirkel, zoals ze op de DJ-pagina komt." />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Foto: maker / licentie" name="photo_credit" id={k("photo_credit")} optional defaultValue={a?.photo_credit ?? ""} maxLength={300} hint="Komt klein onder de foto, bv. © Naam of CC BY-SA 4.0." />
        <TextField label="Foto: bron (link)" name="photo_source_url" id={k("photo_source_url")} optional defaultValue={a?.photo_source_url ?? ""} />
      </div>
      <GenrePicker legend="Genres" name="genres" genres={genres} defaultValue={a?.artist_genres.flatMap((g) => (g.genre ? [g.genre.slug] : [])) ?? []} />
      <SelectField
        label="Hoofdgenre"
        name="primary_genre"
        id={k("primary_genre")}
        optional
        placeholder="Geen"
        defaultValue={a?.primary_genre?.slug ?? ""}
        options={genres.map((g) => ({ value: g.slug, label: g.name }))}
        hint="Moet ook bij de genres hierboven aangevinkt zijn."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        {PLATFORMS.map((p) => (
          <TextField key={p.key} label={p.label} name={p.column} id={k(p.column)} optional defaultValue={(a?.[p.column] as string | null) ?? ""} placeholder={p.example} />
        ))}
      </div>
      <TextArea
        label="Andere links"
        name="other_links"
        id={k("other_links")}
        optional
        rows={3}
        hint="Eén per regel, bv. Beatport https://www.beatport.com/artist/… of Mixcloud https://www.mixcloud.com/…"
        defaultValue={(a?.other_links ?? []).map((l) => [l.label, l.url].filter(Boolean).join(" ")).join("\n")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Betrouwbaarheid"
          name="verification_status"
          id={k("verification_status")}
          defaultValue={toVerification(a?.verification_status)}
          options={(["verified", "likely", "unknown"] as const).map((v) => ({ value: v, label: VERIFICATION_LABEL[v] }))}
          hint="Geverifieerd = bevestigd via een officiële bron. Staat los van de volledigheid."
        />
        <label className="flex items-center gap-2 self-center text-sm">
          <input type="checkbox" name="checked_today" className="size-4 accent-lime" /> Ik heb dit profiel vandaag gecontroleerd
          {a?.last_verified_at && <span className="text-silver">(laatst: {formatDay(a.last_verified_at)})</span>}
        </label>
      </div>
    </>
  );
}

function Stat({ label, value, href, sub }: { label: string; value: string; href?: string; sub?: string }) {
  const body = (
    <>
      <span className="text-sm text-silver">{label}</span>
      <span className="text-3xl font-bold">{value}</span>
      {sub && <span className="text-xs text-silver">{sub}</span>}
    </>
  );
  const cls = "flex flex-col gap-1 rounded-lg border border-line bg-surface p-4";
  return href ? (
    <Link href={href} className={cls + " hover:border-lime"}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

async function Djs({ searchParams }: { searchParams: PageProps<"/admin/djs">["searchParams"] }) {
  const admin = await getAdmin();
  if (!admin) return <NoAccess />;
  const sp = await searchParams;
  const q = String(sp.q ?? "").trim().slice(0, 80).toLowerCase();
  const sort = SORTS.some((s) => s.value === sp.sorteer) ? String(sp.sorteer) : "score";
  const filter = FILTERS.some((s) => s.value === sp.filter) ? String(sp.filter ?? "") : "";

  const [{ data, error }, genres, { data: newGenres }] = await Promise.all([
    admin.supabase.from("artists").select(COLUMNS).eq("is_demo", false).order("name").limit(2000),
    getGenres(),
    admin.supabase.from("genres").select("name, group_name, created_at").not("created_at", "is", null).order("created_at", { ascending: false }).limit(30),
  ]);
  if (error?.code === "42703" || error?.code === "PGRST200")
    return <p className="text-danger">De nieuwe DJ-velden bestaan nog niet in de database. Plak eerst raves-dj-profielen.sql in de Supabase SQL Editor.</p>;
  if (error) return <p className="text-danger">Laden lukte niet: {error.message}</p>;
  const all = (data as unknown as Row[]).map(score);

  // Overview over all DJ's (not only the filtered ones).
  const total = all.length;
  const avg = total ? Math.round(all.reduce((s, a) => s + a.score, 0) / total) : 0;
  const count = (fn: (a: Scored) => boolean) => all.filter(fn).length;

  let list = all;
  if (q) list = list.filter((a) => a.name.toLowerCase().includes(q));
  if (filter === "foto") list = list.filter((a) => !a.photo_url);
  if (filter === "genres") list = list.filter((a) => !a.artist_genres.some((g) => g.genre));
  if (filter === "locatie") list = list.filter((a) => !a.city || !a.country);
  if (filter === "socials") list = list.filter((a) => !hasSocials(a));
  if (filter === "bio") list = list.filter((a) => !a.bio);
  if (filter === "onbekend") list = list.filter((a) => toVerification(a.verification_status) === "unknown");
  const events = (a: Scored) => a.event_artists[0]?.count ?? 0;
  list = [...list].sort((a, b) =>
    sort === "naam"
      ? a.name.localeCompare(b.name, "nl")
      : sort === "events"
        ? events(b) - events(a)
        : sort === "score-desc"
          ? b.score - a.score || a.name.localeCompare(b.name, "nl")
          : a.score - b.score || events(b) - events(a),
  );
  const href = (f: string) => `/admin/djs?filter=${f}&sorteer=${sort}`;

  return (
    <>
      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold">Profielen</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Stat label="DJ's" value={String(total)} />
          <Stat label="Gemiddelde volledigheid" value={`${avg}%`} />
          <Stat label="Compleet (90%+)" value={String(count((a) => a.score >= 90))} />
          <Stat label="Incompleet (<40%)" value={String(count((a) => a.score < 40))} href="/admin/djs?sorteer=score" />
          <Stat label="Niet gecontroleerd" value={String(count((a) => toVerification(a.verification_status) === "unknown"))} href={href("onbekend")} />
          <Stat label="Zonder foto" value={String(count((a) => !a.photo_url))} href={href("foto")} />
          <Stat label="Zonder socials" value={String(count((a) => !hasSocials(a)))} href={href("socials")} />
          <Stat label="Zonder genres" value={String(count((a) => !a.artist_genres.some((g) => g.genre)))} href={href("genres")} />
          <Stat label="Zonder stad of land" value={String(count((a) => !a.city || !a.country))} href={href("locatie")} />
          <Stat
            label="Betrouwbaarheid"
            value={String(count((a) => toVerification(a.verification_status) === "verified"))}
            sub={`geverifieerd · ${count((a) => toVerification(a.verification_status) === "likely")} waarschijnlijk`}
          />
        </div>
        {newGenres && newGenres.length > 0 && (
          <p className="mt-3 text-sm text-silver">
            Nieuwe genres:{" "}
            {newGenres.map((g, i) => (
              <span key={g.name}>
                {i > 0 && ", "}
                <span className="text-white">{g.name}</span>
                {g.group_name && <span> ({g.group_name})</span>}
              </span>
            ))}{" "}
            · <Link href="/admin/genres" className="text-lime hover:underline">beheren</Link>
          </p>
        )}
      </section>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <form className="flex flex-wrap items-center gap-2" action="/admin/djs">
          <input
            name="q"
            defaultValue={q}
            placeholder="Zoek een DJ"
            className="h-10 w-52 rounded-md border border-line-strong bg-surface px-3 text-sm focus:border-lime focus:outline-none"
          />
          <select name="filter" defaultValue={filter} aria-label="Toon" className="h-10 rounded-md border border-line-strong bg-surface px-3 text-sm">
            {FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
          <select name="sorteer" defaultValue={sort} aria-label="Sorteren" className="h-10 rounded-md border border-line-strong bg-surface px-3 text-sm">
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <button className={buttonClasses({ variant: "outline", size: "sm", className: "h-10" })}>Toon</button>
        </form>
        <span className="text-sm text-silver">{list.length} getoond</span>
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

      {list.length === 0 ? (
        <Empty>Geen DJ&apos;s gevonden.</Empty>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
          {list.map((a) => {
            const missing = a.parts.filter((p) => p.score < 1).map((p) => p.label);
            const v = toVerification(a.verification_status);
            return (
              <li key={a.id} className="p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <ArtistAvatar name={a.name} photoUrl={a.photo_url ?? undefined} className="size-10 text-sm" />
                  <div className="min-w-0">
                    <span className="font-semibold">{a.name}</span>
                    <span className="block text-sm text-silver">
                      {[a.city, countryName(a.country)].filter(Boolean).join(", ") || "Locatie onbekend"} · {events(a)} events
                    </span>
                  </div>
                  <Tag tone={v === "verified" ? "accent" : "default"}>{VERIFICATION_LABEL[v]}</Tag>
                  <CompletenessMeter score={a.score} className="ml-auto w-44" />
                  <span className="flex items-center gap-1">
                    <Link href={`/djs/${a.slug}`} className="px-2 text-sm text-silver hover:text-white">
                      Pagina
                    </Link>
                    <Link href={`/admin/avatars/studio?dj=${a.id}`} className="px-2 text-sm text-lime hover:underline">
                      Avatar
                    </Link>
                    <form action={deleteArtist}>
                      <input type="hidden" name="id" value={a.id} />
                      <ConfirmSubmit>Verwijderen</ConfirmSubmit>
                    </form>
                  </span>
                </div>
                {missing.length > 0 && <p className="mt-2 text-sm text-silver">Ontbreekt: {missing.join(", ")}</p>}
                <details className="mt-2">
                  <summary className="cursor-pointer text-sm text-lime">Bewerken</summary>
                  <div className="mt-4 rounded-md border border-line p-4">
                    <CompletenessParts parts={a.parts} />
                  </div>
                  <ActionForm action={saveArtist} className="mt-4 flex flex-col gap-4">
                    <ArtistFields a={a} genres={genres} folder={`artists/${a.id}`} />
                    <Submit size="md" className="self-start">
                      Opslaan
                    </Submit>
                  </ActionForm>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
