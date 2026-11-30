import { timingSafeEqual } from "node:crypto";
import type { Bot } from "grammy";
import type { Update } from "grammy/types";
import type { BotContext } from "./bot";
import { SLOW_DOWN } from "./messages";
import type { Repository } from "./repository";

export const SPAM_LIMIT_PER_MINUTE = 20;

/** RF-008: constant-time comparison of the X-Telegram-Bot-Api-Secret-Token header. */
export function isValidSecret(received: string | null, expected: string): boolean {
  if (!received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function senderOf(update: Update): { userId: number | null; chatId: number | null; isPrivate: boolean } {
  const message = update.message ?? update.edited_message;
  if (message) {
    return { userId: message.from?.id ?? null, chatId: message.chat.id, isPrivate: message.chat.type === "private" };
  }
  const callback = update.callback_query;
  if (callback) {
    return {
      userId: callback.from.id,
      chatId: callback.message?.chat.id ?? null,
      isPrivate: callback.message?.chat.type === "private",
    };
  }
  return { userId: null, chatId: null, isPrivate: false };
}

export type ProcessOutcome = "processed" | "duplicate" | "ignored" | "rate_limited";

/**
 * Idempotency (RF-007) + anti-spam (constitution III), then hand over to grammY.
 * Only the update id and the sender id are stored, never the content (RF-004).
 */
export async function processUpdate(update: Update, bot: Bot<BotContext>, repo: Repository): Promise<ProcessOutcome> {
  const sender = senderOf(update);
  if (!sender.isPrivate || sender.userId === null) return "ignored";

  const isNew = await repo.recordUpdate(update.update_id, sender.userId);
  if (!isNew) return "duplicate";

  const recent = await repo.countRecentUpdates(sender.userId, 60);
  if (recent > SPAM_LIMIT_PER_MINUTE) {
    // Warn only once per burst, then stay silent.
    if (recent === SPAM_LIMIT_PER_MINUTE + 1 && sender.chatId !== null) {
      await bot.api.sendMessage(sender.chatId, SLOW_DOWN).catch(() => undefined);
    }
    if (update.callback_query) await bot.api.answerCallbackQuery(update.callback_query.id).catch(() => undefined);
    return "rate_limited";
  }

  await bot.handleUpdate(update);
  return "processed";
}
