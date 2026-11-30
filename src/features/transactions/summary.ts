import { categoryById, type Kind } from "@/features/telegram/categories";
import { todayInBogota } from "@/features/telegram/dates";
import { monthBounds, shortMonthLabel } from "./month";

export type Tx = {
  id: string;
  kind: Kind;
  amount: number;
  occurred_on: string;
  description: string;
  category_id: string;
  source: "telegram_text" | "telegram_photo" | "web";
  receipt_file_id?: string | null;
  created_at?: string;
};

export type Totals = { income: number; expense: number; balance: number; savingsRate: number | null };

export function totalsOf(txs: Pick<Tx, "kind" | "amount">[]): Totals {
  let income = 0;
  let expense = 0;
  for (const tx of txs) {
    if (tx.kind === "income") income += tx.amount;
    else expense += tx.amount;
  }
  const balance = income - expense;
  return { income, expense, balance, savingsRate: income > 0 ? balance / income : null };
}

/** Relative change; null when there is no base to compare with. */
export function variation(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return (current - previous) / previous;
}

/** One bar per day of the month (up to today for the current month). */
export function dailyExpenses(txs: Tx[], month: string, now = new Date()): { day: number; date: string; amount: number }[] {
  const { from, to } = monthBounds(month);
  const today = todayInBogota(now);
  const last = to < today ? to : today < from ? from : today;
  const lastDay = Number(last.slice(8, 10));
  const byDay = new Map<string, number>();
  for (const tx of txs) {
    if (tx.kind === "expense") byDay.set(tx.occurred_on, (byDay.get(tx.occurred_on) ?? 0) + tx.amount);
  }
  return Array.from({ length: lastDay }, (_, i) => {
    const date = `${month}-${String(i + 1).padStart(2, "0")}`;
    return { day: i + 1, date, amount: byDay.get(date) ?? 0 };
  });
}

export type CategorySlice = { id: string; name: string; emoji: string; amount: number; share: number };

/** Expenses by category, largest first; beyond `max` they fold into "Otras". */
export function expensesByCategory(txs: Tx[], max = 6): CategorySlice[] {
  const sums = new Map<string, number>();
  let total = 0;
  for (const tx of txs) {
    if (tx.kind !== "expense") continue;
    sums.set(tx.category_id, (sums.get(tx.category_id) ?? 0) + tx.amount);
    total += tx.amount;
  }
  const sorted = [...sums.entries()].sort((a, b) => b[1] - a[1]);
  const slices: CategorySlice[] = sorted.slice(0, max).map(([id, amount]) => {
    const c = categoryById(id);
    return { id, name: c.name, emoji: c.emoji, amount, share: total ? amount / total : 0 };
  });
  const rest = sorted.slice(max).reduce((sum, [, amount]) => sum + amount, 0);
  if (rest > 0) slices.push({ id: "_rest", name: "Otras", emoji: "➕", amount: rest, share: rest / total });
  return slices;
}

export function monthlyTrend(txs: Tx[], months: string[]): { month: string; label: string; income: number; expense: number }[] {
  return months.map((month) => {
    const t = totalsOf(txs.filter((tx) => tx.occurred_on.startsWith(month)));
    return { month, label: shortMonthLabel(month), income: t.income, expense: t.expense };
  });
}
