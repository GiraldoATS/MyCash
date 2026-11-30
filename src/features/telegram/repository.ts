import type { SupabaseClient } from "@supabase/supabase-js";
import type { Kind } from "./categories";

/**
 * Data access for the bot. It runs with the secret key (RLS bypassed), so
 * EVERY query that touches user data is filtered by `userId` (RNF-003, CE-003).
 */
export type Account = { userId: string; fullName: string; chatId: number };

export type Transaction = {
  id: string;
  kind: Kind;
  amount: number;
  occurred_on: string;
  description: string;
  category_id: string;
  created_at: string;
};

export type NewTransaction = {
  kind: Kind;
  amount: number;
  date: string;
  description: string;
  categoryId: string;
  rawText: string;
  source: "telegram_text" | "telegram_photo";
};

const TX_COLUMNS = "id, kind, amount, occurred_on, description, category_id, created_at";

export class LinkError extends Error {
  constructor(public readonly code: "invalid_token" | "telegram_taken" | "unexpected") {
    super(code);
  }
}

export function createRepository(db: SupabaseClient) {
  return {
    async findAccount(telegramUserId: number): Promise<Account | null> {
      const { data, error } = await db
        .from("telegram_links")
        .select("user_id, chat_id, profiles(full_name)")
        .eq("telegram_user_id", telegramUserId)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const profile = data.profiles as unknown as { full_name: string } | null;
      return { userId: data.user_id, chatId: Number(data.chat_id), fullName: profile?.full_name ?? "" };
    },

    async link(tokenHash: string, telegramUserId: number, chatId: number, username: string | null): Promise<string> {
      const { data, error } = await db.rpc("link_telegram", {
        p_token_hash: tokenHash,
        p_telegram_user_id: telegramUserId,
        p_chat_id: chatId,
        p_username: username,
      });
      if (error) {
        if (error.message.includes("invalid_token")) throw new LinkError("invalid_token");
        if (error.message.includes("telegram_taken")) throw new LinkError("telegram_taken");
        throw new LinkError("unexpected");
      }
      return data as string;
    },

    async profileName(userId: string): Promise<string> {
      const { data } = await db.from("profiles").select("full_name").eq("id", userId).single();
      return (data?.full_name as string) ?? "";
    },

    async unlink(userId: string): Promise<void> {
      const { error } = await db.from("telegram_links").delete().eq("user_id", userId);
      if (error) throw error;
    },

    async insertTransaction(userId: string, tx: NewTransaction): Promise<Transaction> {
      const { data, error } = await db
        .from("transactions")
        .insert({
          user_id: userId,
          kind: tx.kind,
          amount: tx.amount,
          occurred_on: tx.date,
          description: tx.description,
          category_id: tx.categoryId,
          raw_text: tx.rawText.slice(0, 1000),
          source: tx.source,
        })
        .select(TX_COLUMNS)
        .single();
      if (error) throw error;
      return normalizeTx(data);
    },

    async getTransaction(userId: string, id: string): Promise<Transaction | null> {
      const { data, error } = await db
        .from("transactions")
        .select(TX_COLUMNS)
        .eq("user_id", userId)
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data ? normalizeTx(data) : null;
    },

    async setCategory(userId: string, id: string, categoryId: string): Promise<Transaction | null> {
      const { data, error } = await db
        .from("transactions")
        .update({ category_id: categoryId })
        .eq("user_id", userId)
        .eq("id", id)
        .select(TX_COLUMNS)
        .maybeSingle();
      if (error) {
        if (error.message.includes("category_kind_mismatch")) return null;
        throw error;
      }
      return data ? normalizeTx(data) : null;
    },

    async deleteTransaction(userId: string, id: string): Promise<Transaction | null> {
      const { data, error } = await db
        .from("transactions")
        .delete()
        .eq("user_id", userId)
        .eq("id", id)
        .select(TX_COLUMNS)
        .maybeSingle();
      if (error) throw error;
      return data ? normalizeTx(data) : null;
    },

    async lastTransactionSince(userId: string, since: Date): Promise<Transaction | null> {
      const { data, error } = await db
        .from("transactions")
        .select(TX_COLUMNS)
        .eq("user_id", userId)
        .gte("created_at", since.toISOString())
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data ? normalizeTx(data) : null;
    },

    async listBetween(userId: string, from: string, to: string): Promise<Transaction[]> {
      const { data, error } = await db
        .from("transactions")
        .select(TX_COLUMNS)
        .eq("user_id", userId)
        .gte("occurred_on", from)
        .lte("occurred_on", to)
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(5000);
      if (error) throw error;
      return (data ?? []).map(normalizeTx);
    },

    async latest(userId: string, limit: number): Promise<Transaction[]> {
      const { data, error } = await db
        .from("transactions")
        .select(TX_COLUMNS)
        .eq("user_id", userId)
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data ?? []).map(normalizeTx);
    },

    /** Returns false when the update was already processed (RF-007). */
    async recordUpdate(updateId: number, telegramUserId: number | null): Promise<boolean> {
      const { error } = await db
        .from("telegram_updates")
        .insert({ update_id: updateId, telegram_user_id: telegramUserId });
      if (!error) {
        if (Math.random() < 0.02) {
          const cutoff = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
          await db.from("telegram_updates").delete().lt("received_at", cutoff);
        }
        return true;
      }
      if (error.code === "23505") return false;
      throw error;
    },

    async countRecentUpdates(telegramUserId: number, seconds: number): Promise<number> {
      const since = new Date(Date.now() - seconds * 1000).toISOString();
      const { count, error } = await db
        .from("telegram_updates")
        .select("update_id", { count: "exact", head: true })
        .eq("telegram_user_id", telegramUserId)
        .gte("received_at", since);
      if (error) throw error;
      return count ?? 0;
    },
  };
}

export type Repository = ReturnType<typeof createRepository>;

function normalizeTx(row: Record<string, unknown>): Transaction {
  return { ...(row as Transaction), amount: Number(row.amount) };
}
