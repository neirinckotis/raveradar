import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, Empty, NoAccess } from "@/components/admin/admin-page";
import { ActionForm, ConfirmSubmit, Submit } from "@/components/admin/action-form";
import { StatusTag } from "@/components/ui/status-tag";
import { Tag } from "@/components/ui/tag";
import { TextArea, TextField } from "@/components/forms/fields";
import { ImageUpload } from "@/components/forms/image-upload";
import { getAdmin } from "@/lib/auth/server";
import { deleteOrganizer, reviewOrganizer, saveOrganizer } from "@/lib/actions/admin";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Organisatoren" };

type Org = {
  id: string;
  slug: string;
  name: string;
  status: string;
  description: string | null;
  logo_url: string | null;
  website_url: string | null;
  instagram: string | null;
  facebook: string | null;
  owner_id: string | null;
  is_demo: boolean;
  created_at: string;
  events: { count: number }[];
};

export default function AdminOrganizersPage() {
  return (
    <AdminPage title="Organisatoren" intro="Keur aanvragen goed, pas profielen aan of voeg zelf een organisator toe.">
      <Organizers />
    </AdminPage>
  );
}

function OrgFields({ org, folder }: { org?: Org; folder: string }) {
  const k = (n: string) => `${org?.id ?? "new"}-${n}`;
  return (
    <>
      {org && <input type="hidden" name="id" value={org.id} />}
      <TextField label="Naam" name="name" id={k("name")} defaultValue={org?.name} maxLength={120} required />
      <TextArea label="Beschrijving" name="description" id={k("description")} optional defaultValue={org?.description ?? ""} maxLength={5000} />
      <ImageUpload name="logo_url" folder={folder} label="Logo" defaultUrl={org?.logo_url ?? ""} shape="square" crop="circle" hint="Na het kiezen plaats je de afbeelding zelf in de cirkel zoals ze op de kaart en de clubpagina komt." />
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Website" name="website_url" id={k("website_url")} optional defaultValue={org?.website_url ?? ""} />
        <TextField label="Instagram" name="instagram" id={k("instagram")} optional defaultValue={org?.instagram ?? ""} />
        <TextField label="Facebook" name="facebook" id={k("facebook")} optional defaultValue={org?.facebook ?? ""} />
      </div>
      {org && (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Webadres (slug)" name="slug" id={k("slug")} optional defaultValue={org.slug} hint={`raves.be/organisatoren/${org.slug}`} />
          <TextField label="Eigenaar wijzigen" name="owner_email" id={k("owner_email")} optional type="email" placeholder="e-mailadres van een account" hint="Die persoon kan dan het profiel beheren." />
        </div>
      )}
    </>
  );
}

