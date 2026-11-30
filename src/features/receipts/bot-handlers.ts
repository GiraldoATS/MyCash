import type { Bot } from "grammy";
import type { BotContext } from "@/features/telegram/bot";
import { categoriesOf } from "@/features/telegram/categories";
import { todayInBogota } from "@/features/telegram/dates";
import { txKeyboard, txSummary } from "@/features/telegram/messages";
import type { Repository } from "@/features/telegram/repository";
import { buildDraft } from "./draft";
import { extractReceipt } from "./extract";
import { bogotaDayStart, bogotaMonthStart, checkUsage, type ReceiptLimits } from "./limits";
import {
  DRAFT_EXPIRED,
  READING,
  TOO_BIG,
  UNREADABLE,
  UNSUPPORTED_FILE,
  alreadySaved,
  draftCategoryKeyboard,
  draftKeyboard,
  draftMessage,
  limitReached,
  limitStatus,
  ownTransferKeyboard,
  ownTransferMessage,
} from "./messages";
import type { Draft, ReceiptRepository } from "./repository";
import type { ReceiptExtractor } from "./types";

export type ReceiptDeps = {
  repo: ReceiptRepository;
  limits: ReceiptLimits;
  /** Extractor chain; `groqAllowed` is false once the global daily AI cap is reached. */
  extractors: (groqAllowed: boolean) => ReceiptExtractor[];
  download: (fileId: string) => Promise<Uint8Array>;
};

const MAX_BYTES = 10 * 1024 * 1024;
const IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const HTML = { parse_mode: "HTML" as const };
const UUID = "([0-9a-f-]{36})";

