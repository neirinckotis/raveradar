"use client";

import { EyeIcon, ShieldIcon } from "@/components/ui/icons";
import { buttonClasses } from "@/components/ui/button";
import { switchViewAsUser, useAuth } from "./auth-provider";

/** Button in Beheer: look at the site the way a normal signed-in raver sees it. */
export function ViewAsUserButton() {
  const auth = useAuth();
  if (auth.status !== "in" || auth.realRole !== "admin" || auth.viewingAsUser) return null;
  return (
    <button type="button" onClick={() => switchViewAsUser(true, "/")} className={buttonClasses({ variant: "outline", size: "sm" })}>
      <EyeIcon /> Bekijk als gebruiker
    </button>
  );
}

/** Bar on every page while "Bekijk als gebruiker" is on, with the way back. */
export function ViewAsUserBar() {
  const auth = useAuth();
  if (auth.status !== "in" || !auth.viewingAsUser) return null;
  const backTo = auth.realRole === "admin" ? "/admin" : "/account";
  return (
    <div role="status" className="relative z-50 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 bg-lime px-4 py-2.5 text-sm font-medium text-midnight">
      <span className="flex items-center gap-2">
        <EyeIcon className="size-4" /> Je bekijkt de site als gewone gebruiker
      </span>
      <button
        type="button"
        onClick={() => switchViewAsUser(false, backTo)}
        className="inline-flex items-center gap-1.5 rounded-md bg-midnight px-3 py-1.5 text-white hover:bg-surface"
      >
        <ShieldIcon className="size-4" /> {auth.realRole === "admin" ? "Terug naar beheer" : "Stoppen"}
      </button>
    </div>
  );
}
