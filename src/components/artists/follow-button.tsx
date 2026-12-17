"use client";

import { CheckIcon, UserPlusIcon } from "@/components/ui/icons";
import { toggleFollow, useIsFollowing } from "@/lib/following";
import { cn } from "@/lib/cn";

/** Follow a DJ: stored in the account, or on this device when logged out. */
export function FollowButton({ slug, name, className }: { slug: string; name: string; className?: string }) {
  const active = useIsFollowing(slug);
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? `${name} niet meer volgen` : `${name} volgen`}
      onClick={() => toggleFollow(slug)}
      className={cn(
        "relative z-10 inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors",
        active
          ? "border border-lime/50 bg-lime/10 text-lime"
          : "bg-lime text-midnight hover:bg-lime-hover",
        className,
      )}
    >
      {active ? <CheckIcon className="size-[18px]" /> : <UserPlusIcon className="size-[18px]" />}
      {active ? "Volgend" : "Volgen"}
    </button>
  );
}
