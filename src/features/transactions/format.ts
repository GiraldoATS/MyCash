export { formatCOP } from "@/features/telegram/format";

/** Axis labels: $850 · $25 mil · $1,2 M */
export function formatCompactCOP(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M`;
  if (abs >= 1_000) return `${sign}$${Math.round(abs / 1_000).toLocaleString("es-CO")} mil`;
  return `${sign}$${abs}`;
}

export function formatPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return `${Math.round(value * 100)}%`;
}

const DATE = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });
const DATE_LONG = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "2026-11-29" → "29 nov" (dates are calendar dates, formatted in UTC to avoid shifts). */
export function formatShortDate(isoDate: string): string {
  return DATE.format(new Date(`${isoDate}T00:00:00Z`)).replace(".", "");
}

export function formatLongDate(isoDate: string): string {
  return DATE_LONG.format(new Date(`${isoDate}T00:00:00Z`));
}
