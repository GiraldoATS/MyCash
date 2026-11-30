import { addDays } from "./dates";
import { categorize, categoryById, normalize, type Kind } from "./categories";

export const MAX_AMOUNT = 999_999_999;

export type ParsedEntry = {
  kind: Kind;
  amount: number;
  date: string; // YYYY-MM-DD
  description: string;
  categoryId: string;
  multipleAmounts: boolean;
};

export type ParseResult =
  | { ok: true; entry: ParsedEntry }
  | { ok: false; reason: "no_amount" | "out_of_range" };

/**
 * Colombian amount formats: 25000 · 25.000 · $25.000 · 2.500.000 · 25,000 · 25k · 25 mil ·
 * 1,5 millones · 2 palos · 20 lucas. The amount must not be glued to letters (e.g. "d1").
 */
const AMOUNT_RE =
  /(?<![\p{L}\d.,])\$?\s?(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:[.,]\d+)?)(?:\s*(millones|millón|millon|palos|palo|mil|lucas|luca|k|m)(?![\p{L}\d]))?(?![\p{L}\d])/giu;

const MULTIPLIER: Record<string, number> = {
  millones: 1_000_000, millón: 1_000_000, millon: 1_000_000, palos: 1_000_000, palo: 1_000_000, m: 1_000_000,
  mil: 1_000, lucas: 1_000, luca: 1_000, k: 1_000,
};

const INCOME_MARKERS = [
  "me pagaron", "pagaron", "recibi", "ingreso", "ingresos", "salario", "sueldo", "consignaron",
  "transfirieron", "me enviaron", "me giraron", "vendi", "vendimos", "quincena", "prima", "nomina", "gane",
];
const EXPENSE_MARKERS = ["gaste", "pague", "compre", "gasto", "pagar", "pagamos", "compramos"];

/** Words removed from the start/end of the description. */
const FILLER = new Set([
  "gaste", "pague", "compre", "gasto", "gastos", "me", "pagaron", "recibi", "consignaron", "transfirieron",
  "enviaron", "giraron", "ingreso", "vendi", "vendimos", "en", "de", "del", "por", "el", "la", "los", "las", "un", "una", "y",
  "pesos", "cop", "a", "al", "para",
]);

const DATE_WORDS: [RegExp, number][] = [
  [/\bante\s?ayer\b|\bantier\b|\bantes de ayer\b/u, -2],
  [/\bayer\b/u, -1],
  [/\bhoy\b/u, 0],
];

function toNumber(raw: string): number {
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(raw)) return Number(raw.replace(/\./g, "").replace(",", "."));
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw)) return Number(raw.replace(/,/g, ""));
  return Number(raw.replace(",", "."));
}

function hasMarker(text: string, markers: string[]): boolean {
  return markers.some((m) => new RegExp(`(^|[^\\p{L}])${m}($|[^\\p{L}])`, "u").test(text));
}

function cleanDescription(text: string): string {
  const words = text
    .replace(/[+$]/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^[,.;:!¡?¿-]+|[,.;:!¡?¿-]+$/g, ""))
    .filter(Boolean);
  const isFiller = (w: string) => FILLER.has(normalize(w));
  while (words.length && isFiller(words[0])) words.shift();
  while (words.length && isFiller(words[words.length - 1])) words.pop();
  const result = words.filter((w) => normalize(w) !== "pesos").join(" ").slice(0, 200);
  return result.charAt(0).toUpperCase() + result.slice(1);
}

export function parseEntry(text: string, today: string): ParseResult {
  const input = text.trim().slice(0, 1000);
  const matches = [...input.matchAll(AMOUNT_RE)];
  if (matches.length === 0) return { ok: false, reason: "no_amount" };

  const [first] = matches;
  const multiplier = first[2] ? MULTIPLIER[first[2].toLowerCase()] : 1;
  const amount = Math.round(toNumber(first[1]) * multiplier);
  if (!Number.isFinite(amount) || amount < 1 || amount > MAX_AMOUNT) return { ok: false, reason: "out_of_range" };

  // Text without the amount drives kind, date, category and description.
  const rest = (input.slice(0, first.index) + " " + input.slice(first.index! + first[0].length)).trim();
  const normalizedRest = normalize(rest);

  let kind: Kind = "expense";
  if (input.startsWith("+")) kind = "income";
  else if (!input.startsWith("-") && !hasMarker(normalizedRest, EXPENSE_MARKERS) && hasMarker(normalizedRest, INCOME_MARKERS)) {
    kind = "income";
  }

  let date = today;
  let withoutDate = rest;
  for (const [pattern, offset] of DATE_WORDS) {
    if (pattern.test(normalize(withoutDate))) {
      date = addDays(today, offset);
      break;
    }
  }
  withoutDate = withoutDate.replace(/\bante\s?ayer\b|\bantier\b|\bantes de ayer\b|\bayer\b|\bhoy\b/giu, " ");

  const categoryId = categorize(withoutDate, kind);
  const description = cleanDescription(withoutDate) || categoryById(categoryId).name;

  return {
    ok: true,
    entry: {
      kind,
      amount,
      date,
      description,
      categoryId,
      multipleAmounts: matches.length > 1,
    },
  };
}
