import { normalize } from "@/features/telegram/categories";
import { parseLooseAmount, type ReceiptData } from "./types";

/**
 * Rule-based reading of OCR text for Bancolombia and Nequi receipts (fallback
 * when the AI provider is unavailable). Pure: easy to test with anonymized text.
 */

const MONTHS: Record<string, number> = {
  ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12,
};

type Bank = "bancolombia" | "nequi";

function lines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

/** The line right after a label (OCR may append stray characters to headers). */
function after(all: string[], label: RegExp): string | null {
  const index = all.findIndex((l) => label.test(normalize(l)));
  return index >= 0 && index + 1 < all.length ? all[index + 1] : null;
}

export function parseSpanishDate(text: string): string | null {
  const m = normalize(text).match(/(\d{1,2})\s+(?:de\s+)?([a-z]{3})[a-z]*\.?\s+(?:de\s+)?(\d{4})/);
  if (!m) return null;
  const month = MONTHS[m[2]];
  const day = Number(m[1]);
  if (!month || day < 1 || day > 31) return null;
  return `${m[3]}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function amountFrom(line: string | null): number | null {
  if (!line) return null;
  const m = line.match(/\$?\s?([\d.,]+)/);
  return m ? parseLooseAmount(m[1]) : null;
}

function firstMoney(all: string[]): number | null {
  for (const l of all) {
    const m = l.match(/\$\s?([\d.,]{3,})/);
    if (m) {
      const n = parseLooseAmount(m[1]);
      if (n) return n;
    }
  }
  return null;
}

function cleanName(value: string | null): string | null {
  if (!value) return null;
  const cleaned = value.replace(/[^\p{L}\s.'-]/gu, "").replace(/\s+/g, " ").trim();
  return cleaned.length >= 3 ? cleaned.slice(0, 120) : null;
}

export function detectBank(text: string): Bank | null {
  const t = normalize(text);
  if (/producto origen|producto destino|comprobante no|valor de la transferencia|bancolombia/.test(t)) return "bancolombia";
  if (/nequi|de donde salio la plata|envio realizado|cuanto\?/.test(t)) return "nequi";
  return null;
}

export function parseReceiptText(text: string): ReceiptData | null {
  const all = lines(text);
  const bank = detectBank(text);
  if (!bank) return null;
  const t = normalize(text);

  if (bank === "bancolombia") {
    const amount =
      amountFrom(after(all, /^valor de la transferencia|^valor del pago|^valor pagado|^valor$/)) ?? firstMoney(all);
    if (!amount) return null;
    const incoming = /recibiste|te enviaron|transferencia recibida/.test(t);
    return {
      direction: incoming ? "in" : "out",
      amount: Math.round(amount),
      date: parseSpanishDate(text),
      counterparty: cleanName(after(all, incoming ? /^producto origen|^quien envia/ : /^producto destino|^convenio|^destino/)),
      bank: "bancolombia",
      reference: t.match(/comprobante no\.?\s*([a-z0-9-]{4,})/)?.[1]?.toUpperCase() ?? null,
      concept: null,
    };
  }

  const incoming = /recibiste|te enviaron|envio recibido|te llego/.test(t);
  const amount = amountFrom(after(all, /^¿?cuanto\??$/)) ?? firstMoney(all);
  if (!amount) return null;
  return {
    direction: incoming ? "in" : "out",
    amount: Math.round(amount),
    date: parseSpanishDate(after(all, /^fecha$/) ?? text),
    counterparty: cleanName(after(all, incoming ? /^de$|^quien te envio/ : /^para$/)),
    bank: "nequi",
    reference: after(all, /^referencia$/)?.replace(/\s+/g, "").slice(0, 80) ?? null,
    concept: null,
  };
}
