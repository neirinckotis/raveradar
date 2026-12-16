"use client";

import { useSyncExternalStore } from "react";

/**
 * Favorites are kept in localStorage until accounts exist (phase 3).
 * The API is small on purpose so it can be swapped for Supabase later.
 */
const KEY = "raveradar:favorites";
const listeners = new Set<() => void>();
let cache: string | null | undefined;

function read(): string {
  if (cache === undefined) cache = window.localStorage.getItem(KEY);
  return cache ?? "[]";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = e.newValue;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function toggleFavorite(id: string) {
  const ids = new Set<string>(JSON.parse(read()));
  if (ids.has(id)) ids.delete(id);
  else ids.add(id);
  cache = JSON.stringify([...ids]);
  window.localStorage.setItem(KEY, cache);
  listeners.forEach((l) => l());
}

export function useIsFavorite(id: string) {
  return useSyncExternalStore(
    subscribe,
    () => (JSON.parse(read()) as string[]).includes(id),
    () => false,
  );
}

const EMPTY: string[] = [];
let parsedFrom: string | undefined;
let parsed: string[] = EMPTY;

/** All saved event ids (stable reference between changes). */
export function useFavoriteIds(): string[] {
  return useSyncExternalStore(
    subscribe,
    () => {
      const raw = read();
      if (raw !== parsedFrom) {
        parsedFrom = raw;
        parsed = JSON.parse(raw);
      }
      return parsed;
    },
    () => EMPTY,
  );
}
