import Link from "next/link";
import { ArrowRightIcon } from "@/components/ui/icons";

export function SectionHeader({ title, href, linkLabel = "Alles bekijken" }: { title: string; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
      {href && (
        <Link href={href} className="flex items-center gap-1 text-sm font-medium text-silver transition-colors hover:text-lime">
          {linkLabel} <ArrowRightIcon className="size-4" />
        </Link>
      )}
    </div>
  );
}
