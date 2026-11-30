import { describe, expect, it } from "vitest";
import { parseEntry } from "@/features/telegram/parse-entry";

const TODAY = "2026-11-30";
const YESTERDAY = "2026-11-29";
const DAY_BEFORE = "2026-11-28";

type Case = [text: string, amount: number, kind: "expense" | "income", category: string, description?: string, date?: string];

/** CE-002: at least 95% must parse with the right amount and kind. Target here: 100%. */
const CASES: Case[] = [
  // amount formats
  ["gasté 25.000 en almuerzo", 25_000, "expense", "food", "Almuerzo"],
  ["almuerzo 25000", 25_000, "expense", "food", "Almuerzo"],
  ["almuerzo $25.000", 25_000, "expense", "food", "Almuerzo"],
  ["almuerzo $ 25.000", 25_000, "expense", "food", "Almuerzo"],
  ["almuerzo 25,000", 25_000, "expense", "food", "Almuerzo"],
  ["almuerzo 25k", 25_000, "expense", "food", "Almuerzo"],
  ["almuerzo 25K", 25_000, "expense", "food", "Almuerzo"],
  ["almuerzo 25 mil", 25_000, "expense", "food", "Almuerzo"],
  ["almuerzo 25 lucas", 25_000, "expense", "food", "Almuerzo"],
  ["almuerzo 12.5k", 12_500, "expense", "food", "Almuerzo"],
  ["arriendo 1.200.000", 1_200_000, "expense", "housing", "Arriendo"],
  ["arriendo 1,2 millones", 1_200_000, "expense", "housing", "Arriendo"],
  ["arriendo 1.2 millones", 1_200_000, "expense", "housing", "Arriendo"],
  ["arriendo 1 millón", 1_000_000, "expense", "housing", "Arriendo"],
  ["arriendo un palo 1 palo", 1_000_000, "expense", "housing"],
  ["moto 2 palos", 2_000_000, "expense", "transport", "Moto"],
  ["computador 3m", 3_000_000, "expense", "other_expense", "Computador"],
  ["25000", 25_000, "expense", "other_expense", "Otros"],
  ["$7.500 tinto", 7_500, "expense", "food", "Tinto"],
  ["1500 pan", 1_500, "expense", "food", "Pan"],
  ["1.500 pan", 1_500, "expense", "food", "Pan"],
  ["999999999 test", 999_999_999, "expense", "other_expense"],

  // categories (expense)
  ["uber 18.500", 18_500, "expense", "transport", "Uber"],
  ["taxi 12 mil", 12_000, "expense", "transport", "Taxi"],
  ["transmilenio 3.200", 3_200, "expense", "transport", "Transmilenio"],
  ["tanqueé gasolina 80.000", 80_000, "expense", "transport"],
  ["peaje 14.700", 14_700, "expense", "transport", "Peaje"],
  ["mercado en el éxito 230.000", 230_000, "expense", "food", "Mercado en el éxito"],
  ["compras en el D1 45.300", 45_300, "expense", "food"],
  ["domicilio rappi 38.900", 38_900, "expense", "food", "Domicilio rappi"],
  ["pagué la luz 95.000", 95_000, "expense", "utilities", "Luz"],
  ["internet claro 89.900", 89_900, "expense", "utilities", "Internet claro"],
  ["recarga celular 20000", 20_000, "expense", "utilities", "Recarga celular"],
  ["droguería 32.000", 32_000, "expense", "health", "Droguería"],
  ["cita médico 60 mil", 60_000, "expense", "health", "Cita médico"],
  ["gimnasio 110.000", 110_000, "expense", "health", "Gimnasio"],
  ["matrícula universidad 4.500.000", 4_500_000, "expense", "education"],
  ["curso de platzi 120000", 120_000, "expense", "education", "Curso de platzi"],
  ["netflix 26.900", 26_900, "expense", "entertainment", "Netflix"],
  ["cine con Laura 40.000", 40_000, "expense", "entertainment", "Cine con Laura"],
  ["cervezas 30k", 30_000, "expense", "entertainment", "Cervezas"],
  ["tenis nuevos 280.000", 280_000, "expense", "shopping", "Tenis nuevos"],
  ["compré ropa 150 mil", 150_000, "expense", "shopping", "Ropa"],
  ["cuota tarjeta de crédito 350.000", 350_000, "expense", "debt"],
  ["abono préstamo 500.000", 500_000, "expense", "debt"],
  ["concentrado para el perro 85.000", 85_000, "expense", "pets"],
  ["veterinario 70000", 70_000, "expense", "pets", "Veterinario"],
  ["regalo mamá 100.000", 100_000, "expense", "shopping", "Regalo mamá"],

  // income
  ["+2.500.000 salario", 2_500_000, "income", "salary", "Salario"],
  ["+50000", 50_000, "income", "other_income", "Otros ingresos"],
  ["me pagaron 1.800.000", 1_800_000, "income", "other_income"],
  ["me pagaron la quincena 1,3 millones", 1_300_000, "income", "salary", "Quincena"],
  ["sueldo 3.200.000", 3_200_000, "income", "salary", "Sueldo"],
  ["ingreso nómina 2.900.000", 2_900_000, "income", "salary"],
  ["recibí 200 mil de mi mamá", 200_000, "income", "transfers_in"],
  ["me consignaron 150.000", 150_000, "income", "transfers_in"],
  ["me transfirieron 80k", 80_000, "income", "transfers_in"],
  ["vendí 50.000 en empanadas", 50_000, "income", "sales", "Empanadas"],
  ["prima 1.400.000", 1_400_000, "income", "salary", "Prima"],

  // expense markers win over income words
  ["pagué el salario de la empleada 1.300.000", 1_300_000, "expense", "other_expense"],
  ["-20000 ajuste", 20_000, "expense", "other_expense", "Ajuste"],

  // dates
  ["almuerzo 25000 ayer", 25_000, "expense", "food", "Almuerzo", YESTERDAY],
  ["ayer taxi 9.000", 9_000, "expense", "transport", "Taxi", YESTERDAY],
  ["antier mercado 120.000", 120_000, "expense", "food", "Mercado", DAY_BEFORE],
  ["anteayer cine 30k", 30_000, "expense", "entertainment", "Cine", DAY_BEFORE],
  ["hoy almuerzo 20 mil", 20_000, "expense", "food", "Almuerzo", TODAY],
];

