"use client";

import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { connectFavorites } from "@/lib/favorites";
import { connectFollowing } from "@/lib/following";

export type AuthState =
  | { status: "loading" }
  | { status: "out" }
  | { status: "in"; userId: string; email?: string; role?: "user" | "organizer" | "admin" };

const AuthContext = createContext<AuthState>({ status: "loading" });

/**
 * Tracks the login state in the browser (for the menu and the personal lists).
 * Pages that need the user on the server read the session cookie themselves.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(isSupabaseConfigured ? { status: "loading" } : { status: "out" });

  useEffect(() => {
    const client = getBrowserClient();
    if (!client) return;
    let current: string | null | undefined;
    const apply = (user: { id: string; email?: string } | null) => {
      if (user?.id === current) return;
      current = user?.id ?? null;
      setState(user ? { status: "in", userId: user.id, email: user.email } : { status: "out" });
      const remote = user ? { client, userId: user.id } : null;
      // Role (for the admin link in the menu); the server checks it again on every admin page.
      if (user)
        void client
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle()
          .then(({ data: p }) => {
            if (p && current === user.id) setState({ status: "in", userId: user.id, email: user.email, role: p.role });
          });
      void connectFavorites(remote);
      void connectFollowing(remote);
    };
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      // Defer: Supabase recommends not awaiting other calls inside this callback.
      setTimeout(() => apply(session?.user ?? null), 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext value={state}>{children}</AuthContext>;
}

export function useAuth() {
  return use(AuthContext);
}