async function Organizers() {
  const admin = await getAdmin();
  if (!admin) return <NoAccess />;
  const [{ data, error }, { data: users }] = await Promise.all([
    admin.supabase
      .from("organizers")
      .select("id, slug, name, status, description, logo_url, website_url, instagram, facebook, owner_id, is_demo, created_at, events ( count )")
      .order("status")
      .order("name")
      .limit(1000),
    admin.supabase.rpc("admin_list_users"),
  ]);
  if (error) return <p className="text-danger">Laden lukte niet: {error.message}</p>;
  const emails = new Map(((users ?? []) as { id: string; email: string }[]).map((u) => [u.id, u.email]));
  const orgs = data as unknown as Org[];
  const pending = orgs.filter((o) => o.status === "pending");
  const rest = orgs.filter((o) => o.status !== "pending");

  return (
    <div className="flex flex-col gap-10">
      <section>
        <h2 className="mb-4 text-xl font-semibold">Aanvragen</h2>
        {pending.length === 0 ? (
          <Empty>Geen openstaande aanvragen.</Empty>
        ) : (
          <ul className="flex flex-col gap-4">
            {pending.map((o) => (
              <li key={o.id} className="rounded-lg border border-lime/40 bg-surface p-5">
                <p className="text-xl font-semibold">{o.name}</p>
                <p className="text-sm text-silver">
                  Aangevraagd {formatDateTime(o.created_at)} door {o.owner_id ? emails.get(o.owner_id) ?? "onbekend" : "onbekend"}
                </p>
                {(() => {
                  const same = rest.find((x) => x.status === "approved" && x.name.toLowerCase() === o.name.toLowerCase());
                  if (!same) return null;
                  return same.owner_id ? (
                    <p className="mt-2 text-sm text-amber-200">
                      Er bestaat al een organisator met deze naam, beheerd door {emails.get(same.owner_id) ?? "iemand anders"}. Is dit dezelfde organisatie? Kijk het eerst na.
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-lime">
                      Er bestaat al een organisator met deze naam ({same.events[0]?.count ?? 0} events). Bij goedkeuren wordt deze persoon daar de beheerder van.
                    </p>
                  );
                })()}
                {o.description && <p className="mt-3 whitespace-pre-line text-sm">{o.description}</p>}
                <p className="mt-3 flex flex-wrap gap-3 text-sm">
                  {[
                    ["Website", o.website_url],
                    ["Instagram", o.instagram],
                    ["Facebook", o.facebook],
                  ].map(([label, href]) =>
                    href ? (
                      <a key={label} href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-lime underline">
                        {label}
                      </a>
                    ) : null,
                  )}
                </p>
                <form action={reviewOrganizer} className="mt-4 flex gap-2">
                  <input type="hidden" name="id" value={o.id} />
                  <Submit name="decision" value="approved">
                    Goedkeuren
                  </Submit>
                  <Submit name="decision" value="rejected" variant="outline">
                    Afwijzen
                  </Submit>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold">Alle organisatoren</h2>
        </div>
        <details className="mb-4 rounded-lg border border-line bg-surface p-5">
          <summary className="cursor-pointer font-medium text-lime">Organisator toevoegen</summary>
          <ActionForm action={saveOrganizer} className="mt-5 flex flex-col gap-4">
            <OrgFields folder={`organizers-admin/${admin.viewer.id}`} />
            <Submit size="md" className="self-start">
              Toevoegen
            </Submit>
          </ActionForm>
        </details>
        {rest.length === 0 ? (
          <Empty>Nog geen organisatoren.</Empty>
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
            {rest.map((o) => (
              <li key={o.id} className="p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusTag status={o.status} />
                  {o.is_demo && <Tag tone="demo">DEMO</Tag>}
                  <span className="font-semibold">{o.name}</span>
                  <span className="text-sm text-silver">
                    · {o.events[0]?.count ?? 0} events
                    {o.owner_id && ` · beheerd door ${emails.get(o.owner_id) ?? "onbekend"}`}
                  </span>
                  <span className="ml-auto flex items-center gap-1">
                    {o.status === "approved" && (
                      <Link href={`/organisatoren/${o.slug}`} className="px-2 text-sm text-silver hover:text-white">
                        Pagina
                      </Link>
                    )}
                    {o.status === "rejected" && (
                      <form action={reviewOrganizer}>
                        <input type="hidden" name="id" value={o.id} />
                        <Submit name="decision" value="approved" variant="ghost">
                          Toch goedkeuren
                        </Submit>
                      </form>
                    )}
                    <ActionForm action={deleteOrganizer} className="flex flex-wrap items-center justify-end gap-1">
                      <input type="hidden" name="id" value={o.id} />
                      <ConfirmSubmit>Verwijderen</ConfirmSubmit>
                    </ActionForm>
                  </span>
                </div>
                <details className="mt-2">
                  <summary className="cursor-pointer text-sm text-lime">Bewerken</summary>
                  <ActionForm action={saveOrganizer} className="mt-4 flex flex-col gap-4">
                    <OrgFields org={o} folder={`organizers/${o.id}`} />
                    <Submit size="md" className="self-start">
                      Opslaan
                    </Submit>
                  </ActionForm>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
