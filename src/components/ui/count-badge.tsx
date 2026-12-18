import { cn } from "@/lib/cn";

/** Small lime counter, e.g. open friend requests next to "Account". */
export function CountBadge({ count, className }: { count: number; className?: string }) {
  const label = count === 1 ? "1 vriendschapsverzoek" : `${count} vriendschapsverzoeken`;
  return (
    <span
      aria-label={label}
      title={label}
      className={cn("grid h-5 min-w-5 place-items-center rounded-full bg-lime px-1.5 text-xs font-bold leading-none text-midnight", className)}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}
