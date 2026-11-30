import { todayInBogota } from "@/features/telegram/dates";

export type ReceiptLimits = { perDay: number; perMonth: number; groqPerDay: number };

export const DEFAULT_LIMITS: ReceiptLimits = { perDay: 15, perMonth: 200, groqPerDay: 500 };

/** Colombia has no DST: UTC-05:00 all year. */
export function bogotaDayStart(now: Date): Date {
  return new Date(`${todayInBogota(now)}T00:00:00-05:00`);
}

export function bogotaMonthStart(now: Date): Date {
  return new Date(`${todayInBogota(now).slice(0, 7)}-01T00:00:00-05:00`);
}

export type UsageCheck =
  | { allowed: true; remainingToday: number; remainingMonth: number }
  | { allowed: false; reason: "day" | "month"; remainingToday: number; remainingMonth: number };

export function checkUsage(usedToday: number, usedMonth: number, limits: ReceiptLimits): UsageCheck {
  const remainingToday = Math.max(limits.perDay - usedToday, 0);
  const remainingMonth = Math.max(limits.perMonth - usedMonth, 0);
  if (remainingMonth === 0) return { allowed: false, reason: "month", remainingToday, remainingMonth };
  if (remainingToday === 0) return { allowed: false, reason: "day", remainingToday, remainingMonth };
  return { allowed: true, remainingToday, remainingMonth };
}
