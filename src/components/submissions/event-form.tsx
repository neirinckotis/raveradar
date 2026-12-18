"use client";

import { useActionState } from "react";
import type { GenreOption } from "@/lib/genres/groups";
import { GenrePicker } from "@/components/forms/genre-picker";
import type { EventFormValues, FieldErrors } from "@/lib/submissions/payload";
import { EVENT_TYPES, PROVINCES } from "@/lib/taxonomy";
import { COUNTRIES, countryName } from "@/lib/regions";
import { FormSection, SelectField, TextArea, TextField } from "@/components/forms/fields";
import { ImageUpload } from "@/components/forms/image-upload";
import { FormMessage, SubmitButton } from "@/components/auth/ui";
import { buttonClasses } from "@/components/ui/button";

export type EventFormState = { errors?: FieldErrors; values?: EventFormValues; attempt?: number };

type Props = {
  action: (state: EventFormState, form: FormData) => Promise<EventFormState>;
  initial: EventFormValues;
  genres: GenreOption[];
  /** Organizers to pick from. */
  organizers: { id: string; name: string }[];
  /** Admins may also type any other organizer name; organizers can only pick their own. */
  allowOtherOrganizer?: boolean;
  uploadFolder: string;
  submitLabel: string;
  /** Extra hidden fields (e.g. the event being changed). */
  hidden?: Record<string, string>;
  /** Shown above the submit button. */
  footnote?: string;
  /** name/value sent with the main submit button (to tell several buttons apart). */
  submitValue?: { name: string; value: string };
  /** A second, outlined submit button next to the main one. */
  secondarySubmit?: { label: string; name: string; value: string };
};

