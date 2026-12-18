import type { Metadata } from "next";
import { AdminPage, Empty, NoAccess } from "@/components/admin/admin-page";
import { ActionForm, Submit } from "@/components/admin/action-form";
import { getAdmin } from "@/lib/auth/server";
import { setUserRole } from "@/lib/actions/admin";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Gebruikers" };

type User = {
  id: string;
  email: string;
  display_name: string | null;
  city: string | null;
  role: "user" | "organizer" | "admin";
  created_at: string;
  last_sign_in_at: string | null;
  organizers: string | null;
};

const ROLES = [
  { value: "user", label: "Raver" },
  { value: "organizer", label: "Organisator" },
  { value: "admin", label: "Beheerder" },
];

export default function UsersPage({ searchParams }: PageProps<"/admin/gebruikers">) {
  return (
    <AdminPage title="Gebruikers" intro="Iedereen met een account. Beheerders hebben toegang tot dit dashboard, dus geef die rol enkel aan mensen die je vertrouwt.">
      <Users searchParams={searchParams} />
    </AdminPage>
  );
}

async function Users({ searchParams }: { searchParams: PageProps<"/admin/gebruikers">["searchParams"] }) {
  const admin = await getAdmin();
  if (!admin) return <NoAccess />;
  const q = String((await searchParams).q ?? "").trim().toLowerCase();
  const { data, error } = await admin.supabase.rpc("admin_list_users");
  if (error) return <p className="text-danger">Laden lukte niet: {error.message}</p>;
  const users = (data as User[]).filter((u) => !q || u.email.toLowerCase().includes(q) || (u.display_name ?? "").toLowerCase().includes(q));

  return (
    <>
      <form className="mb-6 flex gap-2" action="/admin/gebruikers">
        <input
          name="q"
          defaultValue={q}
          placeholder="Zoek op naam of e-mail"
          className="h-10 w-72 rounded-md border border-line-strong bg-surface px-3 text-sm focus:border-lime focus:outline-none"
        />
      </form>
      {users.length === 0 ? (
        <Empty>Geen gebruikers gevonden.</Empty>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
          {users.map((u) => (
            <li key={u.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {u.display_name ?? "Zonder naam"} {u.id === admin.viewer.id && <span className="text-sm font-normal text-lime">(jij)</span>}
                </p>
                <p className="truncate text-sm text-silver">{u.email}</p>
                <p className="text-xs text-silver">
                  Lid sinds {formatDateTime(u.created_at)}
                  {u.last_sign_in_at && ` · laatst ingelogd ${formatDateTime(u.last_sign_in_at)}`}
                  {u.city && ` · ${u.city}`}
                  {u.organizers && ` · organisator van ${u.organizers}`}
                </p>
              </div>
              {u.id === admin.viewer.id ? (
                <span className="text-sm text-silver">Beheerder</span>
              ) : (
                <ActionForm action={setUserRole} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={u.id} />
                  <label className="sr-only" htmlFor={`role-${u.id}`}>
                    Rol
                  </label>
                  <select
                    id={`role-${u.id}`}
                    name="role"
                    defaultValue={u.role}
                    className="h-9 rounded-md border border-line-strong bg-midnight px-3 text-sm focus:border-lime focus:outline-none"
                  >
                    {ROLES.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                  <Submit variant="outline">Rol opslaan</Submit>
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
