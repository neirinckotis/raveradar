import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";

export function PageHeader({ eyebrow, title, intro, children }: { eyebrow?: string; title: string; intro?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-8">
      {eyebrow && <p className="mb-2 text-sm font-semibold uppercase tracking-[0.3em] text-lime">{eyebrow}</p>}
      <h1 className=" text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
      {intro && <p className="mt-3 max-w-2xl text-silver">{intro}</p>}
      {children}
    </header>
  );
}

/** Shown instead of a page that needs an account. */
export function LoginRequired({ next, text }: { next: string; text: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-6">
      <p className="text-lg font-semibold">Log eerst in</p>
      <p className="mt-1 text-silver">{text}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <ButtonLink href={`/inloggen?volgende=${encodeURIComponent(next)}`}>Inloggen</ButtonLink>
        <ButtonLink href="/registreren" variant="outline">
          Account maken
        </ButtonLink>
      </div>
    </div>
  );
}
