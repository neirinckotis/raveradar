import Image from "next/image";
import { cn } from "@/lib/cn";

/**
 * Round DJ picture: the real photo first, else the illustrated avatar from the
 * DJ Avatar Studio, else initials on a dark disc.
 */
export function ArtistAvatar({ name, photoUrl, avatarUrl, className }: { name: string; photoUrl?: string; avatarUrl?: string; className?: string }) {
  const src = photoUrl || avatarUrl;
  const initials = name
    .replace(/^demo\s+/i, "")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-full border border-line-strong bg-surface-raised", className)}>
      {src ? (
        <Image src={src} alt="" fill sizes="240px" className="object-cover" />
      ) : (
        <span aria-hidden="true" className="font-bold tracking-tight text-lime">
          {initials}
        </span>
      )}
    </div>
  );
}
