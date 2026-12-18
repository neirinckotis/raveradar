"use client";

import { useMemo, useState } from "react";
import { CheckIcon, ChevronDownIcon, CloseIcon, SearchIcon } from "@/components/ui/icons";
import { groupGenres, searchKey, type GenreOption } from "@/lib/genres/groups";
import { cn } from "@/lib/cn";

/**
 * Genre choice in forms (DJ profile, events, sources), ordered by the same categories as the
 * feed's genre filter (Otis, 2026-12-17). Sends one `name` value per chosen genre, like checkboxes.
 */
export function GenrePicker({
  legend,
  name,
  genres,
  defaultValue = [],
  hint,
  error,
  onChange,
}: {
  legend: string;
  name: string;
  genres: GenreOption[];
  defaultValue?: string[];
  hint?: string;
  error?: string;
  /** Called with the chosen genre slugs whenever the choice changes. */
  onChange?: (selected: string[]) => void;
}) {
  const groups = useMemo(() => groupGenres(genres), [genres]);
  const [selected, setSelectedState] = useState<string[]>(() => defaultValue.filter((s) => genres.some((g) => g.slug === s)));
  const setSelected = (next: string[] | ((s: string[]) => string[])) => {
    const value = typeof next === "function" ? next(selected) : next;
    setSelectedState(value);
    onChange?.(value);
  };
  const [query, setQuery] = useState("");
  // Categories with a chosen genre start open; the rest stay folded.
  const [open, setOpen] = useState<string[]>(() =>
    groups.filter((g) => g.genres.some((x) => defaultValue.includes(x.slug))).map((g) => g.slug),
  );

  const q = searchKey(query);
  const visible = q
    ? groups
        .map((g) => ({ group: g, genres: searchKey(g.name).includes(q) ? g.genres : g.genres.filter((x) => searchKey(x.name).includes(q)) }))
        .filter((v) => v.genres.length)
    : groups.map((g) => ({ group: g, genres: g.genres }));

  const toggle = (slug: string) => setSelected((s) => (s.includes(slug) ? s.filter((x) => x !== slug) : [...s, slug]));
  const toggleOpen = (slug: string) => setOpen((o) => (o.includes(slug) ? o.filter((x) => x !== slug) : [...o, slug]));
  const nameOf = (slug: string) => genres.find((g) => g.slug === slug)?.name ?? slug;

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      {selected.map((s) => (
        <input key={s} type="hidden" name={name} value={s} />
      ))}

      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {selected.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => toggle(s)}
              aria-label={`${nameOf(s)} verwijderen`}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-lime/50 bg-lime/10 pl-3 pr-2 text-[13px] text-lime hover:border-lime"
            >
              {nameOf(s)}
              <CloseIcon className="size-3.5" />
            </button>
          ))}
          <button type="button" onClick={() => setSelected([])} className="text-[13px] text-silver underline-offset-2 hover:text-white hover:underline">
            Alles wissen
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-line-strong bg-midnight">
        <div className="relative border-b border-line p-2">
          <SearchIcon className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-silver" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            placeholder="Zoek een genre..."
            aria-label="Zoek een genre"
            autoComplete="off"
            className="h-10 w-full rounded-full border border-line-strong bg-surface pl-9 pr-3 text-sm text-white placeholder:text-silver/80 focus:border-lime focus:outline-none"
          />
        </div>
        <div className="max-h-96 overflow-y-auto">
          {visible.length === 0 && <p className="px-4 py-6 text-center text-sm text-silver">Geen genre gevonden.</p>}
          {visible.map(({ group, genres: list }) => {
            const isOpen = q !== "" || open.includes(group.slug);
            const count = group.genres.filter((g) => selected.includes(g.slug)).length;
            return (
              <div key={group.slug} className="border-b border-line last:border-b-0">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleOpen(group.slug)}
                  className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-white hover:bg-white/5"
                >
                  <span className="flex-1">{group.name}</span>
                  {count > 0 && <span className="rounded-full bg-lime px-2 py-0.5 text-[11px] font-bold text-midnight">{count}</span>}
                  <ChevronDownIcon className={cn("size-4 text-silver transition-transform", isOpen && "rotate-180")} />
                </button>
                {isOpen && (
                  <div className="flex flex-wrap gap-2 px-4 pb-4">
                    {list.map((g) => {
                      const on = selected.includes(g.slug);
                      return (
                        <button
                          key={g.slug}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggle(g.slug)}
                          className={cn(
                            "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-[13px] transition-colors",
                            on ? "border-lime/50 bg-lime/10 text-lime" : "border-line-strong text-white hover:border-silver",
                          )}
                        >
                          {on && <CheckIcon className="size-3.5" />}
                          {g.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : hint && <p className="text-xs text-silver">{hint}</p>}
    </fieldset>
  );
}