export function EventForm({ action, initial, genres, organizers, allowOtherOrganizer = false, uploadFolder, submitLabel, hidden, footnote, submitValue, secondarySubmit }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = state.values ?? initial;
  const e = state.errors ?? {};

  return (
    // key: re-mount after a failed attempt so the fields show what was sent (React resets forms after an action).
    <form key={state.attempt ?? 0} action={formAction} className="flex flex-col gap-6" noValidate>
      {hidden && Object.entries(hidden).map(([k, val]) => <input key={k} type="hidden" name={k} value={val} />)}
      {e.form && <FormMessage>{e.form}</FormMessage>}

      <FormSection title="Het event">
        <TextField label="Naam van het event" name="name" defaultValue={v.name} error={e.name} maxLength={140} required />
        <SelectField
          label="Soort event"
          name="type"
          defaultValue={v.type}
          error={e.type}
          options={EVENT_TYPES.map((t) => ({ value: t, label: t }))}
        />
        <TextArea
          label="Beschrijving"
          name="description"
          optional
          defaultValue={v.description}
          maxLength={10000}
          hint="Wat mogen bezoekers verwachten? Sfeer, area's, praktische info."
        />
        <GenrePicker
          legend="Muziekgenres"
          name="genres"
          genres={genres}
          defaultValue={v.genres}
          hint="Kies er één of meer."
        />
        <TextArea
          label="Line-up"
          name="lineup"
          optional
          defaultValue={v.lineup}
          className="[&_textarea]:min-h-28"
          hint="Eén DJ per lijn, in speelvolgorde. Timetable bekend? Zet het speeluur voor de naam, bv. 23:00-01:00 Charlotte de Witte. Samen draaien: BLNK B2B EXPROZ (elk krijgt een eigen DJ-pagina). Hele nacht: Ben Klock (ANL), hele dag: (ADL). Nieuwe namen komen na goedkeuring bij de DJ's."
        />
        <ImageUpload name="cover_url" folder={uploadFolder} label="Coverfoto" defaultUrl={v.cover_url} error={e.cover_url} />
      </FormSection>

      <FormSection title="Wanneer">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="Datum" name="date" type="date" defaultValue={v.date} error={e.date} required />
          <TextField label="Startuur" name="start" type="time" defaultValue={v.start} error={e.start} required />
          <TextField
            label="Einduur"
            name="end"
            type="time"
            optional
            defaultValue={v.end}
            error={e.end}
            hint="Eindigt het na middernacht? Dan rekenen we automatisch met de volgende dag."
          />
          <TextField
            label="Einddatum"
            name="end_date"
            type="date"
            optional
            defaultValue={v.end_date}
            error={e.end_date}
            hint="Enkel nodig voor events van meerdere dagen."
          />
        </div>
      </FormSection>

      <FormSection title="Waar">
        <TextField label="Locatie" name="venue" defaultValue={v.venue} error={e.venue} placeholder="bv. Club Vaag" maxLength={120} />
        <TextField label="Straat en huisnummer" name="street" optional defaultValue={v.street} error={e.street} maxLength={120} />
        <div className="grid gap-5 sm:grid-cols-[10rem_1fr]">
          <TextField label="Postcode" name="postal_code" optional defaultValue={v.postal_code} error={e.postal_code} maxLength={10} />
          <TextField label="Stad of gemeente" name="city" defaultValue={v.city} error={e.city} maxLength={60} />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField
            label="Land"
            name="country"
            defaultValue={v.country || "BE"}
            error={e.country}
            hint="Buiten België komt het event in de feed van Nederland of Rest van de wereld."
            options={[
              ...COUNTRIES.map((c) => ({ value: c.code, label: c.name })),
              // A country an import found that is not in the list.
              ...(v.country && v.country !== "BE" && !countryName(v.country) ? [{ value: v.country, label: v.province || v.country }] : []),
            ]}
          />
          <SelectField
            label="Provincie"
            name="province"
            hint="Enkel voor events in België."
            defaultValue={v.country && v.country !== "BE" ? "" : v.province}
            error={e.province}
            placeholder="Kies een provincie"
            options={PROVINCES.map((p) => ({ value: p, label: p }))}
          />
        </div>
        {v.country && v.country !== "BE" && !countryName(v.country) && <input type="hidden" name="country_label" value={v.province} />}
      </FormSection>

      <FormSection title="Organisator en tickets">
        {!allowOtherOrganizer ? (
          <SelectField
            label="Organisator"
            name="organizer_id"
            defaultValue={v.organizer_id || organizers[0]?.id}
            error={e.organizer_name}
            options={organizers.map((o) => ({ value: o.id, label: o.name }))}
          />
        ) : organizers.length > 0 ? (
          <>
            <SelectField
              label="Organisator"
              name="organizer_id"
              defaultValue={v.organizer_id}
              placeholder="Andere organisator (vul hieronder in)"
              options={organizers.map((o) => ({ value: o.id, label: o.name }))}
            />
            <TextField
              label="Andere organisator"
              name="organizer_name"
              defaultValue={v.organizer_name}
              error={e.organizer_name}
              maxLength={120}
              hint="Enkel invullen als je hierboven niets kiest."
            />
          </>
        ) : (
          <TextField label="Organisator" name="organizer_name" defaultValue={v.organizer_name} error={e.organizer_name} maxLength={120} />
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="Ticketprijs vanaf (€)" name="price_from" optional inputMode="decimal" defaultValue={v.price_from} error={e.price_from} placeholder="bv. 15" />
          <TextField label="Minimumleeftijd" name="min_age" optional inputMode="numeric" defaultValue={v.min_age} error={e.min_age} placeholder="bv. 18" />
        </div>
        <TextField label="Ticketlink" name="ticket_url" optional type="url" defaultValue={v.ticket_url} error={e.ticket_url} placeholder="https://" />
        <TextField label="Website" name="website_url" optional type="url" defaultValue={v.website_url} error={e.website_url} placeholder="https://" />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="Instagram" name="instagram" optional defaultValue={v.instagram} error={e.instagram} placeholder="link of @naam" />
          <TextField label="Facebook" name="facebook" optional defaultValue={v.facebook} error={e.facebook} placeholder="link naar event of pagina" />
        </div>
      </FormSection>

      {footnote && <p className="text-sm text-silver">{footnote}</p>}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SubmitButton pending={pending} className="sm:w-auto" name={submitValue?.name} value={submitValue?.value}>
          {submitLabel}
        </SubmitButton>
        {secondarySubmit && (
          <button
            type="submit"
            name={secondarySubmit.name}
            value={secondarySubmit.value}
            disabled={pending}
            className={buttonClasses({ variant: "outline", size: "lg", className: "w-full sm:w-auto" })}
          >
            {secondarySubmit.label}
          </button>
        )}
      </div>
    </form>
  );
}
