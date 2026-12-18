"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const ITEMS = [
  { href: "/admin", label: "Overzicht" },
  { href: "/admin/inzendingen", label: "Inzendingen" },
  { href: "/admin/bronnen", label: "Bronnen" },
  { href: "/admin/events", label: "Events" },
  { href: "/admin/dubbels", label: "Dubbels" },
  { href: "/admin/organisatoren", label: "Organisatoren" },
  { href: "/admin/gebruikers", label: "Gebruikers" },
  { href: "/admin/djs", label: "DJ's" },
  { href: "/admin/avatars", label: "Avatar Studio" },
  { href: "/admin/genres", label: "Genres" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Beheer" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-1 border-b border-line">
        {ITEMS.map((item) => {
          const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px flex h-11 items-center border-b-2 px-3 text-sm font-medium transition-colors",
                  active ? "border-lime text-white" : "border-transparent text-silver hover:text-white",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
