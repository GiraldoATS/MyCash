import type { NextRequest } from "next/server";

/**
 * Builds an absolute URL on the same host the browser used.
 * `request.nextUrl` may report a different host (e.g. `localhost` vs `127.0.0.1`),
 * which would drop the session cookies on redirect.
 */
export function sameOriginUrl(request: NextRequest, pathname: string, params?: Record<string, string>): URL {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  const url = new URL(pathname, `${proto}://${host}`);
  for (const [key, value] of Object.entries(params ?? {})) url.searchParams.set(key, value);
  return url;
}
