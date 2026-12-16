"use client";

import { useState } from "react";
import { CheckIcon, ShareIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

/** Uses the native share sheet on phones, otherwise copies the link. */
export function ShareButton({ path, title, className }: { path: string; title: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = new URL(path, window.location.origin).toString();
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // user closed the share sheet
      }
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={share}
      aria-label={copied ? "Link gekopieerd" : `Deel ${title}`}
      className={cn(
        "relative z-10 grid size-10 place-items-center rounded-full border border-line-strong text-white transition-colors hover:border-silver",
        copied && "border-lime/50 text-lime",
        className,
      )}
    >
      {copied ? <CheckIcon className="size-[18px]" /> : <ShareIcon className="size-[18px]" />}
      <span aria-live="polite" className="sr-only">
        {copied ? "Link gekopieerd" : ""}
      </span>
    </button>
  );
}
