const thousands = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0, useGrouping: true });

/** 25000 → "$25.000" (RF-010). */
export function formatCOP(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  return `${sign}$${thousands.format(Math.abs(amount)).replace(/\s/g, ".")}`;
}

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** "2026-11-30" → "30 de noviembre"; relative words for today/yesterday. */
export function formatDay(isoDate: string, today: string): string {
  if (isoDate === today) return "hoy";
  const [y, m, d] = isoDate.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  const diff = Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(y, m - 1, d)) / 86_400_000);
  if (diff === 1) return "ayer";
  if (diff === 2) return "antier";
  return y === ty ? `${d} de ${MONTHS[m - 1]}` : `${d} de ${MONTHS[m - 1]} de ${y}`;
}

export function monthName(isoDate: string): string {
  return MONTHS[Number(isoDate.slice(5, 7)) - 1];
}

/** Escapes text for Telegram HTML parse mode. */
export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
