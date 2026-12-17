"use client";

import { useSyncExternalStore } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

const EMPTY: string[] = [];

/**
 * Where a list lives in the database: `table` holds (user_id, <fk>) rows that
 * point at `target` rows, which are identified by their slug.
 */
export type RemoteList = { table: string; fk: string; target: string };

type Remote = { client: SupabaseClient; userId: string };

/**
 * A small set of slugs (saved events, followed DJ's).
 * - Logged out: kept in localStorage on this device.
 * - Logged in: kept in the account (Supabase). On login, whatever was saved on
 *   this device is added to the account once, then cleared from the device.
 * Components use the same hooks in both cases.
 */
export function createIdStore(key: string, list: RemoteList) {
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());

  // Local (device) state
  let raw: string | null | undefined;
  let parsedFrom: string | undefined;
  let parsed: string[] = EMPTY;
  // Account state; null while logged out
  let remote: Remote | null = null;
  let remoteIds: string[] = EMPTY;

  const readLocal = () => {
    if (raw === undefined) raw = window.localStorage.getItem(key);
    const r = raw ?? "[]";
    if (r !== parsedFrom) {
      parsedFrom = r;
      try {
        const value = JSON.parse(r);
        parsed = Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : EMPTY;
      } catch {
        parsed = EMPTY;
      }
    }
    return parsed;
  };
  const writeLocal = (ids: string[]) => {
    raw = JSON.stringify(ids);
    if (ids.length) window.localStorage.setItem(key, raw);
    else window.localStorage.removeItem(key);
  };
  const snapshot = () => (remote ? remoteIds : readLocal());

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

  async function idsForSlugs(client: SupabaseClient, slugs: string[]) {
    if (!slugs.length) return [];
    const { data, error } = await client.from(list.target).select("id").in("slug", slugs);
    if (error) throw error;
    return (data as { id: string }[]).map((r) => r.id);
  }

  async function loadRemote(r: Remote) {
    const { data, error } = await r.client.from(list.table).select(`target:${list.target}(slug)`);
    if (error) throw error;
    return (data as unknown as { target: { slug: string } | null }[]).flatMap((row) => (row.target ? [row.target.slug] : []));
  }

  /** Switch to the account's list (login) or back to the device list (logout / null). */
  async function connect(next: Remote | null) {
    if (!next) {
      remote = null;
      remoteIds = EMPTY;
      notify();
      return;
    }
    if (remote?.userId === next.userId) return;
    remote = next;
    try {
      const local = readLocal();
      if (local.length) {
        const ids = await idsForSlugs(next.client, local);
        if (ids.length) {
          const { error } = await next.client
            .from(list.table)
            .upsert(ids.map((id) => ({ user_id: next.userId, [list.fk]: id })), { onConflict: `user_id,${list.fk}`, ignoreDuplicates: true });
          if (error) throw error;
        }
        writeLocal(EMPTY);
      }
      if (remote !== next) return;
      remoteIds = await loadRemote(next);
    } catch (error) {
      console.error(`[raves.be] syncing ${list.table} failed`, error);
      // Keep showing what this device had, so nothing seems lost.
      remoteIds = readLocal();
    }
    notify();
  }

  async function toggle(slug: string) {
    const before = snapshot();
    const on = !before.includes(slug);
    const next = on ? [...before, slug] : before.filter((s) => s !== slug);
    if (!remote) {
      writeLocal(next);
      notify();
      return;
    }
    // Optimistic update; roll back if the database refuses.
    const r = remote;
    remoteIds = next;
    notify();
    try {
      const [id] = await idsForSlugs(r.client, [slug]);
      if (!id) throw new Error(`unknown slug ${slug}`);
      const { error } = on
        ? await r.client.from(list.table).upsert({ user_id: r.userId, [list.fk]: id }, { onConflict: `user_id,${list.fk}`, ignoreDuplicates: true })
        : await r.client.from(list.table).delete().eq("user_id", r.userId).eq(list.fk, id);
      if (error) throw error;
    } catch (error) {
      console.error(`[raves.be] updating ${list.table} failed`, error);
      if (remote === r) {
        remoteIds = before;
        notify();
      }
    }
  }

  function useIds(): string[] {
    return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  }

  function useHas(id: string): boolean {
    return useSyncExternalStore(subscribe, () => snapshot().includes(id), () => false);
  }

  return { toggle, useIds, useHas, connect };
}
