import { describe, expect, it } from "vitest";
import { buildDraft } from "@/features/receipts/draft";
import { extractReceipt } from "@/features/receipts/extract";
import { toReceiptData } from "@/features/receipts/groq";
import { bogotaDayStart, bogotaMonthStart, checkUsage, DEFAULT_LIMITS } from "@/features/receipts/limits";
import { isOwnName } from "@/features/receipts/own-transfer";
import { parseReceiptText, parseSpanishDate } from "@/features/receipts/templates";
import { parseLooseAmount, type ReceiptExtractor } from "@/features/receipts/types";

/** Anonymized OCR output with the same layout as real receipts (names and numbers are fake). */
const BANCOLOMBIA_OUT = `¡Transferencia exitosa!
Comprobante No. 1234567890
19 Nov 2026 - 09:16 am.
Datos de la transferencia 7
Valor de la transferencia
$ 44.500
Producto destino 7
Laura Pérez Gómez
Nequi
3000000000
Producto origen 7
Cuenta de Ahorros
Ahorros
*0000`;

const NEQUI_OUT = `10:326 al — €
<- Detalle del movimiento ? <
(O Envío Realizado
N-
O) ¡Escanea este QR con Nequi para verificar tu envío al
instante!
Para
Carlos Ruiz
¿Cuánto?
$ 6.500,00
Número Nequi
300 000 0000
Fecha
29 de noviembre de 2026 alas 10:32 a.m.
Referencia
M00000001
¿De dónde salió la plata?
Disponible`;

const NEQUI_IN = `Detalle del movimiento
Recibiste
De
Marta López
¿Cuánto?
$ 120.000,00
Fecha
3 de diciembre de 2026 a las 8:01 p. m.
Referencia
M00000002`;

describe("bank templates (OCR fallback)", () => {
  it("reads a Bancolombia transfer", () => {
    expect(parseReceiptText(BANCOLOMBIA_OUT)).toEqual({
      direction: "out",
      amount: 44_500,
      date: "2026-11-19",
      counterparty: "Laura Pérez Gómez",
      bank: "bancolombia",
      reference: "1234567890",
      concept: null,
    });
  });

  it("reads a Nequi payment with cents", () => {
    expect(parseReceiptText(NEQUI_OUT)).toEqual({
      direction: "out",
      amount: 6_500,
      date: "2026-11-29",
      counterparty: "Carlos Ruiz",
      bank: "nequi",
      reference: "M00000001",
      concept: null,
    });
  });

  it("reads money received in Nequi as income", () => {
    expect(parseReceiptText(NEQUI_IN)).toMatchObject({ direction: "in", amount: 120_000, counterparty: "Marta López", date: "2026-12-03" });
  });

  it("rejects text that is not a receipt", () => {
    expect(parseReceiptText("Hola, ¿cómo estás?\nNos vemos mañana")).toBeNull();
  });

  it.each([
    ["19 Nov 2026 - 09:16", "2026-11-19"],
    ["29 de noviembre de 2026", "2026-11-29"],
    ["1 ene. 2027", "2027-01-01"],
    ["sin fecha", null],
  ])("parses date %j", (text, expected) => {
    expect(parseSpanishDate(text)).toBe(expected);
  });
});

describe("parseLooseAmount", () => {
  it.each([
    ["$ 6.500,00", 6_500],
    ["44.500", 44_500],
    ["6,500.00", 6_500],
    ["6500", 6_500],
    ["1.250.000", 1_250_000],
    ["abc", null],
  ])("%j → %j", (raw, expected) => {
    expect(parseLooseAmount(raw)).toBe(expected);
  });
});

describe("isOwnName (RF-006)", () => {
  it.each([
    ["Brayan Giraldo", "Brayan Giraldo Ortiz", true],
    ["Brayan Giraldo", "GIRALDO ORTIZ BRAYAN", true],
    ["Brayan Giraldo", "Bráyan Giráldo", true],
    ["Brayan Giraldo", "Brayan Pérez", false],
    ["Brayan Giraldo", "Yomaira Izquierdo", false],
    ["Brayan Giraldo", null, false],
    ["Ana", "Ana", true],
    ["Ana", "Ana María Pérez", false],
  ])("%j vs %j → %j", (mine, theirs, expected) => {
    expect(isOwnName(mine, theirs)).toBe(expected);
  });
});

