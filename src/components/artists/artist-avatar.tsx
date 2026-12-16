import Image from "next/image";
import { cn } from "@/lib/cn";

/** Round DJ photo, or initials on a dark disc when there is no photo yet. */
export function ArtistAvatar({ name, photoUrl, className }: { name: string; photoUrl?: string; className?: string }) {
  const initials = name
    .replace(/^demo\s+/i, "")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-full border border-line-strong bg-surface-raised", className)}>
      {photoUrl ? (
        <Image src={photoUrl} alt="" fill sizes="160px" className="object-cover" />
      ) : (
        <span aria-hidden="true" className="font-bold tracking-tight text-lime">
          {initials}
        </span>
      )}
    </div>
  );
}
