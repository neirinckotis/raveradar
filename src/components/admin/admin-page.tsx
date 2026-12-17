import { Suspense, type ReactNode } from "react";
import { PageLoader } from "@/components/ui/logo-loader";
import { ButtonLink } from "@/components/ui/button";

/** Page title + streamed admin content (which reads the session, so it sits behind Suspense). */
export function AdminPage({ title, intro, actions, children }: { title: string; intro?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          {intro && <p className="mt-2 max-w-2xl text-silver">{intro}</p>}
        </div>
        {actions}
      </div>
      <Suspense fallback={<PageLoader minHeight="40vh" />}>{children}</Suspense>
    </>
  );
}

export function NoAccess() {
  return (
    <div className="rounded-lg border border-line bg-surface p-6">
      <p className="text-lg font-semibold">Geen toegang</p>
      <p className="mt-1 text-silver">Deze pagina is enkel voor beheerders. Log in met een beheerdersaccount.</p>
      <ButtonLink href="/inloggen?volgende=/admin" className="mt-5">
        Inloggen
      </ButtonLink>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-line bg-surface px-6 py-10 text-center text-silver">{children}</p>;
}
