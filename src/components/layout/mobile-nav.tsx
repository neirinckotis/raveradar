"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatedLogo } from "@/components/brand/animated-logo";
import { LoginIcon, UserIcon } from "@/components/ui/icons";
import { useAuth } from "@/components/auth/auth-provider";
import { MAIN_NAV, PERSONAL_NAV, isActive } from "@/lib/navigation";
import { cn } from "@/lib/cn";
import { useIncomingFriendRequests } from "@/lib/friends";
import { CountBadge } from "@/components/ui/count-badge";

/** Top bar on phones and tablets. */
export function MobileTopBar() {
  const account = useAuth().status === "in";
  const href = account ? "/account" : "/inloggen";
  const active = isActive(usePathname(), href);
  const requests = useIncomingFriendRequests();
  return (
    <header className="sticky top-0 z-40 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center pt-[env(safe-area-inset-top)] justify-between border-b border-line bg-midnight px-4 lg:hidden">
      <AnimatedLogo height={24} className="rounded-sm" />
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium",
          active ? "text-white" : "text-silver hover:text-white",
        )}
      >
        {account ? <UserIcon className={cn("size-5", active && "text-lime")} /> : <LoginIcon className={cn("size-5", active && "text-lime")} />} {account ? "Account" : "Inloggen"}
        {requests > 0 && <CountBadge count={requests} />}
      </Link>
    </header>
  );
}

/** Bottom tab bar on phones and tablets: thumb-friendly, always visible. */
export function MobileTabBar() {
  const pathname = usePathname();
  const items = [...MAIN_NAV, ...PERSONAL_NAV];
  return (
    <nav
      aria-label="Hoofdmenu"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-midnight/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto flex max-w-md justify-center">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium",
                  active ? "text-white" : "text-silver",
                )}
              >
                <Icon className={cn("size-6", active && "text-lime")} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
