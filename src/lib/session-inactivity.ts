export const LAST_ACTIVE_COOKIE = "mc_last_active";
export const INACTIVITY_LIMIT_MS = 30 * 24 * 60 * 60 * 1000; // RF-012: 30 days
export const LAST_ACTIVE_REFRESH_MS = 24 * 60 * 60 * 1000; // rewrite the cookie at most daily

export type InactivityDecision = "expired" | "refresh" | "ok";

/**
 * Decides what to do with a signed-in session given the last-activity cookie.
 * A missing or unreadable cookie is treated as "refresh" (start counting now).
 */
export function evaluateInactivity(lastActive: string | undefined, now = Date.now()): InactivityDecision {
  const timestamp = lastActive ? Number(lastActive) : NaN;
  if (!Number.isFinite(timestamp) || timestamp > now) return "refresh";
  const elapsed = now - timestamp;
  if (elapsed > INACTIVITY_LIMIT_MS) return "expired";
  if (elapsed > LAST_ACTIVE_REFRESH_MS) return "refresh";
  return "ok";
}

export const lastActiveCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 400,
};