describe("parseEntry (CE-002)", () => {
  it("covers at least 60 phrases", () => {
    expect(CASES.length).toBeGreaterThanOrEqual(60);
  });

  it.each(CASES)("%j", (text, amount, kind, category, description, date = TODAY) => {
    const result = parseEntry(text, TODAY);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.entry.amount).toBe(amount);
    expect(result.entry.kind).toBe(kind);
    expect(result.entry.categoryId).toBe(category);
    expect(result.entry.date).toBe(date);
    if (description) expect(result.entry.description).toBe(description);
  });
});

describe("parseEntry edge cases", () => {
  it.each(["hola", "almuerzo con Juan", "¿cuánto llevo?", "", "compras en el D1"])(
    "rejects %j without an amount (HU-4.6)",
    (text) => {
      expect(parseEntry(text, TODAY)).toEqual({ ok: false, reason: "no_amount" });
    },
  );

  it.each(["almuerzo 0", "carro 1.000.000.000", "casa 2000 millones"])("rejects out-of-range %j (HU-4.7)", (text) => {
    expect(parseEntry(text, TODAY)).toEqual({ ok: false, reason: "out_of_range" });
  });

  it("uses only the first amount and flags the rest", () => {
    const result = parseEntry("almuerzo 25000 y taxi 12000", TODAY);
    expect(result.ok && result.entry.amount).toBe(25_000);
    expect(result.ok && result.entry.multipleAmounts).toBe(true);
  });

  it("does not read digits glued to words as amounts", () => {
    const result = parseEntry("compras D1 30000", TODAY);
    expect(result.ok && result.entry.amount).toBe(30_000);
    expect(result.ok && result.entry.multipleAmounts).toBe(false);
  });

  it("keeps descriptions within 200 characters", () => {
    const result = parseEntry(`almuerzo 1000 ${"x".repeat(500)}`, TODAY);
    expect(result.ok && result.entry.description.length).toBeLessThanOrEqual(200);
  });
});
