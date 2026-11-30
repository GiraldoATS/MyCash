import { monthRange, todayInBogota } from "@/features/telegram/dates";

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** "YYYY-MM" of the current month in Colombia. */
export function currentMonth(now = new Date()): string {
  return todayInBogota(now).slice(0, 7);
}

/** Validates a ?mes= param; invalid or future months fall back to the current one. */
export function parseMonth(value: unknown, now = new Date()): string {
  const current = currentMonth(now);
  if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return current;
  if (value > current || value < "2000-01") return current;
  return value;
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function shortMonthLabel(month: string): string {
  return SHORT[Number(month.slice(5, 7)) - 1];
}

export function monthBounds(month: string): { from: string; to: string } {
  return monthRange(`${month}-01`);
}

/** The `count` months ending at `month`, oldest first. */
export function lastMonths(month: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => shiftMonth(month, i - count + 1));
}
