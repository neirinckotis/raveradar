import type { Metadata } from "next";
import { AdminPage, NoAccess } from "@/components/admin/admin-page";
import { ActionForm, ConfirmSubmit, Submit } from "@/components/admin/action-form";
import { getAdmin } from "@/lib/auth/server";
import { deleteGenre, saveGenre } from "@/lib/actions/admin";
import { GENRE_GROUP_NAMES } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "Genres" };

type Genre = { id: number; slug: string; name: string; sort_order: number; group_name: string | null; event_genres: { count: number }[] };

const input = "h-9 rounded-md border border-line-strong bg-midnight px-3 text-sm focus:border-lime focus:outline-none";

export default function AdminGenresPage() {
  return (
    <AdminPage title="Genres" intro="De genres in de filters, op events en bij DJ's, per groep. Een lager volgnummer staat eerder in de lijst.">
      <Genres />
    </AdminPage>
  );
}

async function Genres() {
  const admin = await getAdmin();
  if (!admin) return <NoAccess />;
  const { data, error } = await admin.supabase.from("genres").select("id, slug, name, sort_order, group_name, event_genres ( count )").order("sort_order").order("name");
  if (error) return <p className="text-danger">Laden lukte niet: {error.message}</p>;
  const genres = data as unknown as Genre[];

  return (
    <div className="max-w-3xl">
      <ActionForm action={saveGenre} className="mb-6 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface p-4">
        <label htmlFor="new-genre" className="text-sm font-medium">
          Nieuw genre
        </label>
        <input id="new-genre" name="name" maxLength={40} required placeholder="bv. Acid" className={`${input} flex-1`} />
        <GroupSelect label="Groep" />
        <input name="sort_order" type="number" defaultValue={(genres.at(-1)?.sort_order ?? 0) + 1} aria-label="Volgnummer" className={`${input} w-20`} />
        <Submit>Toevoegen</Submit>
      </ActionForm>
      <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
        {genres.map((g) => {
          const used = g.event_genres[0]?.count ?? 0;
          return (
            <li key={g.id} className="flex flex-wrap items-center gap-2 p-3">
              <ActionForm action={saveGenre} className="flex flex-1 flex-wrap items-center gap-2">
                <input type="hidden" name="id" value={g.id} />
                <input name="sort_order" type="number" defaultValue={g.sort_order} aria-label={`Volgnummer ${g.name}`} className={`${input} w-20`} />
                <input name="name" defaultValue={g.name} maxLength={40} aria-label={`Naam ${g.name}`} className={`${input} min-w-0 flex-1`} />
                <GroupSelect label={`Groep ${g.name}`} value={g.group_name} />
                <span className="w-24 text-xs text-silver">{used} events</span>
                <Submit variant="outline">Opslaan</Submit>
              </ActionForm>
              <form action={deleteGenre}>
                <input type="hidden" name="id" value={g.id} />
                <ConfirmSubmit confirmLabel={used ? `Ja, van ${used} events weghalen` : "Ja, zeker"}>Verwijderen</ConfirmSubmit>
              </form>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function GroupSelect({ label, value }: { label: string; value?: string | null }) {
  const groups = value && !GENRE_GROUP_NAMES.includes(value) ? [...GENRE_GROUP_NAMES, value] : GENRE_GROUP_NAMES;
  return (
    <select name="group_name" defaultValue={value ?? GENRE_GROUP_NAMES.at(-1)} aria-label={label} className={`${input} w-44`}>
      {groups.map((g) => (
        <option key={g} value={g}>
          {g}
        </option>
      ))}
    </select>
  );
}
