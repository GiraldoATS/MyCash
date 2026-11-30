import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  LAST_ACTIVE_COOKIE,
  evaluateInactivity,
  lastActiveCookieOptions,
} from "@/lib/session-inactivity";

const PRIVATE_PREFIXES = ["/dashboard", "/cuenta", "/admin"];
const GUEST_ONLY = ["/login", "/registro", "/recuperar"];

const matches = (path: string, prefixes: string[]) =>
  prefixes.some((p) => path === p || path.startsWith(`${p}/`));

/**
 * Refreshes the Supabase session, enforces the 30-day inactivity rule (RF-012)
 * and redirects between public and private routes (RF-009).
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [key, value] of Object.entries(headers ?? {})) {
            response.headers.set(key, value);
          }
        },
      },
    },
  );

  // Do not run code between createServerClient and getClaims().
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const path = request.nextUrl.pathname;

  const redirectTo = (pathname: string, params?: Record<string, string>) => {
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    url.search = "";
    for (const [k, v] of Object.entries(params ?? {})) url.searchParams.set(k, v);
    const redirect = NextResponse.redirect(url);
    // Keep refreshed/cleared auth cookies.
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  };

  if (signedIn) {
    const decision = evaluateInactivity(request.cookies.get(LAST_ACTIVE_COOKIE)?.value);
    if (decision === "expired") {
      await supabase.auth.signOut();
      const redirect = redirectTo("/login", { motivo: "inactividad" });
      redirect.cookies.delete(LAST_ACTIVE_COOKIE);
      return redirect;
    }
    if (decision === "refresh") {
      response.cookies.set(LAST_ACTIVE_COOKIE, String(Date.now()), lastActiveCookieOptions);
    }
    if (matches(path, GUEST_ONLY)) return redirectTo("/dashboard");
  } else if (matches(path, PRIVATE_PREFIXES)) {
    return redirectTo("/login", { next: path });
  }

  return response;
}
