import type { ComponentType, SVGProps } from "react";
import { CompassIcon, FeedIcon, HeartIcon, MapIcon, UsersIcon } from "@/components/ui/icons";

export type NavItem = { href: string; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> };

export const MAIN_NAV: NavItem[] = [
  { href: "/", label: "Feed", icon: FeedIcon },
  { href: "/ontdekken", label: "Ontdekken", icon: CompassIcon },
  { href: "/kaart", label: "Kaart", icon: MapIcon },
  { href: "/organisatoren", label: "Organisatoren", icon: UsersIcon },
];

export const PERSONAL_NAV: NavItem[] = [{ href: "/favorieten", label: "Bewaard", icon: HeartIcon }];

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
