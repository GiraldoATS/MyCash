import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { LAST_ACTIVE_COOKIE, lastActiveCookieOptions } from "@/lib/session-inactivity";
import { createClient } from "@/lib/supabase/server";

/**
 * Landing for the password recovery email (HU-3).
 * Supports the token_hash template (preferred) and the default PKCE `code` link.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = safeRedirectPath(searchParams.get("next"), "/restablecer");

  const supabase = await createClient();
  let ok = false;
  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  const url = request.nextUrl.clone();
  url.search = "";
  if (!ok) {
    url.pathname = "/recuperar";
    url.searchParams.set("error", "enlace");
    return NextResponse.redirect(url);
  }

  url.pathname = next;
  const response = NextResponse.redirect(url);
  response.cookies.set(LAST_ACTIVE_COOKIE, String(Date.now()), lastActiveCookieOptions);
  return response;
}
