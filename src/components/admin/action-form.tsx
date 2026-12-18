"use client";

import { useActionState, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionResult } from "@/lib/actions/admin";
import { buttonClasses, type ButtonVariant } from "@/components/ui/button";
import { LogoLoader } from "@/components/ui/logo-loader";
import { cn } from "@/lib/cn";

/** Form for an admin action that reports back ("Opgeslagen." / error) right below it. */
export function ActionForm({
  action,
  children,
  className,
}: {
  action: (state: ActionResult, form: FormData) => Promise<ActionResult>;
  children: ReactNode;
  className?: string;
}) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className={className}>
      {children}
      {(state.error || state.ok) && (
        <p role={state.error ? "alert" : "status"} className={cn("basis-full text-sm", state.error ? "text-danger" : "text-lime")}>
          {state.error ?? state.ok}
        </p>
      )}
    </form>
  );
}

/** Submit button that shows a spinner while its form is busy. */
export function Submit({
  children,
  variant = "primary",
  size = "sm",
  name,
  value,
  className,
}: {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  name?: string;
  value?: string;
  className?: string;
}) {
  const { pending, data } = useFormStatus();
  // With several submit buttons in one form, only the one that was pressed spins.
  const mine = pending && (!name || data?.get(name) === value);
  return (
    <button type="submit" name={name} value={value} disabled={pending} className={buttonClasses({ variant, size, className })}>
      {mine && <LogoLoader size={14} label="" tone="current" />}
      {children}
    </button>
  );
}

/** Two-step submit for destructive actions: first click asks "Zeker?". */
/** question: shown (with its fields) only after the first click, above the confirm buttons. */
export function ConfirmSubmit({
  children,
  confirmLabel = "Ja, zeker",
  className,
  question,
}: {
  children: ReactNode;
  confirmLabel?: string;
  className?: string;
  question?: ReactNode;
}) {
  const [armed, setArmed] = useState(false);
  if (!armed) {
    return (
      <button type="button" onClick={() => setArmed(true)} className={cn(buttonClasses({ variant: "ghost", size: "sm" }), "text-danger hover:text-danger", className)}>
        {children}
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {question}
      <button type="submit" className={cn(buttonClasses({ size: "sm" }), "bg-danger text-white hover:bg-danger/80")}>
        {confirmLabel}
      </button>
      <button type="button" onClick={() => setArmed(false)} className={buttonClasses({ variant: "ghost", size: "sm" })}>
        Annuleren
      </button>
    </span>
  );
}

/** Small round icon-only submit button (label is read out and shown as tooltip). */
export function IconSubmit({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      title={label}
      aria-label={label}
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-line-strong text-white transition hover:border-lime hover:text-lime disabled:opacity-60",
        className,
      )}
    >
      {pending ? <LogoLoader size={14} label="" tone="current" /> : children}
    </button>
  );
}