export function registerReceiptHandlers(
  bot: Bot<BotContext>,
  deps: ReceiptDeps,
  txRepo: Repository,
  now: () => Date,
) {
  const today = () => todayInBogota(now());
  const { repo, limits } = deps;

  const render = (draft: Draft) =>
    draft.own_transfer
      ? { text: ownTransferMessage(draft), keyboard: ownTransferKeyboard(draft.id) }
      : { text: draftMessage(draft, today()), keyboard: draftKeyboard(draft.id) };

  async function handleImage(ctx: BotContext, fileId: string, fileUniqueId: string, mime: string, size?: number) {
    const account = ctx.account!;
    if (size && size > MAX_BYTES) return void (await ctx.reply(TOO_BIG));

    const saved = await repo.savedByFile(account.userId, fileUniqueId);
    if (saved) return void (await ctx.reply(alreadySaved(saved.occurred_on, today())));

    const at = now();
    const [usedToday, usedMonth] = await Promise.all([
      repo.usageSince(account.userId, bogotaDayStart(at)),
      repo.usageSince(account.userId, bogotaMonthStart(at)),
    ]);
    const usage = checkUsage(usedToday, usedMonth, limits);
    if (!usage.allowed) return void (await ctx.reply(limitReached(usage.reason, limits.perDay, limits.perMonth), HTML));

    const status = await ctx.reply(READING);
    const edit = (text: string, extra: Record<string, unknown> = {}) =>
      ctx.api.editMessageText(ctx.chat!.id, status.message_id, text, { ...HTML, ...extra });

    const groqAllowed = (await repo.engineUsageSince("groq", bogotaDayStart(at))) < limits.groqPerDay;
    const image = await deps.download(fileId);
    const result = await extractReceipt(deps.extractors(groqAllowed), image, mime, (m) => console.warn("receipt", m));
    await repo.recordUsage(account.userId, result.engine);
    if (!result.data) return void (await edit(UNREADABLE));

    const input = buildDraft(result.data, account.fullName, today());
    if (input.reference) {
      const dup = await repo.savedByReference(account.userId, input.reference);
      if (dup) return void (await edit(alreadySaved(dup.occurred_on, today())));
    }

    const draft = await repo.createDraft(account.userId, {
      ...input,
      fileId,
      fileUniqueId,
      engine: result.engine as "groq" | "ocr",
    });
    const view = render(draft);
    await edit(view.text, { reply_markup: view.keyboard });
  }

  bot.on("message:photo", async (ctx) => {
    const photo = ctx.message.photo.at(-1)!; // largest size
    await handleImage(ctx, photo.file_id, photo.file_unique_id, "image/jpeg", photo.file_size);
  });

  bot.on("message:document", async (ctx) => {
    const doc = ctx.message.document;
    if (!doc.mime_type || !IMAGE_MIMES.has(doc.mime_type)) return void (await ctx.reply(UNSUPPORTED_FILE, HTML));
    await handleImage(ctx, doc.file_id, doc.file_unique_id, doc.mime_type, doc.file_size);
  });

  bot.command("limite", async (ctx) => {
    const at = now();
    const [usedToday, usedMonth] = await Promise.all([
      repo.usageSince(ctx.account!.userId, bogotaDayStart(at)),
      repo.usageSince(ctx.account!.userId, bogotaMonthStart(at)),
    ]);
    const u = checkUsage(usedToday, usedMonth, limits);
    await ctx.reply(limitStatus(u.remainingToday, u.remainingMonth, limits.perDay, limits.perMonth), HTML);
  });

  async function expired(ctx: BotContext) {
    await ctx.answerCallbackQuery({ text: "Este comprobante venció" });
    await ctx.editMessageText(DRAFT_EXPIRED).catch(() => undefined);
  }

  // HU-2.1 Save
  bot.callbackQuery(new RegExp(`^rs:${UUID}$`), async (ctx) => {
    const userId = ctx.account!.userId;
    const result = await repo.save(userId, ctx.match[1]);
    if (result.ok) {
      const tx = await txRepo.getTransaction(userId, result.transactionId);
      await ctx.answerCallbackQuery({ text: "Guardado" });
      if (tx) {
        await ctx.editMessageText(txSummary(tx, today(), "✅ <b>Comprobante guardado</b>"), {
          ...HTML,
          reply_markup: txKeyboard(tx.id),
        });
      }
      return;
    }
    if (result.error === "already_saved") return void (await ctx.answerCallbackQuery({ text: "Ya estaba guardado" }));
    if (result.error === "duplicate") {
      await ctx.answerCallbackQuery();
      await ctx.editMessageText("📌 Ya registraste este comprobante. No lo guardé de nuevo.");
      return;
    }
    if (result.error === "needs_answer") return void (await ctx.answerCallbackQuery({ text: "Primero responde la pregunta" }));
    return expired(ctx);
  });

  // HU-2.2 Category before saving
  bot.callbackQuery(new RegExp(`^rc:${UUID}$`), async (ctx) => {
    const draft = await repo.pendingDraft(ctx.account!.userId, ctx.match[1]);
    if (!draft) return expired(ctx);
    await ctx.answerCallbackQuery();
    await ctx.editMessageReplyMarkup({ reply_markup: draftCategoryKeyboard(draft) });
  });

  bot.callbackQuery(new RegExp(`^rk:${UUID}:([a-z_]{2,20})$`), async (ctx) => {
    const userId = ctx.account!.userId;
    const current = await repo.pendingDraft(userId, ctx.match[1]);
    if (!current) return expired(ctx);
    if (!categoriesOf(current.kind).some((c) => c.id === ctx.match[2])) return void (await ctx.answerCallbackQuery());
    const draft = await repo.updatePending(userId, current.id, { category_id: ctx.match[2] });
    if (!draft) return expired(ctx);
    const view = render(draft);
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(view.text, { ...HTML, reply_markup: view.keyboard });
  });

  bot.callbackQuery(new RegExp(`^rb:${UUID}$`), async (ctx) => {
    const draft = await repo.pendingDraft(ctx.account!.userId, ctx.match[1]);
    if (!draft) return expired(ctx);
    await ctx.answerCallbackQuery();
    await ctx.editMessageReplyMarkup({ reply_markup: render(draft).keyboard });
  });

  // HU-2.3 Discard
  bot.callbackQuery(new RegExp(`^rd:${UUID}$`), async (ctx) => {
    const draft = await repo.updatePending(ctx.account!.userId, ctx.match[1], { status: "discarded" });
    if (!draft) return expired(ctx);
    await ctx.answerCallbackQuery({ text: "Descartado" });
    await ctx.editMessageText("❌ Descartado. No guardé nada.");
  });

  // HU-3 Own accounts
  bot.callbackQuery(new RegExp(`^ro:${UUID}$`), async (ctx) => {
    const draft = await repo.updatePending(ctx.account!.userId, ctx.match[1], { status: "own_transfer" });
    if (!draft) return expired(ctx);
    await ctx.answerCallbackQuery();
    await ctx.editMessageText("🔁 Listo, no lo registré: es un movimiento entre tus cuentas.");
  });

  bot.callbackQuery(new RegExp(`^rg:${UUID}$`), async (ctx) => {
    const draft = await repo.updatePending(ctx.account!.userId, ctx.match[1], { own_transfer: false });
    if (!draft) return expired(ctx);
    const view = render(draft);
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(view.text, { ...HTML, reply_markup: view.keyboard });
  });
}
