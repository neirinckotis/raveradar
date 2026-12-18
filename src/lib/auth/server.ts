import "server-only";
import { createSessionClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { cookies } from "next/headers";
import { VIEW_AS_COOKIE, VIEW_AS_USER } from "./view-as";

export type Role = "user" | "organizer" | "admin";
export type Viewer = {
  id: string;
  email: string | undefined;
  name: string;
  role: Role;
  /** True when a beheerder/organisator is looking at the site as a normal user ("Bekijk als gebruiker"). */
  viewingAsUser?: boolean;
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
  const role = (profile?.role as Role | undefined) ?? "user";
  // "Bekijk als gebruiker" only lowers what the app shows; database rights stay as they are.
  const viewingAsUser = role !== "user" && (await cookies()).get(VIEW_AS_COOKIE)?.value === VIEW_AS_USER;
  return {
    id: user.id,
    email: user.email,
    name: profile?.display_name || user.email?.split("@")[0] || "Raver",
    role: viewingAsUser ? "user" : role,
    viewingAsUser,
  };
}

/** Session client + viewer for admin-only code; null when the visitor is no admin. */
export async function getAdmin() {
  const viewer = await getViewer();
  if (viewer?.role !== "admin") return null;
  return { viewer, supabase: await createSessionClient() };
}
