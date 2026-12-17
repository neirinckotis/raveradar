"use client";

import { useActionState } from "react";
import type { OrganizerFormState } from "@/lib/actions/submissions";
import { TextArea, TextField } from "@/components/forms/fields";
import { ImageUpload } from "@/components/forms/image-upload";
import { FormMessage, SubmitButton } from "@/components/auth/ui";

export type OrganizerValues = {
  id?: string;
  name: string;
  description: string;
  website_url: string;
  instagram: string;
  facebook: string;
  other_links: string;
  logo_url: string;
};

export function OrganizerForm({
  action,
  initial,
  submitLabel,
  logoFolder,
}: {
  action: (state: OrganizerFormState, form: FormData) => Promise<OrganizerFormState>;
  initial: OrganizerValues;
  submitLabel: string;
  /** Storage folder for the logo; without one there is no logo upload (e.g. before approval). */
  logoFolder?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-col gap-5">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      {state.error && <FormMessage>{state.error}</FormMessage>}
      {state.ok && <FormMessage tone="success">{state.ok}</FormMessage>}
      <TextField label="Naam van je organisatie of collectief" name="name" defaultValue={initial.name} maxLength={120} required />
      <TextArea
        label="Over jullie"
        name="description"
        optional
        defaultValue={initial.description}
        maxLength={5000}
        hint="Wie zijn jullie, welke events organiseren jullie, waar?"
      />
      {logoFolder && <ImageUpload name="logo_url" folder={logoFolder} label="Logo" defaultUrl={initial.logo_url} shape="square" crop="circle" hint="Na het kiezen plaats je de afbeelding zelf in de cirkel zoals ze op de kaart en de clubpagina komt." />}
      <TextField label="Website" name="website_url" optional defaultValue={initial.website_url} placeholder="https://" />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Instagram" name="instagram" optional defaultValue={initial.instagram} placeholder="link of @naam" />
        <TextField label="Facebook" name="facebook" optional defaultValue={initial.facebook} placeholder="link of paginanaam" />
      </div>
      <TextField
        label="Andere links"
        name="other_links"
        optional
        defaultValue={initial.other_links}
        hint="Bv. TikTok, SoundCloud, Resident Advisor. Zet een spatie tussen meerdere links."
      />
      <SubmitButton pending={pending} className="sm:w-auto sm:self-start">
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
