"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatedLogo } from "@/components/brand/animated-logo";
import { LoginIcon, UserIcon } from "@/components/ui/icons";
import { useAuth } from "@/components/auth/auth-provider";
import { MAIN_NAV, PERSONAL_NAV, isActive } from "@/lib/navigation";
import { cn } from "@/lib/cn";

/** Top bar on phones and tablets. */
export function MobileTopBar() {
  const account = useAuth().status === "in";
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-midnight/90 px-4 backdrop-blur-md lg:hidden">
      <Link href="/" aria-label="Raves.be, naar de feed" className="rounded-sm">
        <AnimatedLogo height={24} />
      </Link>
      <Link
        href={account ? "/account" : "/inloggen"}
        className="flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-silver hover:text-white"
      >
        {account ? <UserIcon className="size-5" /> : <LoginIcon className="size-5" />} {account ? "Account" : "Inloggen"}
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
      <ul className="grid grid-cols-5">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href}>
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
