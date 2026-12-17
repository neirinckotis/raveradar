import { cn } from "@/lib/cn";
import { completenessLevel, type CompletenessPart } from "@/lib/artists/profile";

const BAR = { low: "bg-danger", mid: "bg-white/70", good: "bg-lime/70", full: "bg-lime" } as const;
const TEXT = { low: "text-danger", mid: "text-white", good: "text-lime/80", full: "text-lime" } as const;

/** Progress bar + label ("72% — Goed gevuld"). */
export function CompletenessMeter({ score, className }: { score: number; className?: string }) {
  const level = completenessLevel(score);
  return (
    <div className={cn("flex min-w-40 flex-col gap-1", className)}>
      <span className={cn("text-xs font-semibold", TEXT[level.tone])}>
        {score}% — {level.label}
      </span>
      <span className="h-1.5 w-full overflow-hidden rounded-full bg-surface-raised" role="progressbar" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100} aria-label="Volledigheid van het profiel">
        <span className={cn("block h-full rounded-full", BAR[level.tone])} style={{ width: `${score}%` }} />
      </span>
    </div>
  );
}

/** "Profielfoto: aanwezig · Spotify: ontbreekt" as a compact checklist. */
export function CompletenessParts({ parts }: { parts: CompletenessPart[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3 lg:grid-cols-5">
      {parts.map((p) => (
        <li key={p.key} className="flex items-center justify-between gap-2">
          <span className="text-silver">
            {p.label} <span className="text-xs text-silver/60">({p.weight}%)</span>
          </span>
          <span className={p.score >= 1 ? "text-lime" : p.score > 0 ? "text-white" : "text-danger"}>
            {p.score >= 1 ? "aanwezig" : p.score > 0 ? "deels" : "ontbreekt"}
          </span>
        </li>
      ))}
    </ul>
  );
}
