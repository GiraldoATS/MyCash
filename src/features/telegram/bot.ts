import { Bot, InlineKeyboard, type Context } from "grammy";
import type { BotFullInfo } from "grammy/types";
import { categoryById } from "./categories";
import { monthRange, todayInBogota } from "./dates";
import { escapeHtml, formatCOP } from "./format";
import { hashLinkToken, isLinkTokenShape } from "./link-token";
import {
  ERROR,
  HELP,
  NO_AMOUNT,
  ONLY_TEXT,
  OUT_OF_RANGE,
  TX_GONE,
  categoryKeyboard,
  latestMessage,
  monthMessage,
  todayMessage,
  txKeyboard,
  txSummary,
  unlinkedMessage,
} from "./messages";
import { parseEntry } from "./parse-entry";
import { LinkError, type Account, type Repository } from "./repository";
import { registerReceiptHandlers, type ReceiptDeps } from "@/features/receipts/bot-handlers";

export type BotContext = Context & { account: Account | null };

export type BotDeps = {
  token: string;
  repo: Repository;
  siteUrl: string;
  botInfo?: BotFullInfo;
  apiRoot?: string;
  now?: () => Date;
  /** Feature 003. Without it, images get the "text only" answer. */
  receipts?: ReceiptDeps;
};

const HTML = { parse_mode: "HTML" as const };
const UNDO_WINDOW_MS = 24 * 60 * 60 * 1000;

