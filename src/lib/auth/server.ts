import "server-only";
import { createSessionClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export type Role = "user" | "organizer" | "admin";
export type Viewer = {
  id: string;
  email: string | undefined;
  name: string;
  role: Role;
};

/**
 * The signed-in visitor with their role, read from the session cookie.
 * Reads the request, so callers must sit inside a <Suspense> boundary.
 */
export async function getViewer(): Promise<Viewer | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = await createSessionClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("display_name, role").eq("id", user.id).maybeSingle();
  return {
    id: user.id,
    email: user.email,
    name: profile?.display_name || user.email?.split("@")[0] || "Raver",
    role: (profile?.role as Role | undefined) ?? "user",
  };
}

/** Session client + viewer for admin-only code; null when the visitor is no admin. */
export async function getAdmin() {
  const viewer = await getViewer();
  if (viewer?.role !== "admin") return null;
  return { viewer, supabase: await createSessionClient() };
}
