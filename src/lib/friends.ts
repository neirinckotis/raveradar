"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { getBrowserClient } from "@/lib/supabase/client";

export type Friendship = {
  id: string;
  status: "pending" | "accepted";
  direction: "in" | "out";
  created_at: string;
  accepted_at: string | null;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_public: boolean;
};

/** Fired after accepting/declining so the badges in the menu update right away. */
const CHANGED = "raves:friends-changed";
export const announceFriendsChanged = () => window.dispatchEvent(new Event(CHANGED));

/** Number of friend requests waiting for the logged-in user (0 when logged out or before the SQL ran). */
export function useIncomingFriendRequests() {
  const auth = useAuth();
  const pathname = usePathname();
  const userId = auth.status === "in" ? auth.userId : null;
  const [state, setState] = useState<{ userId: string; count: number } | null>(null);

  useEffect(() => {
    const client = getBrowserClient();
    if (!userId || !client) return;
    let live = true;
    const load = () =>
      void client
        .from("friendships")
        .select("id", { count: "exact", head: true })
        .eq("receiver_id", userId)
        .eq("status", "pending")
        .then(({ count: n, error }) => live && setState({ userId, count: error ? 0 : (n ?? 0) }));
    load();
    window.addEventListener(CHANGED, load);
    window.addEventListener("focus", load);
    return () => {
      live = false;
      window.removeEventListener(CHANGED, load);
      window.removeEventListener("focus", load);
    };
  }, [userId, pathname]);

  return userId && state?.userId === userId ? state.count : 0;
}