export function createBot({ token, repo, siteUrl, botInfo, apiRoot, now = () => new Date(), receipts }: BotDeps) {
  const bot = new Bot<BotContext>(token, { botInfo, client: apiRoot ? { apiRoot } : undefined });
  const today = () => todayInBogota(now());

  // RF-003: private chats only (groups and channels are ignored).
  bot.use(async (ctx, next) => {
    const chatType = ctx.chat?.type ?? ctx.callbackQuery?.message?.chat.type;
    if (chatType !== "private" || !ctx.from) return;
    ctx.account = await repo.findAccount(ctx.from.id);
    await next();
  });

  // HU-1: /start <token> links the account; plain /start greets.
  bot.command("start", async (ctx) => {
    const payload = ctx.match.trim();
    if (payload) {
      if (!isLinkTokenShape(payload)) {
        await ctx.reply("⚠️ Este enlace no es válido. Genera uno nuevo desde la web: Mi cuenta → Vincular Telegram.");
        return;
      }
      try {
        const userId = await repo.link(hashLinkToken(payload), ctx.from!.id, ctx.chat.id, ctx.from!.username ?? null);
        const name = (await repo.profileName(userId)).split(/\s+/)[0];
        await ctx.reply(`🎉 ¡Hola ${escapeHtml(name)}! Tu cuenta quedó vinculada ✅\n\n${HELP}`, HTML);
      } catch (error) {
        if (error instanceof LinkError && error.code === "telegram_taken") {
          await ctx.reply(
            "⚠️ Este Telegram ya está vinculado a otra cuenta de MyCash. Primero desvincúlalo con /desvincular desde esa cuenta.",
          );
        } else if (error instanceof LinkError && error.code === "invalid_token") {
          await ctx.reply("⌛ Este enlace venció o ya se usó. Genera uno nuevo desde la web: Mi cuenta → Vincular Telegram.");
        } else {
          throw error;
        }
      }
      return;
    }
    if (ctx.account) {
      await ctx.reply(`👋 ¡Hola de nuevo, ${escapeHtml(ctx.account.fullName.split(/\s+/)[0])}!\n\n${HELP}`, HTML);
    } else {
      await ctx.reply(unlinkedMessage(siteUrl), HTML);
    }
  });

  // HU-3: everything below requires a linked account. Nothing is stored for strangers.
  bot.use(async (ctx, next) => {
    if (!ctx.account) {
      if (ctx.callbackQuery) await ctx.answerCallbackQuery();
      await ctx.reply(unlinkedMessage(siteUrl), HTML);
      return;
    }
    await next();
  });

  bot.command("ayuda", (ctx) => ctx.reply(HELP, HTML));
  bot.command("help", (ctx) => ctx.reply(HELP, HTML));

  bot.command("hoy", async (ctx) => {
    const day = today();
    const txs = await repo.listBetween(ctx.account!.userId, day, day);
    await ctx.reply(todayMessage(txs), HTML);
  });

  bot.command("mes", async (ctx) => {
    const day = today();
    const { from, to } = monthRange(day);
    const txs = await repo.listBetween(ctx.account!.userId, from, to);
    await ctx.reply(monthMessage(txs, day), HTML);
  });

  bot.command("ultimos", async (ctx) => {
    const txs = await repo.latest(ctx.account!.userId, 5);
    await ctx.reply(latestMessage(txs, today()), HTML);
  });

  bot.command("deshacer", async (ctx) => {
    const last = await repo.lastTransactionSince(ctx.account!.userId, new Date(now().getTime() - UNDO_WINDOW_MS));
    if (!last) {
      await ctx.reply("No tienes registros de las últimas 24 horas para deshacer.");
      return;
    }
    await repo.deleteTransaction(ctx.account!.userId, last.id);
    await ctx.reply(`↩️ Eliminé tu último registro: ${escapeHtml(last.description)} (${formatCOP(last.amount)}).`, HTML);
  });

  bot.command("desvincular", (ctx) =>
    ctx.reply("¿Seguro que quieres desvincular este Telegram de tu cuenta de MyCash?", {
      reply_markup: new InlineKeyboard().text("Sí, desvincular", "u:yes").text("Cancelar", "u:no"),
    }),
  );

  bot.callbackQuery("u:yes", async (ctx) => {
    await repo.unlink(ctx.account!.userId);
    await ctx.answerCallbackQuery();
    await ctx.editMessageText("🔌 Listo, este Telegram quedó desvinculado. Puedes volver a vincularlo desde la web.");
  });

  bot.callbackQuery("u:no", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.editMessageText("👍 Sigues vinculado.");
  });

  // HU-5: transaction buttons (always scoped to the current user).
  bot.callbackQuery(/^c:([0-9a-f-]{36})$/, async (ctx) => {
    const tx = await repo.getTransaction(ctx.account!.userId, ctx.match[1]);
    if (!tx) return gone(ctx);
    await ctx.answerCallbackQuery();
    await ctx.editMessageReplyMarkup({ reply_markup: categoryKeyboard(tx) });
  });

  bot.callbackQuery(/^b:([0-9a-f-]{36})$/, async (ctx) => {
    const tx = await repo.getTransaction(ctx.account!.userId, ctx.match[1]);
    if (!tx) return gone(ctx);
    await ctx.answerCallbackQuery();
    await ctx.editMessageReplyMarkup({ reply_markup: txKeyboard(tx.id) });
  });

  bot.callbackQuery(/^s:([0-9a-f-]{36}):([a-z_]{2,20})$/, async (ctx) => {
    const tx = await repo.setCategory(ctx.account!.userId, ctx.match[1], ctx.match[2]);
    if (!tx) return gone(ctx);
    await ctx.answerCallbackQuery({ text: `Categoría: ${categoryById(tx.category_id).name}` });
    await ctx.editMessageText(txSummary(tx, today()), { ...HTML, reply_markup: txKeyboard(tx.id) });
  });

  bot.callbackQuery(/^d:([0-9a-f-]{36})$/, async (ctx) => {
    const tx = await repo.deleteTransaction(ctx.account!.userId, ctx.match[1]);
    if (!tx) return gone(ctx);
    await ctx.answerCallbackQuery({ text: "Eliminado" });
    await ctx.editMessageText(txSummary(tx, today(), "🗑️ <b>Movimiento eliminado</b>"), HTML);
  });

  if (receipts) registerReceiptHandlers(bot, receipts, repo, now);

  bot.on("callback_query:data", (ctx) => ctx.answerCallbackQuery());

  // HU-4: free text → transaction.
  bot.on("message:text", async (ctx) => {
    const text = ctx.message.text;
    if (text.startsWith("/")) {
      await ctx.reply("No conozco ese comando. Escribe /ayuda para ver la lista.");
      return;
    }
    const parsed = parseEntry(text, today());
    if (!parsed.ok) {
      await ctx.reply(parsed.reason === "no_amount" ? NO_AMOUNT : OUT_OF_RANGE, HTML);
      return;
    }
    const { entry } = parsed;
    const tx = await repo.insertTransaction(ctx.account!.userId, {
      kind: entry.kind,
      amount: entry.amount,
      date: entry.date,
      description: entry.description,
      categoryId: entry.categoryId,
      rawText: text,
      source: "telegram_text",
    });
    const note = entry.multipleAmounts ? "\n\nℹ️ Vi varios montos y registré solo el primero. Envía un movimiento por mensaje." : "";
    await ctx.reply(txSummary(tx, today()) + note, { ...HTML, reply_markup: txKeyboard(tx.id) });
  });

  bot.on("message", (ctx) => ctx.reply(ONLY_TEXT, HTML));

  bot.catch(async (err) => {
    console.error("bot error", err.error);
    try {
      await err.ctx.reply(ERROR);
    } catch {
      // ignore: the chat may be unreachable
    }
  });

  return bot;
}

async function gone(ctx: BotContext) {
  await ctx.answerCallbackQuery({ text: TX_GONE });
  try {
    await ctx.editMessageReplyMarkup({ reply_markup: undefined });
  } catch {
    // message may be too old to edit
  }
}