describe("AI output validation (RF-002)", () => {
  it("accepts valid JSON and normalizes the amount", () => {
    expect(
      toReceiptData(JSON.stringify({ is_receipt: true, direction: "out", amount: "$ 6.500,00", date: "2026-11-29", counterparty: " Carlos ", bank: "nequi", reference: "M1", concept: null })),
    ).toEqual({ direction: "out", amount: 6_500, date: "2026-11-29", counterparty: "Carlos", bank: "nequi", reference: "M1", concept: null });
  });

  it.each([
    "no es json",
    JSON.stringify({ is_receipt: false }),
    JSON.stringify({ is_receipt: true, amount: 0 }),
    JSON.stringify({ is_receipt: true, amount: 5_000_000_000 }),
    JSON.stringify({ is_receipt: true }),
  ])("rejects %j", (content) => {
    expect(toReceiptData(content)).toBeNull();
  });

  it("drops malformed dates instead of failing", () => {
    expect(toReceiptData(JSON.stringify({ is_receipt: true, amount: 1000, date: "29/11/2026" }))?.date).toBeNull();
  });
});

describe("extractReceipt fallback (CE-004)", () => {
  const data = { direction: "out" as const, amount: 1000, date: null, counterparty: null, bank: null, reference: null, concept: null };
  const failing: ReceiptExtractor = { engine: "groq", extract: async () => { throw new Error("429 rate limit"); } };
  const empty: ReceiptExtractor = { engine: "groq", extract: async () => null };
  const ocr: ReceiptExtractor = { engine: "ocr", extract: async () => data };

  it("uses the fallback when the AI fails", async () => {
    expect(await extractReceipt([failing, ocr], new Uint8Array(), "image/jpeg")).toEqual({ data, engine: "ocr" });
  });

  it("uses the fallback when the AI cannot read it", async () => {
    expect(await extractReceipt([empty, ocr], new Uint8Array(), "image/jpeg")).toEqual({ data, engine: "ocr" });
  });

  it("returns no data when every extractor fails", async () => {
    expect((await extractReceipt([failing, empty], new Uint8Array(), "image/jpeg")).data).toBeNull();
  });
});

describe("buildDraft", () => {
  const today = "2026-11-30";

  it("flags transfers to my own name (HU-3)", () => {
    const draft = buildDraft({ direction: "out", amount: 44_500, date: "2026-11-19", counterparty: "Brayan Giraldo Ortiz", bank: "bancolombia", reference: "1941", concept: null }, "Brayan Giraldo", today);
    expect(draft).toMatchObject({ kind: "expense", ownTransfer: true, description: "Para Brayan Giraldo Ortiz", date: "2026-11-19", dateGuessed: false });
  });

  it("makes received money an income in Transferencias recibidas", () => {
    const draft = buildDraft({ direction: "in", amount: 120_000, date: "2026-11-30", counterparty: "Marta", bank: "nequi", reference: null, concept: null }, "Brayan Giraldo", today);
    expect(draft).toMatchObject({ kind: "income", categoryId: "transfers_in", description: "De Marta", ownTransfer: false });
  });

  it("uses today when the date is missing or in the future", () => {
    const base = { direction: "out" as const, amount: 1000, counterparty: null, bank: "nequi", reference: null, concept: null };
    expect(buildDraft({ ...base, date: null }, "X", today)).toMatchObject({ date: today, dateGuessed: true });
    expect(buildDraft({ ...base, date: "2027-01-01" }, "X", today)).toMatchObject({ date: today, dateGuessed: true });
  });

  it("suggests a category from the concept", () => {
    expect(buildDraft({ direction: "out", amount: 18_000, date: today, counterparty: "Uber", bank: "nequi", reference: null, concept: null }, "X", today).categoryId).toBe("transport");
  });
});

describe("limits (HU-5)", () => {
  it("allows until the daily and monthly limits", () => {
    expect(checkUsage(14, 100, DEFAULT_LIMITS)).toMatchObject({ allowed: true, remainingToday: 1 });
    expect(checkUsage(15, 100, DEFAULT_LIMITS)).toMatchObject({ allowed: false, reason: "day" });
    expect(checkUsage(3, 200, DEFAULT_LIMITS)).toMatchObject({ allowed: false, reason: "month" });
  });

  it("counts days and months in Colombia's time zone", () => {
    const now = new Date("2026-12-01T03:00:00Z"); // still Nov 30 in Bogotá
    expect(bogotaDayStart(now).toISOString()).toBe("2026-11-30T05:00:00.000Z");
    expect(bogotaMonthStart(now).toISOString()).toBe("2026-11-01T05:00:00.000Z");
  });
});
