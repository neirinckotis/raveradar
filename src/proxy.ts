import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/config";

/**
 * Keeps the Supabase login session fresh: refreshes the access token when it
 * expires and writes the new cookies on the response. Only runs for visitors
 * who have a Supabase auth cookie, so anonymous traffic is untouched.
 */
export async function proxy(request: NextRequest) {
  const response = NextResponse.next({ request });
  if (!isSupabaseConfigured || !request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return response;

  let result = response;
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        result = NextResponse.next({ request });
        for (const { name, value, options } of list) result.cookies.set(name, value, options);
      },
    },
  });
  await supabase.auth.getUser();
  return result;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|brand/|icon|apple-icon|manifest|.*\\.(?:png|jpg|jpeg|svg|webp|avif|ico)$).*)"],
};
