export type AttemptKind = "login" | "invite";

export type Attempt = { success: boolean; createdAt: Date };

export const RATE_LIMITS: Record<AttemptKind, { maxFailures: number; windowMinutes: number }> = {
  login: { maxFailures: 5, windowMinutes: 15 },
  invite: { maxFailures: 10, windowMinutes: 15 },
};

/**
 * Counts failures inside the window that happened after the most recent
 * success (a successful login resets the counter).
 */
export function countRecentFailures(attempts: Attempt[], now: Date, windowMinutes: number): number {
  const since = now.getTime() - windowMinutes * 60_000;
  const sorted = [...attempts]
    .filter((a) => a.createdAt.getTime() >= since)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  let failures = 0;
  for (const attempt of sorted) {
    if (attempt.success) break;
    failures++;
  }
  return failures;
}

export function isRateLimited(kind: AttemptKind, attempts: Attempt[], now = new Date()): boolean {
  const { maxFailures, windowMinutes } = RATE_LIMITS[kind];
  return countRecentFailures(attempts, now, windowMinutes) >= maxFailures;
}
