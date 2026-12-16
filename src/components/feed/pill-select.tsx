import type { ComponentType, ReactNode, SVGProps } from "react";
import { ChevronDownIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

/**
 * Pill-shaped dropdown built on a native <select>: accessible and uses the
 * phone's own picker on mobile.
 */
export function PillSelect({
  label,
  display,
  icon: Icon,
  value,
  onChange,
  active,
  caps = true,
  children,
  className,
}: {
  label: string;
  /** Text shown on the pill (usually the selected option's label). */
  display: string;
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  value: string;
  onChange: (value: string) => void;
  active?: boolean;
  /** Uppercase label style (filters). Turn off for the location switcher. */
  caps?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "relative inline-flex h-11 shrink-0 items-center gap-2 rounded-full border pl-4 pr-9 font-semibold transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-lime",
        caps && "text-sm uppercase tracking-wide",
        active ? "border-lime/50 bg-lime/10 text-lime" : "border-line-strong text-white hover:border-silver",
        className,
      )}
    >
      {Icon && <Icon className="size-[18px]" />}
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer appearance-none opacity-0"
      >
        {children}
      </select>
      <span aria-hidden="true" className="pointer-events-none whitespace-nowrap">
        {display}
      </span>
      <ChevronDownIcon className="pointer-events-none absolute right-3 size-4" />
    </label>
  );
}
