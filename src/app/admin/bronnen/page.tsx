import type { Metadata } from "next";
import { AdminPage, Empty, NoAccess } from "@/components/admin/admin-page";
import { ActionForm, ConfirmSubmit, Submit } from "@/components/admin/action-form";
import { getAdmin } from "@/lib/auth/server";
import { getGenres, type GenreOption } from "@/lib/genres/queries";
import { deleteImportSource, saveImportSource, toggleImportSource } from "@/lib/actions/admin";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Bronnen" };

const WORKFLOW_URL = "https://github.com/neirinckotis/raves.be/actions/workflows/import-events.yml";

type Source = {
  id: string;
  name: string;
  url: string;
  organizer_name: string | null;
  venue: string | null;
  city: string | null;
  genres: string[];
  active: boolean;
  last_run_at: string | null;
  last_method: string | null;
  last_found: number | null;
  last_new: number | null;
  last_error: string | null;
};

const input = "h-9 min-w-0 rounded-md border border-line-strong bg-midnight px-3 text-sm focus:border-lime focus:outline-none";
const CITIES = ["Antwerpen", "Gent", "Brussel"];

export default function AdminSourcesPage() {
  return (
    <AdminPage
      title="Bronnen"
      intro="Websites van organisatoren en clubs die elke nacht automatisch gelezen worden. Nieuwe events komen bij Inzendingen terecht, waar jij ze goedkeurt."
    >
      <Sources />
    </AdminPage>
  );
}

async function Sources() {
  const admin = await getAdmin();
  if (!admin) return <NoAccess />;
  const { data, error } = await admin.supabase.from("import_sources").select("*").order("city").order("name");
  if (error) {
    return (
      <p className="text-danger">
        Laden lukte niet: {error.message}. Is het SQL-bestand voor de import al uitgevoerd in Supabase?
      </p>
    );
  }
  const sources = data as Source[];
  const genres = await getGenres();

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div className="rounded-lg border border-line bg-surface p-4 text-sm text-silver">
        De import draait elke nacht rond 4 uur. Wil je niet wachten?{" "}
        <a href={WORKFLOW_URL} target="_blank" rel="noopener noreferrer" className="text-lime underline">
          Start hem nu
        </a>{" "}
        (knop &ldquo;Run workflow&rdquo; rechts).
      </div>

      <details className="rounded-lg border border-line bg-surface p-4">
        <summary className="cursor-pointer font-semibold">Bron toevoegen</summary>
        <SourceForm genres={genres} />
      </details>

      {sources.length === 0 ? (
        <Empty>Nog geen bronnen.</Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {sources.map((s) => (
            <li key={s.id} className={cn("rounded-lg border border-line bg-surface p-4", !s.active && "opacity-60")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {s.name}
                    {s.city && <span className="font-normal text-silver"> · {s.city}</span>}
                    {!s.active && <span className="ml-2 text-xs text-silver">(uitgeschakeld)</span>}
                  </p>
                  <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-sm text-lime underline">
                    {s.url}
                  </a>
                  <p className="mt-1 text-sm text-silver">
                    {s.last_run_at ? (
                      <>
                        Laatst gelezen {formatDateTime(s.last_run_at)}: {s.last_found ?? 0} events gevonden, {s.last_new ?? 0} nieuw.
                      </>
                    ) : (
                      "Nog niet gelezen."
                    )}
                  </p>
                  {s.last_error && <p className="mt-1 text-sm text-amber-200">Probleem: {s.last_error}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <form action={toggleImportSource}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="active" value={String(!s.active)} />
                    <Submit variant="outline">{s.active ? "Uitschakelen" : "Inschakelen"}</Submit>
                  </form>
                  <form action={deleteImportSource}>
                    <input type="hidden" name="id" value={s.id} />
                    <ConfirmSubmit>Verwijderen</ConfirmSubmit>
                  </form>
                </div>
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer text-sm text-silver hover:text-white">Bewerken</summary>
                <SourceForm genres={genres} source={s} />
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SourceForm({ genres, source }: { genres: GenreOption[]; source?: Source }) {
  const key = source?.id ?? "new";
  return (
    <ActionForm action={saveImportSource} className="mt-4 grid gap-3 sm:grid-cols-2">
      {source && <input type="hidden" name="id" value={source.id} />}
      <label className="flex flex-col gap-1 text-sm">
        Naam
        <input name="name" required maxLength={120} defaultValue={source?.name} placeholder="bv. Kompass Klub" className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Agendapagina
        <input name="url" type="url" required defaultValue={source?.url} placeholder="https://…/agenda" className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Organisator (zoals op Raves.be)
        <input name="organizer_name" maxLength={120} defaultValue={source?.organizer_name ?? ""} placeholder="Leeg = zelfde als naam" className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Zaal (als de site die niet vermeldt)
        <input name="venue" maxLength={120} defaultValue={source?.venue ?? ""} className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Stad
        <select name="city" defaultValue={source?.city ?? ""} className={input}>
          <option value="">Uit de site halen</option>
          {CITIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <fieldset className="flex flex-col gap-1 text-sm">
        <legend className="mb-1">Genres die altijd gelden</legend>
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {genres.map((g) => (
            <label key={g.slug} className="inline-flex items-center gap-1.5 text-silver">
              <input type="checkbox" name="genres" value={g.slug} defaultChecked={source?.genres.includes(g.slug)} id={`${key}-${g.slug}`} className="accent-lime" />
              {g.name}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="sm:col-span-2">
        <Submit>{source ? "Opslaan" : "Toevoegen"}</Submit>
      </div>
    </ActionForm>
  );
}
