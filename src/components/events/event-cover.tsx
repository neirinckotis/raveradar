import Image from "next/image";
import { cn } from "@/lib/cn";
import { SUPABASE_URL } from "@/lib/supabase/config";

/**
 * Event cover image. When no cover is available we draw a quiet,
 * deterministic equalizer pattern instead of a stock photo.
 */
export function EventCover({
  name,
  seed,
  src,
  className,
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
}: {
  name: string;
  seed: string;
  src?: string;
  className?: string;
  sizes?: string;
}) {
  return (
    <div className={cn("relative aspect-[16/10] overflow-hidden bg-surface-raised", className)}>
      {src ? (
        // Images from other sites (e.g. not yet copied by the importer) are shown as they are.
        <Image src={src} alt="" fill sizes={sizes} unoptimized={!src.startsWith(`${SUPABASE_URL}/`)} className="object-cover" />
      ) : (
        <CoverPattern seed={seed} label={name} />
      )}
    </div>
  );
}

function hash(value: string) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function CoverPattern({ seed, label }: { seed: string; label: string }) {
  let h = hash(seed);
  const next = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    return (h % 1000) / 1000;
  };
  const count = 28;
  const bars = Array.from({ length: count }, (_, i) => {
    const wave = Math.sin((i / count) * Math.PI * (1.5 + next())) * 0.35 + 0.45;
    return Math.max(0.08, Math.min(0.92, wave + (next() - 0.5) * 0.35));
  });
  const highlight = Math.floor(next() * count);
  return (
    <svg viewBox={`0 0 ${count * 10} 160`} preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
      {bars.map((v, i) => {
        const height = v * 130;
        return (
          <rect
            key={i}
            x={i * 10 + 2.5}
            y={(160 - height) / 2}
            width={5}
            height={height}
            rx={2.5}
            fill={i === highlight ? "var(--color-lime)" : "var(--color-line)"}
          />
        );
      })}
      <title>{label}</title>
    </svg>
  );
}
