/**
 * Spec 003 through the bot: local Supabase + mocked Telegram API + fake extractors.
 * Covers HU-1…HU-5, CE-002, CE-003 and CE-004.
 */
import { existsSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Update } from "grammy/types";
import type { ReceiptData, ReceiptExtractor } from "@/features/receipts/types";
import { createReceiptRepository } from "@/features/receipts/repository";
import { createBot } from "@/features/telegram/bot";
import { createRepository } from "@/features/telegram/repository";
import { processUpdate } from "@/features/telegram/webhook";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

type Call = { method: string; payload: Record<string, unknown> };
let db: SupabaseClient;
let calls: Call[] = [];
let userId = "";
const TG = 920_000_000 + Math.floor(Math.random() * 1_000_000);
let updateId = Math.floor(Date.now() / 1000) * 1000 + 500;
const run = Date.now().toString(36);

/** What the fake AI "reads" next; `null` = unreadable, Error = provider down. */
let aiResult: ReceiptData | null | Error = null;
let ocrResult: ReceiptData | null = null;
let engineCalls: string[] = [];
let perDay = 15;

const fakeAi: ReceiptExtractor = {
  engine: "groq",
  extract: async () => {
    engineCalls.push("groq");
    if (aiResult instanceof Error) throw aiResult;
    return aiResult;
  },
};
const fakeOcr: ReceiptExtractor = {
  engine: "ocr",
  extract: async () => {
    engineCalls.push("ocr");
    return ocrResult;
  },
};

function bot() {
  const b = createBot({
    token: "123456:TEST_TOKEN_aaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    repo: createRepository(db),
    siteUrl: "http://127.0.0.1:3000",
    botInfo: { id: 1, is_bot: true, first_name: "B", username: "cash_gira_bot", can_join_groups: false, can_read_all_group_messages: false, supports_inline_queries: false, can_connect_to_business: false, has_main_web_app: false } as never,
    // Real clock: usage limits are counted against real insert timestamps.
    receipts: {
      repo: createReceiptRepository(db),
      limits: { perDay, perMonth: 200, groqPerDay: 10_000 },
      extractors: (groqAllowed) => (groqAllowed ? [fakeAi, fakeOcr] : [fakeOcr]),
      download: async () => new Uint8Array([1, 2, 3]),
    },
  });
  b.api.config.use(async (_prev, method, payload) => {
    calls.push({ method, payload: payload as Record<string, unknown> });
    const result = method === "sendMessage" || method === "editMessageText"
      ? { message_id: 77, date: 0, chat: { id: TG, type: "private" }, text: "" }
      : true;
    return { ok: true, result } as never;
  });
  return b;
}

const from = { id: TG, is_bot: false, first_name: "Brayan" };
const chat = { id: TG, type: "private", first_name: "Brayan" };
const send = (u: Update) => processUpdate(u, bot(), createRepository(db));

function photo(uniqueId: string): Update {
  return { update_id: ++updateId, message: { message_id: updateId, date: 0, from, chat, photo: [{ file_id: `small-${uniqueId}`, file_unique_id: `s-${uniqueId}`, width: 90, height: 90 }, { file_id: `file-${uniqueId}`, file_unique_id: uniqueId, width: 720, height: 1400, file_size: 100_000 }] } } as Update;
}
function document(mime: string, size = 1000): Update {
  return { update_id: ++updateId, message: { message_id: updateId, date: 0, from, chat, document: { file_id: "doc", file_unique_id: `doc-${updateId}`, mime_type: mime, file_size: size } } } as Update;
}
function callback(data: string): Update {
  return { update_id: ++updateId, callback_query: { id: `cb${updateId}`, from, chat_instance: "x", data, message: { message_id: 77, date: 0, chat, text: "x" } } } as Update;
}
function command(text: string): Update {
  return { update_id: ++updateId, message: { message_id: updateId, date: 0, from, chat, text, entities: [{ type: "bot_command", offset: 0, length: text.length }] } } as Update;
}

const lastText = () => String([...calls].reverse().find((c) => c.method === "sendMessage" || c.method === "editMessageText")?.payload.text ?? "");
const lastKeyboard = () => JSON.stringify([...calls].reverse().find((c) => c.payload.reply_markup)?.payload.reply_markup ?? "");
const draftIdFromKeyboard = () => lastKeyboard().match(/r[sog]:([0-9a-f-]{36})/)?.[1] ?? "";
const txs = async () => (await db.from("transactions").select("*").eq("user_id", userId).order("created_at")).data ?? [];

const NEQUI: ReceiptData = { direction: "out", amount: 6_500, date: "2026-11-29", counterparty: "Carlos Ruiz", bank: "nequi", reference: `M-${run}-1`, concept: null };
const OWN: ReceiptData = { direction: "out", amount: 44_500, date: "2026-11-19", counterparty: "Brayan Giraldo Ortiz", bank: "bancolombia", reference: `B-${run}`, concept: null };

beforeAll(async () => {
  db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.auth.admin.createUser({ email: `receipts.${run}@test.local`, password: "clave2026", email_confirm: true });
  if (error) throw error;
  userId = data.user.id;
  await db.from("profiles").insert({ id: userId, full_name: "Brayan Giraldo", privacy_accepted_at: new Date().toISOString() });
  await db.from("telegram_links").insert({ user_id: userId, telegram_user_id: TG, chat_id: TG, username: "brayan" });
});

