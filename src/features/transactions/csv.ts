import { categoryById } from "@/features/telegram/categories";
import type { Tx } from "./summary";

const SOURCE: Record<Tx["source"], string> = { telegram_text: "Telegram (texto)", telegram_photo: "Telegram (comprobante)", web: "Web" };

/** Excel in Spanish locales expects ";" as separator and a UTF-8 BOM (HU-5). */
export function toCsv(txs: Tx[]): string {
  const escape = (value: string | number) => {
    const text = String(value);
    // Neutralize spreadsheet formulas (CSV injection) and quote when needed.
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const header = ["Fecha", "Tipo", "Categoría", "Descripción", "Monto", "Origen"];
  const rows = txs.map((tx) => [
    tx.occurred_on,
    tx.kind === "income" ? "Ingreso" : "Gasto",
    categoryById(tx.category_id).name,
    tx.description,
    tx.kind === "income" ? tx.amount : -tx.amount,
    SOURCE[tx.source],
  ]);
  return "﻿" + [header, ...rows].map((row) => row.map(escape).join(";")).join("\r\n") + "\r\n";
}
