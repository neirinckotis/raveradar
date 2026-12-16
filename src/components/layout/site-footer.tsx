import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { MAIN_NAV } from "@/lib/navigation";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1fr_auto] lg:px-8">
        <div className="flex flex-col gap-3">
          <Logo className="h-7 w-auto self-start" />
          <p className="text-silver">Find your next rave.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="grid grid-cols-2 gap-x-10 gap-y-3 text-sm text-silver sm:grid-cols-3">
            {MAIN_NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="hover:text-white">
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/login" className="hover:text-white">
                Log in
              </Link>
            </li>
            <li>
              <Link href="/design-system" className="hover:text-white">
                Brand
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto w-full max-w-7xl px-4 py-6 text-xs text-silver sm:px-6 lg:px-8">
          © 2026 RaveRadar. Electronic music events across Belgium.
        </p>
      </div>
    </footer>
  );
}
