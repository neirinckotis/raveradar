import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

/**
 * The five logo bars, bouncing like an equalizer while something loads.
 * Shows the still logo for people who prefer reduced motion.
 * Proportions match the logo icon (74 units high, bars 13 wide, 22 apart).
 */
const BARS = [
  // min * h stays >= the bar width (13), so a bar never gets shorter than a dot.
  { h: 23, speed: "0.82s", delay: "-0.35s", min: 0.6 },
  { h: 48, speed: "1.04s", delay: "-0.6s", min: 0.3 },
  { h: 74, speed: "0.9s", delay: "-0.1s", min: 0.35 },
  { h: 42, speed: "1.12s", delay: "-0.8s", min: 0.32 },
  { h: 23, speed: "0.86s", delay: "-0.5s", min: 0.6 },
];

export function LogoLoader({
  size = 40,
  label = "Laden…",
  className,
  tone = "lime",
  playing = true,
}: {
  /** Height in pixels. */
  size?: number;
  /** Screen reader text; pass "" when a parent already announces loading. */
  label?: string;
  className?: string;
  tone?: "lime" | "current";
  /** false shows the still logo bars. */
  playing?: boolean;
}) {
  const unit = size / 74;
  return (
    <span role={label ? "status" : undefined} className={cn("inline-flex items-center", className)} style={{ height: size, gap: unit * 9 }}>
      {BARS.map((bar, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={cn("block rounded-full", playing && "eq-bar", tone === "lime" ? "bg-lime" : "bg-current")}
          style={
            {
              width: unit * 13,
              height: unit * bar.h,
              "--eq-h": `${unit * bar.h}px`,
              "--eq-speed": bar.speed,
              "--eq-delay": bar.delay,
              "--eq-min": bar.min,
            } as CSSProperties
          }
        />
      ))}
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}

/** Centered loader for whole pages or sections. */
export function PageLoader({ className, minHeight = "50vh" }: { className?: string; minHeight?: string }) {
  return (
    <div className={cn("flex items-center justify-center", className)} style={{ minHeight }}>
      <LogoLoader size={56} />
    </div>
  );
}
