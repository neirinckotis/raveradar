import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Props = { children: ReactNode; tone?: "default" | "accent" | "demo"; className?: string };

const tones = {
  default: "border-line text-silver",
  accent: "border-lime/40 text-lime",
  demo: "border-transparent bg-white text-midnight",
};

/** Small label for genres, statuses and the DEMO marker. */
export function Tag({ children, tone = "default", className }: Props) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-sm border px-2 text-xs font-medium tracking-wide",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
