import { z } from "zod";
import { MAX_AMOUNT } from "@/features/telegram/parse-entry";

export type Engine = "groq" | "ocr";

/** Normalized result of any extractor (RF-002). */
export type ReceiptData = {
  direction: "out" | "in";
  amount: number; // whole COP pesos
  date: string | null; // YYYY-MM-DD
  counterparty: string | null;
  bank: string | null;
  reference: string | null;
  concept: string | null;
};

export interface ReceiptExtractor {
  readonly engine: Engine;
  /** Returns null when the image is not a readable receipt. Throws on provider errors (→ fallback). */
  extract(image: Uint8Array, mime: string): Promise<ReceiptData | null>;
}

const text = (max: number) =>
  z
    .string()
    .trim()
    .transform((v) => (v ? v.slice(0, max) : null))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

/** Accepts 6500, "6500", "$ 6.500,00" → 6500. */
const amount = z.union([z.number(), z.string()]).transform((value, ctx) => {
  const n = typeof value === "number" ? value : parseLooseAmount(value);
  if (n === null || !Number.isFinite(n) || n < 1 || n > MAX_AMOUNT) {
    ctx.addIssue({ code: "custom", message: "invalid amount" });
    return z.NEVER;
  }
  return Math.round(n);
});

/** Validates the JSON returned by the AI provider. */
export const aiReceiptSchema = z.object({
  is_receipt: z.boolean(),
  direction: z.enum(["out", "in"]).nullable().optional(),
  amount: amount.nullable().optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .catch(null),
  counterparty: text(120),
  bank: text(40),
  reference: text(80),
  concept: text(200),
});

export function parseLooseAmount(raw: string): number | null {
  const cleaned = raw.replace(/[^\d.,]/g, "");
  if (!cleaned) return null;
  // "6.500,00" | "44.500" | "6,500.00" | "6500"
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(cleaned)) return Number(cleaned.replace(/\./g, "").replace(",", "."));
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(cleaned)) return Number(cleaned.replace(/,/g, ""));
  if (/^\d+(,\d{1,2})?$/.test(cleaned)) return Number(cleaned.replace(",", "."));
  if (/^\d+(\.\d{1,2})?$/.test(cleaned)) return Number(cleaned);
  return null;
}
