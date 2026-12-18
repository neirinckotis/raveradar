"use client";

import { useEffect, useId, useRef, useState, type ComponentType, type ReactNode, type SVGProps } from "react";
import { CheckIcon, ChevronDownIcon, CloseIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

/**
 * The look of every feed filter (Otis, 2026-12-17): a pill that opens a compact panel under it
 * on larger screens and a sheet from the bottom on phones. Closes on Escape or a click outside.
 */
export function FilterPanel({
  label,
  text,
  icon: Icon,
  active,
  badge,
  caps = true,
  align = "left",
  className,
  panelClassName,
  onOpen,
  header,
  footer,
  children,
}: {
  /** Accessible name of the panel. */
  label: string;
  /** Text on the pill. */
  text: ReactNode;
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  active?: boolean;
  /** Small lime counter next to the text. */
  badge?: number;
  /** Uppercase pill text (filters); off for the city switcher. */
  caps?: boolean;
  align?: "left" | "center";
  className?: string;
  panelClassName?: string;
  onOpen?: () => void;
  header?: ReactNode;
  footer?: (close: () => void) => ReactNode;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          if (open) return setOpen(false);
          onOpen?.();
          setOpen(true);
        }}
        className={cn(
          "inline-flex h-11 shrink-0 items-center gap-2 rounded-full border pl-4 pr-3 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime",
          caps && "text-sm uppercase tracking-wide",
          active ? "border-lime/50 bg-lime/10 text-lime" : "border-line-strong text-white hover:border-silver",
          className,
        )}
      >
        {Icon && <Icon className="size-[18px]" />}
        <span className="whitespace-nowrap">{text}</span>
        {badge ? (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-lime px-1.5 text-[11px] font-bold leading-none tracking-normal text-midnight">{badge}</span>
        ) : null}
        <ChevronDownIcon className={cn("size-4 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-40 bg-black/60 sm:hidden" onClick={close} />
          <div
            id={panelId}
            role="dialog"
            aria-label={label}
            className={cn(
              "z-50 flex flex-col border border-line bg-surface text-left shadow-2xl shadow-black/50",
              "fixed inset-x-0 bottom-0 max-h-[82dvh] rounded-t-2xl pb-[env(safe-area-inset-bottom)] sm:pb-0",
              "sm:absolute sm:inset-x-auto sm:bottom-auto sm:top-full sm:mt-2 sm:max-h-[min(70vh,560px)] sm:w-72 sm:rounded-lg",
              align === "center" ? "sm:left-1/2 sm:-translate-x-1/2" : "sm:left-0",
              panelClassName,
            )}
          >
            <div className={cn("flex items-center gap-2 border-b border-line p-3", !header && "sm:hidden")}>
              <div className="min-w-0 flex-1">{header ?? <p className="px-1 font-semibold text-white">{label}</p>}</div>
              <button type="button" onClick={close} aria-label="Sluiten" className="grid size-10 shrink-0 place-items-center rounded-full text-silver hover:bg-surface-raised hover:text-white sm:hidden">
                <CloseIcon className="size-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">{children(close)}</div>
            {footer && <div className="flex items-center gap-2 border-t border-line p-3">{footer(close)}</div>}
          </div>
        </>
      )}
    </div>
  );
}

/** One choice out of a short list (Wanneer, stad), in the same panel. Picking closes it. */
export function ChoiceFilter({
  label,
  options,
  value,
  onChange,
  ...pill
}: {
  label: string;
  options: { value: string; label: string; hint?: string }[];
  value: string;
  onChange: (value: string) => void;
} & Omit<Parameters<typeof FilterPanel>[0], "label" | "children" | "header" | "footer">) {
  return (
    <FilterPanel label={label} {...pill}>
      {(close) => (
        <ul className="flex flex-col">
          {options.map((o) => {
            const on = o.value === value;
            return (
              <li key={o.value}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    onChange(o.value);
                    close();
                  }}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-[15px] hover:bg-surface-raised",
                    on ? "font-semibold text-lime" : "text-white",
                  )}
                >
                  <span className="flex-1">{o.label}</span>
                  {o.hint && <span className="text-xs text-silver">{o.hint}</span>}
                  {on && <CheckIcon className="size-4" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </FilterPanel>
  );
}
