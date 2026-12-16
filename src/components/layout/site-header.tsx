"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { CloseIcon, MenuIcon, SearchIcon, UserIcon } from "@/components/ui/icons";
import { MAIN_NAV, isActive } from "@/lib/navigation";
import { cn } from "@/lib/cn";
import { SearchForm } from "./search-form";

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);

  // Close the mobile menu after navigating.
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMenuOpen(false);
  }

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  return (
    <>
    <header className="sticky top-0 z-40 border-b border-line bg-midnight/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="shrink-0 rounded-sm" aria-label="RaveRadar home">
          <Logo className="h-7 w-auto" title="" />
        </Link>

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {MAIN_NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex h-16 items-center px-3 text-[15px] font-medium transition-colors",
                      active ? "text-white" : "text-silver hover:text-white",
                    )}
                  >
                    {item.label}
                    {active && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-lime" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto hidden items-center gap-2 md:flex">
          <SearchForm compact className="w-56 lg:w-72" />
          <ButtonLink href="/login" variant="ghost" size="sm">
            Log in
          </ButtonLink>
          <ButtonLink href="/account" variant="secondary" size="icon-sm" aria-label="Account">
            <UserIcon />
          </ButtonLink>
        </div>

        <div className="ml-auto flex items-center gap-1 md:hidden">
          <ButtonLink href="/discover" variant="ghost" size="icon" aria-label="Search events">
            <SearchIcon />
          </ButtonLink>
          <button
            type="button"
            className="grid size-11 place-items-center rounded-md text-white hover:bg-surface"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <CloseIcon className="size-6" /> : <MenuIcon className="size-6" />}
          </button>
        </div>
      </div>
    </header>

      {/* Rendered outside <header>: its backdrop-filter would trap a fixed child. */}
      {menuOpen && (
        <div id="mobile-menu" className="fixed inset-x-0 top-16 bottom-0 z-40 overflow-y-auto bg-midnight md:hidden">
          <div className="flex flex-col gap-6 px-4 py-6">
            <SearchForm />
            <nav aria-label="Mobile">
              <ul className="flex flex-col">
                {MAIN_NAV.map((item) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex h-14 items-center justify-between border-b border-line text-xl font-medium",
                          active ? "text-white" : "text-silver",
                        )}
                      >
                        {item.label}
                        {active && <span className="size-2 rounded-full bg-lime" aria-hidden="true" />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
            <div className="grid grid-cols-2 gap-3">
              <ButtonLink href="/login" variant="primary">
                Log in
              </ButtonLink>
              <ButtonLink href="/account" variant="outline">
                <UserIcon /> Account
              </ButtonLink>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
