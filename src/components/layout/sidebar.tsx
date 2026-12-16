"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { LoginIcon } from "@/components/ui/icons";
import { MAIN_NAV, PERSONAL_NAV, isActive, type NavItem } from "@/lib/navigation";
import { cn } from "@/lib/cn";

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActive(pathname, item.href);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-12 items-center gap-3.5 rounded-md px-4 text-[17px] font-medium transition-colors",
        active ? "bg-surface-raised text-white" : "text-silver hover:bg-surface hover:text-white",
      )}
    >
      <Icon className={cn("size-[22px] shrink-0", active && "text-lime")} />
      {item.label}
    </Link>
  );
}

/** Desktop navigation: fixed left column (lg and up). */
export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col border-r border-line bg-midnight px-4 py-8 lg:flex">
      <Link href="/" className="mb-10 self-start rounded-sm px-4" aria-label="RaveRadar, naar de feed">
        <Logo className="h-8 w-auto" title="" />
      </Link>

      <nav aria-label="Hoofdmenu" className="flex flex-1 flex-col">
        <ul className="flex flex-col gap-1">
          {MAIN_NAV.map((item) => (
            <li key={item.href}>
              <NavLink item={item} pathname={pathname} />
            </li>
          ))}
        </ul>
        <hr className="my-5 border-line" />
        <ul className="flex flex-col gap-1">
          {PERSONAL_NAV.map((item) => (
            <li key={item.href}>
              <NavLink item={item} pathname={pathname} />
            </li>
          ))}
        </ul>

        <div className="mt-auto flex flex-col gap-4">
          <hr className="border-line" />
          <Link
            href="/inloggen"
            className={cn(
              "flex h-12 items-center gap-3.5 rounded-md px-4 text-[17px] font-medium transition-colors",
              isActive(pathname, "/inloggen") ? "bg-surface-raised text-white" : "text-silver hover:bg-surface hover:text-white",
            )}
          >
            <LoginIcon className="size-[22px]" /> Inloggen
          </Link>
          <p className="px-4 text-xs text-silver">
            Find your next rave.
            <br />
            <Link href="/merk" className="hover:text-white">
              Merk & huisstijl
            </Link>
          </p>
        </div>
      </nav>
    </aside>
  );
}
