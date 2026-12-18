import type { Metadata } from "next";
import { AdminPage, NoAccess } from "@/components/admin/admin-page";
import { ActionForm, ConfirmSubmit, Submit } from "@/components/admin/action-form";
import { getAdmin } from "@/lib/auth/server";
import { deleteGenre, deleteGenreGroup, saveGenre, saveGenreGroup } from "@/lib/actions/admin";
import { GENRE_GROUP_NAMES } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "Genres" };

type Genre = { id: number; slug: string; name: string; sort_order: number; group_name: string | null; event_genres: { count: number }[] };
type Group = { id: number | null; name: string; sort_order: number };

const input = "h-9 rounded-md border border-line-strong bg-midnight px-3 text-sm focus:border-lime focus:outline-none";

export default function AdminGenresPage() {
  return (
    <AdminPage
      title="Genres"
      intro="De categorieën en genres in de genre-filter, op events en bij DJ's. Een lager volgnummer staat eerder in de lijst."
    >
      <Genres />
    </AdminPage>
  );
}

async function Genres() {
  const admin = await getAdmin();
  if (!admin) return <NoAccess />;
  const [genresRes, groupsRes] = await Promise.all([
    admin.supabase.from("genres").select("id, slug, name, sort_order, group_name, event_genres ( count )").order("sort_order").order("name"),
    admin.supabase.from("genre_groups").select("id, name, sort_order").order("sort_order").order("name"),
  ]);
  if (genresRes.error) return <p className="text-danger">Laden lukte niet: {genresRes.error.message}</p>;
  const genres = genresRes.data as unknown as Genre[];
  // Without the categories table (SQL not run yet): the built-in list, read-only.
  const tableReady = !groupsRes.error;
  const groups: Group[] = tableReady && groupsRes.data.length ? groupsRes.data : GENRE_GROUP_NAMES.map((name, i) => ({ id: null, name, sort_order: i }));
  const groupNames = groups.map((g) => g.name);
  const loose = genres.filter((g) => !g.group_name || !groupNames.includes(g.group_name));

  return (
    <div className="flex max-w-3xl flex-col gap-10">
      {/* ---------- categories ---------- */}
      <section>
        <h2 className="mb-1 text-xl font-semibold">Categorieën</h2>
        <p className="mb-4 text-sm text-silver">De hoofdgroepen in de genre-filter. Een nieuwe naam geldt meteen voor al zijn genres.</p>
        {tableReady ? (
          <>
            <ActionForm action={saveGenreGroup} className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface p-4">
              <label htmlFor="new-group" className="text-sm font-medium">
                Nieuwe categorie
              </label>
              <input id="new-group" name="name" maxLength={40} required placeholder="bv. Disco & Funk" className={`${input} flex-1`} />
              <input name="sort_order" type="number" defaultValue={(groups.at(-1)?.sort_order ?? 0) + 1} aria-label="Volgnummer" className={`${input} w-20`} />
              <Submit>Toevoegen</Submit>
            </ActionForm>
            <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
              {groups.map((grp) => {
                const n = genres.filter((g) => g.group_name === grp.name).length;
                const others = groupNames.filter((x) => x !== grp.name);
                return (
                  <li key={grp.id ?? grp.name} className="flex flex-wrap items-center gap-2 p-3">
                    <ActionForm action={saveGenreGroup} className="flex flex-1 flex-wrap items-center gap-2">
                      <input type="hidden" name="id" value={grp.id ?? ""} />
                      <input name="sort_order" type="number" defaultValue={grp.sort_order} aria-label={`Volgnummer ${grp.name}`} className={`${input} w-20`} />
                      <input name="name" defaultValue={grp.name} maxLength={40} aria-label={`Naam ${grp.name}`} className={`${input} min-w-0 flex-1`} />
                      <span className="w-20 text-xs text-silver">{n} genres</span>
                      <Submit variant="outline">Opslaan</Submit>
                    </ActionForm>
                    <ActionForm action={deleteGenreGroup} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="id" value={grp.id ?? ""} />
                      <input type="hidden" name="name" value={grp.name} />
                      <ConfirmSubmit
                        confirmLabel={n ? "Verwijderen en verhuizen" : "Ja, verwijderen"}
                        question={
                          n > 0 && others.length > 0 ? (
                            <label className="flex flex-wrap items-center gap-2 text-sm">
                              <span>Naar welke categorie moeten de {n} genres van {grp.name} verhuizen?</span>
                              <select name="move_to" defaultValue={others.at(-1)} className={`${input} w-56`}>
                                {others.map((o) => (
                                  <option key={o} value={o}>
                                    {o}
                                  </option>
                                ))}
                              </select>
                            </label>
                          ) : (
                            <span className="text-sm">{grp.name} verwijderen?</span>
                          )
                        }
                      >
                        Verwijderen
                      </ConfirmSubmit>
                    </ActionForm>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <p className="rounded-lg border border-line bg-surface p-4 text-sm text-silver">
            Categorieën beheren kan zodra de nieuwste SQL in Supabase gedraaid is.
          </p>
        )}
      </section>

      {/* ---------- genres per category ---------- */}
      <section>
        <h2 className="mb-1 text-xl font-semibold">Genres</h2>
        <p className="mb-4 text-sm text-silver">Kies bij elk genre zijn categorie. Verwijderen haalt het genre ook van events en DJ&apos;s.</p>
        <ActionForm action={saveGenre} className="mb-6 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface p-4">
          <label htmlFor="new-genre" className="text-sm font-medium">
            Nieuw genre
          </label>
          <input id="new-genre" name="name" maxLength={40} required placeholder="bv. Acid" className={`${input} flex-1`} />
          <GroupSelect label="Categorie" groups={groupNames} />
          <input name="sort_order" type="number" defaultValue={(genres.at(-1)?.sort_order ?? 0) + 1} aria-label="Volgnummer" className={`${input} w-20`} />
          <Submit>Toevoegen</Submit>
        </ActionForm>
        <div className="flex flex-col gap-6">
          {[...groups.map((grp) => ({ title: grp.name, items: genres.filter((g) => g.group_name === grp.name) })), { title: "Zonder categorie", items: loose }]
            .filter((section) => section.items.length)
            .map((section) => (
              <div key={section.title}>
                <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-lime">{section.title}</h3>
                <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
                  {section.items.map((g) => {
                    const used = g.event_genres[0]?.count ?? 0;
                    return (
                      <li key={g.id} className="flex flex-wrap items-center gap-2 p-3">
                        <ActionForm action={saveGenre} className="flex flex-1 flex-wrap items-center gap-2">
                          <input type="hidden" name="id" value={g.id} />
                          <input name="sort_order" type="number" defaultValue={g.sort_order} aria-label={`Volgnummer ${g.name}`} className={`${input} w-20`} />
                          <input name="name" defaultValue={g.name} maxLength={40} aria-label={`Naam ${g.name}`} className={`${input} min-w-0 flex-1`} />
                          <GroupSelect label={`Categorie ${g.name}`} groups={groupNames} value={g.group_name} />
                          <span className="w-20 text-xs text-silver">{used} events</span>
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
            ))}
        </div>
      </section>
    </div>
  );
}

function GroupSelect({ label, groups, value }: { label: string; groups: string[]; value?: string | null }) {
  const options = value && !groups.includes(value) ? [...groups, value] : groups;
  return (
    <select name="group_name" defaultValue={value ?? groups.at(-1)} aria-label={label} className={`${input} w-48`}>
      {options.map((g) => (
        <option key={g} value={g}>
          {g}
        </option>
      ))}
    </select>
  );
}
