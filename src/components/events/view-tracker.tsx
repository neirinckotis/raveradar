"use client";

import { useEffect } from "react";
import { getBrowserClient } from "@/lib/supabase/client";

/** Counts one view of a published event (for statistics and "populair"), once per browser session. */
export function ViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    const key = `ravesbe:viewed:${slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Private mode without storage: still count.
    }
    void getBrowserClient()?.rpc("record_event_view", { event_slug: slug });
  }, [slug]);
  return null;
}