afterAll(async () => {
  if (userId) await db.auth.admin.deleteUser(userId);
});

beforeEach(async () => {
  calls = [];
  engineCalls = [];
  // This suite sends many updates per minute; reset the anti-spam window between tests.
  await db.from("telegram_updates").delete().eq("telegram_user_id", TG);
});

describe("receipts in the bot", () => {
  it("HU-1/HU-2: reads, shows the draft and saves only after confirming (CE-002)", async () => {
    aiResult = NEQUI;
    await send(photo(`u1-${run}`));
    expect(calls[0].payload.text).toBe("🔎 Leyendo tu comprobante…");
    expect(lastText()).toContain("Revisa tu comprobante");
    expect(lastText()).toContain("$6.500");
    expect(lastText()).toContain("Para: Carlos Ruiz");
    expect(await txs()).toHaveLength(0); // nothing saved yet

    const draftId = draftIdFromKeyboard();
    await send(callback(`rs:${draftId}`));
    const [tx] = await txs();
    expect(tx).toMatchObject({ amount: 6500, source: "telegram_photo", receipt_file_id: `file-u1-${run}`, receipt_reference: NEQUI.reference, occurred_on: "2026-11-29" });
    expect(lastText()).toContain("Comprobante guardado");

    await send(callback(`rs:${draftId}`)); // double tap
    expect(await txs()).toHaveLength(1);
  });

  it("HU-4: the same image or reference is not saved twice", async () => {
    await send(photo(`u1-${run}`));
    expect(lastText()).toContain("Ya registraste este comprobante");
    expect(engineCalls).toHaveLength(0); // not even read

    aiResult = { ...NEQUI }; // same reference, different image
    await send(photo(`u2-${run}`));
    expect(lastText()).toContain("Ya registraste este comprobante");
  });

  it("HU-2.2/HU-2.3: change category, then discard", async () => {
    aiResult = { ...NEQUI, reference: `M-${run}-3`, amount: 18_000 };
    await send(photo(`u3-${run}`));
    const draftId = draftIdFromKeyboard();
    await send(callback(`rc:${draftId}`));
    expect(lastKeyboard()).toContain(`rk:${draftId}:transport`);
    await send(callback(`rk:${draftId}:transport`));
    expect(lastText()).toContain("Transporte");
    await send(callback(`rk:${draftId}:salary`)); // wrong kind is ignored
    expect(lastText()).toContain("Transporte");

    await send(callback(`rd:${draftId}`));
    expect(lastText()).toContain("Descartado");
    await send(callback(`rs:${draftId}`));
    expect((await txs()).some((t) => t.amount === 18000)).toBe(false);
  });

  it("HU-3: transfers to my own name ask first", async () => {
    aiResult = OWN;
    await send(photo(`u4-${run}`));
    expect(lastText()).toContain("¿Movimiento entre tus cuentas?");
    const draftId = draftIdFromKeyboard();
    await send(callback(`rs:${draftId}`)); // cannot save before answering
    expect(await txs()).toHaveLength(1);
    await send(callback(`ro:${draftId}`));
    expect(lastText()).toContain("no lo registré");
    expect(await txs()).toHaveLength(1);

    aiResult = { ...OWN, reference: `B2-${run}` };
    await send(photo(`u5-${run}`));
    const second = draftIdFromKeyboard();
    await send(callback(`rg:${second}`));
    expect(lastText()).toContain("Revisa tu comprobante");
    await send(callback(`rs:${second}`));
    expect((await txs()).some((t) => t.amount === 44500)).toBe(true);
  });

  it("CE-004: when the AI is down the OCR fallback is used", async () => {
    aiResult = new Error("429 Too Many Requests");
    ocrResult = { ...NEQUI, reference: `M-${run}-6`, amount: 9_900 };
    await send(photo(`u6-${run}`));
    expect(engineCalls).toEqual(["groq", "ocr"]);
    expect(lastText()).toContain("$9.900");
  });

  it("HU-1.3: unreadable images store nothing", async () => {
    aiResult = null;
    ocrResult = null;
    const before = (await txs()).length;
    await send(photo(`u7-${run}`));
    expect(lastText()).toContain("No pude leer un comprobante");
    expect(await txs()).toHaveLength(before);
  });

  it("RF-001: only image files are accepted", async () => {
    await send(document("application/pdf"));
    expect(lastText()).toContain("capturas o fotos");
    await send(document("image/png", 20 * 1024 * 1024));
    expect(lastText()).toContain("más de 10 MB");
  });

  it("HU-5 / CE-003: daily limit and /limite", async () => {
    perDay = 7; // 7 images were read above
    aiResult = { ...NEQUI, reference: `M-${run}-8` };
    await send(photo(`u8-${run}`));
    expect(lastText()).toContain("Ya usaste los 7 comprobantes de hoy");
    expect(engineCalls).toHaveLength(0);
    await send(command("/limite"));
    expect(lastText()).toContain("Hoy te quedan <b>0</b> de 7");
    perDay = 15;
  });
});
