"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon, CloseIcon, SearchIcon, TagIcon } from "@/components/ui/icons";
import { groupGenres, resolveGenreFilter, searchKey, type GenreGroup, type GenreOption } from "@/lib/genres/groups";
import { cn } from "@/lib/cn";

/**
 * Genre filter (Otis, 2026-12-17): a pill that opens a compact panel with a search field and
 * collapsible categories. Several genres and whole categories can be picked at once; the
 * selection lives in the URL, so it stays when the panel closes and the page filters right away.
 */
export function GenreFilter({
  genres,
  selected,
  onChange,
  resultCount,
  className,
}: {
  genres: GenreOption[];
  /** Selected values: genre slugs and/or category values ("alle-techno"). */
  selected: string[];
  onChange: (next: string[]) => void;
  /** Number of events with the current filters, for the "Toon events" button. */
  resultCount: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const panelId = useId();

  const groups = useMemo(() => groupGenres(genres), [genres]);
  const filter = useMemo(() => resolveGenreFilter(selected.join(","), genres), [selected, genres]);
  const count = filter?.count ?? 0;

  // Close on a click outside or Escape.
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

  // Focus the search field on larger screens (on phones the keyboard would cover the list).
  useEffect(() => {
    if (open && window.matchMedia("(min-width: 640px)").matches) searchRef.current?.focus();
  }, [open]);

  // Open the categories that hold a selection when the panel opens.
  function openPanel() {
    setExpanded(new Set(groups.filter((g) => selected.includes(g.slug) || g.genres.some((x) => selected.includes(x.slug))).map((g) => g.slug)));
    setQuery("");
    setOpen(true);
  }

  // Search: a category whose name matches shows all its genres; otherwise only the matching genres.
  const q = searchKey(query);
  const visible = useMemo(() => {
    if (!q) return groups.map((g) => ({ group: g, genres: g.genres, forced: false }));
    return groups
      .map((g) => {
        if (searchKey(g.name).includes(q)) return { group: g, genres: g.genres, forced: true };
        return { group: g, genres: g.genres.filter((x) => searchKey(x.name).includes(q)), forced: true };
      })
      .filter((v) => v.genres.length);
  }, [groups, q]);

  function toggleGroup(group: GenreGroup) {
    const inGroup = new Set(group.genres.map((g) => g.slug));
    if (selected.includes(group.slug)) onChange(selected.filter((v) => v !== group.slug));
    else onChange([...selected.filter((v) => !inGroup.has(v)), group.slug]);
  }

  function toggleGenre(group: GenreGroup, slug: string) {
    if (selected.includes(group.slug)) {
      // The whole category was on: keep the rest of it, drop only this genre.
      onChange([...selected.filter((v) => v !== group.slug), ...group.genres.map((g) => g.slug).filter((s) => s !== slug)]);
      return;
    }
    if (selected.includes(slug)) {
      onChange(selected.filter((v) => v !== slug));
      return;
    }
    const next = [...selected, slug];
    // Every genre of the category picked: that is the whole category.
    if (group.genres.every((g) => next.includes(g.slug))) {
      const inGroup = new Set(group.genres.map((g) => g.slug));
      onChange([...next.filter((v) => !inGroup.has(v)), group.slug]);
    } else onChange(next);
  }

  const toggleExpanded = (slug: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => (open ? setOpen(false) : openPanel())}
        className={cn(
          "inline-flex h-11 shrink-0 items-center gap-2 rounded-full border pl-4 pr-3 text-sm font-semibold uppercase tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime",
          count ? "border-lime/50 bg-lime/10 text-lime" : "border-line-strong text-white hover:border-silver",
          className,
        )}
      >
        <TagIcon className="size-[18px]" />
        <span className="whitespace-nowrap">{count === 1 ? filter!.label : "Genre"}</span>
        {count > 1 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-lime px-1.5 text-[11px] font-bold leading-none text-midnight">{count}</span>
        )}
        <ChevronDownIcon className={cn("size-4 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <>
          {/* Phones: a dimmed page behind a bottom sheet. */}
          <div aria-hidden="true" className="fixed inset-0 z-40 bg-black/60 sm:hidden" onClick={() => setOpen(false)} />
          <div
            id={panelId}
            role="dialog"
            aria-label="Kies genres"
            className={cn(
              "z-50 flex flex-col border border-line bg-surface shadow-2xl shadow-black/50",
              "fixed inset-x-0 bottom-0 max-h-[82dvh] rounded-t-2xl",
              "sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-full sm:mt-2 sm:max-h-[min(70vh,560px)] sm:w-[23rem] sm:rounded-lg",
            )}
          >
            <div className="flex items-center gap-2 border-b border-line p-3">
              <div className="relative flex-1">
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-silver" />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Zoek een genre..."
                  aria-label="Zoek een genre"
                  autoComplete="off"
                  className="h-10 w-full rounded-full border border-line-strong bg-midnight pl-9 pr-3 text-sm text-white placeholder:text-silver/80 focus:border-lime focus:outline-none"
                />
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Sluiten" className="grid size-10 place-items-center rounded-full text-silver hover:bg-surface-raised hover:text-white sm:hidden">
                <CloseIcon className="size-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2">
              {visible.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-silver">
                  Geen genre gevonden voor &lsquo;{query.trim()}&rsquo;.
                </p>
              ) : (
                <ul className="flex flex-col">
                  {visible.map(({ group, genres: shown, forced }) => {
                    const isOpen = forced || expanded.has(group.slug);
                    const whole = selected.includes(group.slug);
                    const picked = group.genres.filter((g) => selected.includes(g.slug)).length;
                    return (
                      <li key={group.slug}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => !forced && toggleExpanded(group.slug)}
                          className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-left hover:bg-surface-raised"
                        >
                          <ChevronDownIcon className={cn("size-4 shrink-0 text-silver transition-transform", !isOpen && "-rotate-90")} />
                          <span className="flex-1 font-semibold text-white">{group.name}</span>
                          {whole ? (
                            <span className="text-xs font-semibold text-lime">Alles</span>
                          ) : picked ? (
                            <span className="text-xs font-semibold text-lime">{picked} gekozen</span>
                          ) : (
                            <span className="text-xs text-silver">{group.genres.length}</span>
                          )}
                        </button>
                        {isOpen && (
                          <div className="flex flex-wrap gap-1.5 px-3 pb-3 pl-9 pt-0.5">
                            {!q && <Chip label={`Alle ${group.name.toLowerCase()}`} on={whole} onClick={() => toggleGroup(group)} />}
                            {shown.map((g) => (
                              <Chip key={g.slug} label={g.name} on={whole || selected.includes(g.slug)} dim={whole} onClick={() => toggleGenre(group, g.slug)} />
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex items-center gap-2 border-t border-line p-3">
              <button
                type="button"
                onClick={() => onChange([])}
                disabled={!count}
                className="h-10 rounded-full px-4 text-sm font-semibold text-white hover:bg-surface-raised disabled:text-silver/50 disabled:hover:bg-transparent"
              >
                Alles wissen
              </button>
              <button type="button" onClick={() => setOpen(false)} className="ml-auto h-10 rounded-full bg-lime px-5 text-sm font-semibold text-midnight hover:bg-lime-hover">
                Toon {resultCount} {resultCount === 1 ? "event" : "events"}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Chip({ label, on, dim, onClick }: { label: string; on: boolean; dim?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-[13px] transition-colors",
        on ? "border-lime/50 bg-lime/10 text-lime" : "border-line-strong text-white hover:border-silver",
        on && dim && "border-lime/25 bg-lime/5 text-lime/80",
      )}
    >
      {on && <CheckIcon className="size-3.5" />}
      {label}
    </button>
  );
}

/** The chosen genres as removable chips under the filter row. */
export function GenreChips({
  genres,
  selected,
  onChange,
}: {
  genres: GenreOption[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const groups = useMemo(() => groupGenres(genres), [genres]);
  const items = selected
    .map((v) => {
      const group = groups.find((g) => g.slug === v);
      if (group) return { value: v, label: `Alle ${group.name.toLowerCase()}` };
      const one = genres.find((g) => g.slug === v);
      return one ? { value: v, label: one.name } : null;
    })
    .filter((x): x is { value: string; label: string } => Boolean(x));
  if (!items.length) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {items.map((it) => (
        <button
          key={it.value}
          type="button"
          onClick={() => onChange(selected.filter((v) => v !== it.value))}
          aria-label={`${it.label} weghalen`}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-lime/40 bg-lime/10 pl-3 pr-2 text-[13px] font-medium text-lime hover:border-lime"
        >
          {it.label}
          <CloseIcon className="size-3.5" />
        </button>
      ))}
      {items.length > 1 && (
        <button type="button" onClick={() => onChange([])} className="h-8 px-2 text-[13px] text-silver underline-offset-4 hover:text-white hover:underline">
          Alles wissen
        </button>
      )}
    </div>
  );
}
