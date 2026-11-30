import "server-only";
import { createClient } from "@/lib/supabase/server";
import { monthBounds } from "./month";
import { totalsOf, type Totals, type Tx } from "./summary";

const COLUMNS = "id, kind, amount, occurred_on, description, category_id, source, receipt_file_id, created_at";
const MAX_ROWS = 5000;

function normalize(rows: Record<string, unknown>[] | null): Tx[] {
  return (rows ?? []).map((row) => ({ ...(row as Tx), amount: Number(row.amount) }));
}

/** RF-001: the user's session + RLS — only their own rows come back. */
export async function getTransactionsBetween(from: string, to: string): Promise<Tx[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .select(COLUMNS)
    .gte("occurred_on", from)
    .lte("occurred_on", to)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(MAX_ROWS);
  if (error) throw new Error(error.message);
  return normalize(data);
}

export type Filters = { month: string; kind?: "expense" | "income"; categoryId?: string; q?: string };

export const PAGE_SIZE = 25;

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export async function getFilteredTransactions(filters: Filters): Promise<Tx[]> {
  const supabase = await createClient();
  const { from, to } = monthBounds(filters.month);
  let query = supabase
    .from("transactions")
    .select(COLUMNS)
    .gte("occurred_on", from)
    .lte("occurred_on", to)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(MAX_ROWS);
  if (filters.kind) query = query.eq("kind", filters.kind);
  if (filters.categoryId) query = query.eq("category_id", filters.categoryId);
  if (filters.q) query = query.ilike("description", `%${escapeLike(filters.q)}%`);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return normalize(data);
}

export async function listTransactions(
  filters: Filters,
  page: number,
): Promise<{ rows: Tx[]; total: number; pages: number; page: number; totals: Totals }> {
  const all = await getFilteredTransactions(filters);
  const pages = Math.max(Math.ceil(all.length / PAGE_SIZE), 1);
  const current = Math.min(Math.max(page, 1), pages);
  return {
    rows: all.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
    total: all.length,
    pages,
    page: current,
    totals: totalsOf(all),
  };
}

export async function getRecentTransactions(limit = 5): Promise<Tx[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .select(COLUMNS)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return normalize(data);
}
