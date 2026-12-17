import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export const inputClasses =
  "w-full rounded-md border border-line-strong bg-surface px-4 text-white placeholder:text-silver/70 hover:border-silver focus:border-lime focus:outline-none aria-[invalid=true]:border-danger";

type Base = { label: string; name: string; id?: string; hint?: ReactNode; error?: string; className?: string; optional?: boolean };

function Wrap({ label, name, id, hint, error, className, optional, children }: Base & { children: ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={id ?? `f-${name}`} className="text-sm font-medium">
        {label}
        {optional && <span className="font-normal text-silver"> (optioneel)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id ?? `f-${name}`}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id ?? `f-${name}`}-hint`} className="text-xs text-silver">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

const describedBy = (fid: string, error?: string, hint?: ReactNode) => (error ? `${fid}-error` : hint ? `${fid}-hint` : undefined);

export function TextField({ label, name, id, hint, error, className, optional, ...props }: Base & Omit<ComponentProps<"input">, "name">) {
  return (
    <Wrap {...{ label, name, id, hint, error, className, optional }}>
      <input
        id={id ?? `f-${name}`}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id ?? `f-${name}`, error, hint)}
        className={cn(inputClasses, "h-12")}
        {...props}
      />
    </Wrap>
  );
}

export function TextArea({ label, name, id, hint, error, className, optional, ...props }: Base & Omit<ComponentProps<"textarea">, "name">) {
  return (
    <Wrap {...{ label, name, id, hint, error, className, optional }}>
      <textarea
        id={id ?? `f-${name}`}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id ?? `f-${name}`, error, hint)}
        className={cn(inputClasses, "min-h-32 py-3 leading-relaxed")}
        {...props}
      />
    </Wrap>
  );
}

export function SelectField({
  label,
  name,
  id,
  hint,
  error,
  className,
  optional,
  options,
  placeholder,
  ...props
}: Base & Omit<ComponentProps<"select">, "name"> & { options: { value: string; label: string }[]; placeholder?: string }) {
  return (
    <Wrap {...{ label, name, id, hint, error, className, optional }}>
      <select
        id={id ?? `f-${name}`}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id ?? `f-${name}`, error, hint)}
        className={cn(inputClasses, "h-12 appearance-none bg-[length:12px] bg-[right_1rem_center] bg-no-repeat pr-10")}
        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%23a1a1aa' stroke-width='1.6'/%3E%3C/svg%3E\")" }}
        {...props}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Wrap>
  );
}

/** Toggle chips backed by checkboxes (multi select). */
export function CheckboxChips({
  legend,
  name,
  options,
  defaultValue = [],
  error,
  hint,
}: {
  legend: string;
  name: string;
  options: { value: string; label: string }[];
  defaultValue?: string[];
  error?: string;
  hint?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className="cursor-pointer">
            <input type="checkbox" name={name} value={o.value} defaultChecked={defaultValue.includes(o.value)} className="peer sr-only" />
            <span className="inline-flex h-10 items-center rounded-full border border-line-strong px-4 text-sm text-silver transition-colors hover:border-silver hover:text-white peer-checked:border-lime peer-checked:bg-lime peer-checked:text-midnight peer-focus-visible:outline-2 peer-focus-visible:outline-lime">
              {o.label}
            </span>
          </label>
        ))}
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : hint && <p className="text-xs text-silver">{hint}</p>}
    </fieldset>
  );
}

export function FormSection({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {intro && <p className="mt-1 text-sm text-silver">{intro}</p>}
      <div className="mt-5 flex flex-col gap-5">{children}</div>
    </section>
  );
}
