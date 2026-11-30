import type { SupabaseClient } from "@supabase/supabase-js";
import type { Kind } from "@/features/telegram/categories";
import type { DraftInput } from "./draft";
import type { Engine } from "./types";

/** Server-side data access for receipts. Always scoped by userId (secret key bypasses RLS). */
export type Draft = {
  id: string;
  kind: Kind;
  amount: number;
  occurred_on: string;
  date_guessed: boolean;
  counterparty: string | null;
  bank: string | null;
  reference: string | null;
  description: string;
  category_id: string;
  engine: Engine;
  own_transfer: boolean;
  status: "pending" | "saved" | "discarded" | "own_transfer";
  expires_at: string;
};

const DRAFT_COLUMNS =
  "id, kind, amount, occurred_on, date_guessed, counterparty, bank, reference, description, category_id, engine, own_transfer, status, expires_at";

export type SaveError = "not_found" | "already_saved" | "expired" | "needs_answer" | "duplicate" | "unexpected";

export function createReceiptRepository(db: SupabaseClient) {
  const toDraft = (row: Record<string, unknown>): Draft => ({ ...(row as Draft), amount: Number(row.amount) });

  return {
    async usageSince(userId: string, since: Date): Promise<number> {
      const { count, error } = await db
        .from("receipt_usage")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("created_at", since.toISOString());
      if (error) throw error;
      return count ?? 0;
    },

    /** Global usage of one engine (free-tier guard). */
    async engineUsageSince(engine: Engine, since: Date): Promise<number> {
      const { count, error } = await db
        .from("receipt_usage")
        .select("id", { count: "exact", head: true })
        .eq("engine", engine)
        .gte("created_at", since.toISOString());
      if (error) throw error;
      return count ?? 0;
    },

    async recordUsage(userId: string, engine: Engine | "none"): Promise<void> {
      await db.from("receipt_usage").insert({ user_id: userId, engine });
      if (Math.random() < 0.02) {
        const cutoff = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString();
        await db.from("receipt_usage").delete().lt("created_at", cutoff);
        await db.from("receipt_drafts").delete().lt("expires_at", new Date().toISOString()); // RF-005
      }
    },

    /** RF-007: the same image already saved by this user. */
    async savedByFile(userId: string, fileUniqueId: string): Promise<{ occurred_on: string } | null> {
      const { data } = await db
        .from("transactions")
        .select("occurred_on")
        .eq("user_id", userId)
        .eq("receipt_file_unique_id", fileUniqueId)
        .maybeSingle();
      return data;
    },

    async savedByReference(userId: string, reference: string): Promise<{ occurred_on: string } | null> {
      const { data } = await db
        .from("transactions")
        .select("occurred_on")
        .eq("user_id", userId)
        .eq("receipt_reference", reference)
        .maybeSingle();
      return data;
    },

    async createDraft(
      userId: string,
      input: DraftInput & { fileId: string; fileUniqueId: string; engine: Engine },
    ): Promise<Draft> {
      const { data, error } = await db
        .from("receipt_drafts")
        .insert({
          user_id: userId,
          file_id: input.fileId,
          file_unique_id: input.fileUniqueId,
          kind: input.kind,
          amount: input.amount,
          occurred_on: input.date,
          date_guessed: input.dateGuessed,
          counterparty: input.counterparty?.slice(0, 120) ?? null,
          bank: input.bank?.slice(0, 40) ?? null,
          reference: input.reference?.slice(0, 80) ?? null,
          description: input.description,
          category_id: input.categoryId,
          engine: input.engine,
          own_transfer: input.ownTransfer,
        })
        .select(DRAFT_COLUMNS)
        .single();
      if (error) throw error;
      return toDraft(data);
    },

    /** Only pending, unexpired drafts of this user. */
    async pendingDraft(userId: string, id: string): Promise<Draft | null> {
      const { data, error } = await db
        .from("receipt_drafts")
        .select(DRAFT_COLUMNS)
        .eq("user_id", userId)
        .eq("id", id)
        .eq("status", "pending")
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();
      if (error) throw error;
      return data ? toDraft(data) : null;
    },

    async updatePending(
      userId: string,
      id: string,
      patch: Partial<Pick<Draft, "category_id" | "own_transfer" | "status">>,
    ): Promise<Draft | null> {
      const { data, error } = await db
        .from("receipt_drafts")
        .update(patch)
        .eq("user_id", userId)
        .eq("id", id)
        .eq("status", "pending")
        .gt("expires_at", new Date().toISOString())
        .select(DRAFT_COLUMNS)
        .maybeSingle();
      if (error) throw error;
      return data ? toDraft(data) : null;
    },

    async save(userId: string, id: string): Promise<{ ok: true; transactionId: string } | { ok: false; error: SaveError }> {
      const { data, error } = await db.rpc("save_receipt_draft", { p_draft_id: id, p_user_id: userId });
      if (!error) return { ok: true, transactionId: data as string };
      const known: SaveError[] = ["not_found", "already_saved", "expired", "needs_answer", "duplicate"];
      return { ok: false, error: known.find((k) => error.message.includes(k)) ?? "unexpected" };
    },
  };
}

export type ReceiptRepository = ReturnType<typeof createReceiptRepository>;
