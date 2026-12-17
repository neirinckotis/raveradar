import { NextResponse, type NextRequest } from "next/server";
import { createSessionClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth/messages";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/**
 * Target of the links in Supabase e-mails (confirm account, reset password).
 * Exchanges the one-time code for a session cookie, then continues.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("volgende"));
  if (code && isSupabaseConfigured) {
    const supabase = await createSessionClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  return NextResponse.redirect(new URL("/inloggen?fout=link", url.origin));
}
