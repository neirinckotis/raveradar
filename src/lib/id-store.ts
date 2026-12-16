"use client";

import { useSyncExternalStore } from "react";

const EMPTY: string[] = [];

/**
 * A small set of ids kept in localStorage (saved events, followed DJs).
 * Used until accounts exist (phase 3); the hooks stay the same when the
 * data moves to Supabase.
 */
export function createIdStore(key: string) {
  const listeners = new Set<() => void>();
  let raw: string | null | undefined;
  let parsedFrom: string | undefined;
  let parsed: string[] = EMPTY;

  const read = () => {
    if (raw === undefined) raw = window.localStorage.getItem(key);
    return raw ?? "[]";
  };
  const snapshot = () => {
    const r = read();
    if (r !== parsedFrom) {
      parsedFrom = r;
      try {
        parsed = JSON.parse(r);
      } catch {
        parsed = EMPTY;
      }
    }
    return parsed;
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) {
        raw = e.newValue;
        listener();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  };

  function toggle(id: string) {
    const ids = new Set(snapshot());
    if (ids.has(id)) ids.delete(id);
    else ids.add(id);
    raw = JSON.stringify([...ids]);
    window.localStorage.setItem(key, raw);
    listeners.forEach((l) => l());
  }

  function useIds(): string[] {
    return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  }

  function useHas(id: string): boolean {
    return useSyncExternalStore(subscribe, () => snapshot().includes(id), () => false);
  }

  return { toggle, useIds, useHas };
}
