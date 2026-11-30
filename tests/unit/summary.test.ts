import { describe, expect, it } from "vitest";
import { lastMonths, monthLabel, parseMonth, shiftMonth } from "@/features/transactions/month";
import { transactionSchema } from "@/features/transactions/schemas";
import { dailyExpenses, expensesByCategory, monthlyTrend, totalsOf, variation, type Tx } from "@/features/transactions/summary";

const tx = (p: Partial<Tx>): Tx => ({
  id: Math.random().toString(),
  kind: "expense",
  amount: 1000,
  occurred_on: "2026-11-10",
  description: "x",
  category_id: "food",
  source: "web",
  ...p,
});

describe("totalsOf / variation (CE-003)", () => {
  it("sums income, expense, balance and savings rate", () => {
    expect(totalsOf([tx({ kind: "income", amount: 2_000_000, category_id: "salary" }), tx({ amount: 500_000 })])).toEqual({
      income: 2_000_000,
      expense: 500_000,
      balance: 1_500_000,
      savingsRate: 0.75,
    });
  });

  it("has no savings rate without income", () => {
    expect(totalsOf([tx({ amount: 100 })]).savingsRate).toBeNull();
  });

  it("computes variation only with a base", () => {
    expect(variation(120, 100)).toBeCloseTo(0.2);
    expect(variation(50, 0)).toBeNull();
  });
});

describe("dailyExpenses", () => {
  it("has one point per elapsed day of the current month", () => {
    const now = new Date("2026-11-15T15:00:00Z");
    const days = dailyExpenses([tx({ occurred_on: "2026-11-03", amount: 300 }), tx({ occurred_on: "2026-11-03", amount: 200 }), tx({ kind: "income", occurred_on: "2026-11-03", amount: 9 })], "2026-11", now);
    expect(days).toHaveLength(15);
    expect(days[2]).toEqual({ day: 3, date: "2026-11-03", amount: 500 });
  });

  it("covers the whole month for past months", () => {
    expect(dailyExpenses([], "2026-02", new Date("2026-11-15T15:00:00Z"))).toHaveLength(28);
  });
});

describe("expensesByCategory", () => {
  it("sorts and folds beyond the max into Otras", () => {
    const ids = ["food", "transport", "housing", "utilities", "health", "education", "entertainment", "shopping"];
    const txs = ids.map((id, i) => tx({ category_id: id, amount: (ids.length - i) * 100 }));
    const slices = expensesByCategory(txs, 6);
    expect(slices.map((s) => s.id)).toEqual(["food", "transport", "housing", "utilities", "health", "education", "_rest"]);
    expect(slices.at(-1)).toMatchObject({ name: "Otras", amount: 300 });
    expect(slices.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1);
  });

  it("ignores income", () => {
    expect(expensesByCategory([tx({ kind: "income", category_id: "salary" })])).toEqual([]);
  });
});

describe("months", () => {
  it("parses and clamps ?mes=", () => {
    const now = new Date("2026-11-15T15:00:00Z");
    expect(parseMonth("2026-10", now)).toBe("2026-10");
    expect(parseMonth("2027-01", now)).toBe("2026-11");
    expect(parseMonth("hola", now)).toBe("2026-11");
    expect(parseMonth(undefined, now)).toBe("2026-11");
  });

  it("shifts across years and labels in Spanish", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(lastMonths("2026-02", 3)).toEqual(["2025-12", "2026-01", "2026-02"]);
    expect(monthLabel("2026-11")).toBe("noviembre 2026");
  });

  it("builds the 6-month trend", () => {
    const trend = monthlyTrend([tx({ occurred_on: "2026-10-01", amount: 7 }), tx({ kind: "income", occurred_on: "2026-11-01", amount: 9, category_id: "salary" })], ["2026-10", "2026-11"]);
    expect(trend).toEqual([
      { month: "2026-10", label: "oct", income: 0, expense: 7 },
      { month: "2026-11", label: "nov", income: 9, expense: 0 },
    ]);
  });
});

describe("transactionSchema (RF-002)", () => {
  const valid = { kind: "expense", amount: "$ 25.000", occurredOn: "2026-11-10", description: " Almuerzo ", categoryId: "food" };

  it("normalizes valid input", () => {
    expect(transactionSchema.parse(valid)).toEqual({ ...valid, amount: 25_000, description: "Almuerzo" });
  });

  it.each([
    [{ amount: "0" }, "amount"],
    [{ amount: "1.000.000.000" }, "amount"],
    [{ description: "" }, "description"],
    [{ categoryId: "salary" }, "categoryId"],
    [{ occurredOn: "30/11/2026" }, "occurredOn"],
  ])("rejects %j", (patch, field) => {
    const result = transactionSchema.safeParse({ ...valid, ...patch });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path[0])).toContain(field);
  });
});
