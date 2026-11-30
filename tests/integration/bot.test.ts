/**
 * T030: the bot end to end against local Supabase, with the Telegram API mocked
 * through a grammY transformer (no network). Covers HU-1…HU-6, CE-003 and CE-004.
 */
import { existsSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Update } from "grammy/types";
import { createBot } from "@/features/telegram/bot";
import { generateLinkToken, hashLinkToken } from "@/features/telegram/link-token";
import { SLOW_DOWN } from "@/features/telegram/messages";
import { createRepository } from "@/features/telegram/repository";
import { processUpdate } from "@/features/telegram/webhook";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

type Call = { method: string; payload: Record<string, unknown> };

let db: SupabaseClient;
let calls: Call[] = [];
const users: Record<"ana" | "beto", string> = { ana: "", beto: "" };
const TG = { ana: 900_000_001, beto: 900_000_002, stranger: 900_000_003, spammer: 900_000_004 };
let updateId = Math.floor(Date.now() / 1000) * 1000;
const run = Date.now().toString(36);

const repo = () => createRepository(db);
const bot = () => {
  const b = createBot({
    token: "123456:TEST_TOKEN_aaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    repo: repo(),
    siteUrl: "http://127.0.0.1:3000",
    botInfo: {
      id: 1, is_bot: true, first_name: "MyCashBot", username: "cash_gira_bot",
      can_join_groups: true, can_read_all_group_messages: false, supports_inline_queries: false,
      can_connect_to_business: false, has_main_web_app: false,
    } as never,
    now: () => new Date("2026-11-30T15:00:00Z"),
  });
  b.api.config.use(async (_prev, method, payload) => {
    calls.push({ method, payload: payload as Record<string, unknown> });
    const result = method === "sendMessage" || method === "editMessageText"
      ? { message_id: 1, date: 0, chat: { id: 1, type: "private" }, text: "" }
      : true;
    return { ok: true, result } as never;
  });
  return b;
};

const from = (id: number) => ({ id, is_bot: false, first_name: "Test", username: `u${id}` });

function message(tgId: number, text: string, chatType: "private" | "group" = "private"): Update {
  const command = text.match(/^\/\w+/)?.[0];
  return {
    update_id: ++updateId,
    message: {
      message_id: updateId,
      date: 0,
      from: from(tgId),
      chat: chatType === "private" ? { id: tgId, type: "private", first_name: "Test" } : { id: -1, type: "group", title: "G" },
      text,
      entities: command ? [{ type: "bot_command", offset: 0, length: command.length }] : undefined,
    },
  } as Update;
}

function photo(tgId: number): Update {
  return {
    update_id: ++updateId,
    message: { message_id: updateId, date: 0, from: from(tgId), chat: { id: tgId, type: "private", first_name: "T" }, photo: [{ file_id: "f", file_unique_id: "u", width: 1, height: 1 }] },
  } as Update;
}

function callback(tgId: number, data: string): Update {
  return {
    update_id: ++updateId,
    callback_query: {
      id: `cb${updateId}`,
      from: from(tgId),
      chat_instance: "x",
      data,
      message: { message_id: 1, date: 0, chat: { id: tgId, type: "private", first_name: "T" }, text: "x" },
    },
  } as Update;
}

const send = (update: Update) => processUpdate(update, bot(), repo());
const lastText = () => {
  const call = [...calls].reverse().find((c) => c.method === "sendMessage" || c.method === "editMessageText");
  return String(call?.payload.text ?? "");
};

async function newToken(userId: string) {
  const token = generateLinkToken();
  await db.from("telegram_link_tokens").insert({ token_hash: hashLinkToken(token), user_id: userId });
  return token;
}

async function transactionsOf(userId: string) {
  const { data } = await db.from("transactions").select("*").eq("user_id", userId).order("created_at");
  return data ?? [];
}

beforeAll(async () => {
  db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  for (const name of ["ana", "beto"] as const) {
    const { data, error } = await db.auth.admin.createUser({ email: `${name}.bot.${run}@test.local`, password: "clave2026", email_confirm: true });
    if (error) throw error;
    users[name] = data.user.id;
    await db.from("profiles").insert({ id: data.user.id, full_name: name === "ana" ? "Ana Gómez" : "Beto", privacy_accepted_at: new Date().toISOString() });
  }
  await db.from("telegram_links").delete().in("telegram_user_id", Object.values(TG));
  // Fixed Telegram ids: clear the anti-spam window left by previous runs.
  await db.from("telegram_updates").delete().in("telegram_user_id", Object.values(TG));
});

afterAll(async () => {
  for (const id of Object.values(users)) if (id) await db.auth.admin.deleteUser(id);
});

beforeEach(() => {
  calls = [];
});

describe("bot", () => {
  it("HU-3: strangers get instructions and nothing is stored", async () => {
    expect(await send(message(TG.stranger, "almuerzo 25000"))).toBe("processed");
    expect(lastText()).toContain("funciona solo con invitación");
    const { count } = await db.from("transactions").select("id", { count: "exact", head: true }).eq("raw_text", "almuerzo 25000");
    expect(count).toBe(0);
  });

  it("RF-003: group chats are ignored", async () => {
    expect(await send(message(TG.ana, "almuerzo 25000", "group"))).toBe("ignored");
    expect(calls).toHaveLength(0);
  });

  it("HU-1: /start with a valid token links the account", async () => {
    await send(message(TG.ana, "/start not-a-token"));
    expect(lastText()).toContain("no es válido");

    const token = await newToken(users.ana);
    await send(message(TG.ana, `/start ${token}`));
    expect(lastText()).toContain("¡Hola Ana! Tu cuenta quedó vinculada");
    const { data } = await db.from("telegram_links").select("telegram_user_id").eq("user_id", users.ana).single();
    expect(Number(data?.telegram_user_id)).toBe(TG.ana);

    await send(message(TG.ana, `/start ${token}`));
    expect(lastText()).toContain("venció o ya se usó"); // HU-1.3
  });

  it("HU-1.4: a Telegram linked to another account cannot be taken", async () => {
    const token = await newToken(users.beto);
    await send(message(TG.ana, `/start ${token}`));
    expect(lastText()).toContain("ya está vinculado a otra cuenta");

    const own = await newToken(users.beto);
    await send(message(TG.beto, `/start ${own}`));
    expect(lastText()).toContain("¡Hola Beto!");
  });

  it("HU-4: text becomes a transaction with buttons", async () => {
    await send(message(TG.ana, "gasté 25.000 en almuerzo"));
    const [tx] = await transactionsOf(users.ana);
    expect(tx).toMatchObject({ kind: "expense", amount: 25000, category_id: "food", description: "Almuerzo", source: "telegram_text", raw_text: "gasté 25.000 en almuerzo", occurred_on: "2026-11-30" });
    expect(lastText()).toContain("$25.000");
    const keyboard = JSON.stringify(calls.at(-1)?.payload.reply_markup);
    expect(keyboard).toContain(`c:${tx.id}`);
    expect(keyboard).toContain(`d:${tx.id}`);
  });

  it("HU-4.6: messages without an amount are not stored", async () => {
    await send(message(TG.ana, "hola bot"));
    expect(lastText()).toContain("No encontré un monto");
    expect(await transactionsOf(users.ana)).toHaveLength(1);
  });

  it("CE-004: a repeated update is processed once", async () => {
    const update = message(TG.ana, "taxi 12.000");
    expect(await send(update)).toBe("processed");
    expect(await send(update)).toBe("duplicate");
    expect((await transactionsOf(users.ana)).filter((t) => t.description === "Taxi")).toHaveLength(1);
  });

  it("HU-5.1: change the category with the buttons", async () => {
    const [tx] = await transactionsOf(users.ana);
    await send(callback(TG.ana, `c:${tx.id}`));
    expect(JSON.stringify(calls.find((c) => c.method === "editMessageReplyMarkup")?.payload)).toContain(`s:${tx.id}:transport`);

    await send(callback(TG.ana, `s:${tx.id}:entertainment`));
    const [updated] = await transactionsOf(users.ana);
    expect(updated.category_id).toBe("entertainment");
    expect(lastText()).toContain("Entretenimiento");
  });

  it("CE-003: nobody can change or delete someone else's transaction", async () => {
    const [anaTx] = await transactionsOf(users.ana);
    await send(callback(TG.beto, `d:${anaTx.id}`));
    await send(callback(TG.beto, `s:${anaTx.id}:food`));
    const answers = calls.filter((c) => c.method === "answerCallbackQuery").map((c) => c.payload.text);
    expect(answers).toEqual(["Este movimiento ya no existe.", "Este movimiento ya no existe."]);
    const [still] = await transactionsOf(users.ana);
    expect(still).toMatchObject({ id: anaTx.id, category_id: "entertainment" });
  });

  it("HU-6: /hoy, /mes and /ultimos", async () => {
    await send(message(TG.ana, "+2.500.000 salario"));
    await send(message(TG.ana, "/hoy"));
    expect(lastText()).toContain("Almuerzo");
    await send(message(TG.ana, "/mes"));
    expect(lastText()).toMatch(/Noviembre[\s\S]*Ingresos: <b>\$2\.500\.000[\s\S]*Gastos: <b>\$37\.000[\s\S]*Balance: <b>\$2\.463\.000/);
    await send(message(TG.ana, "/ultimos"));
    expect(lastText()).toContain("Últimos movimientos");
  });

  it("HU-5.2 / 5.3: delete with the button and /deshacer", async () => {
    const before = await transactionsOf(users.ana);
    await send(callback(TG.ana, `d:${before[0].id}`));
    expect(lastText()).toContain("Movimiento eliminado");
    await send(message(TG.ana, "/deshacer"));
    expect(lastText()).toContain("Eliminé tu último registro");
    expect(await transactionsOf(users.ana)).toHaveLength(before.length - 2);
  });

  it("images without the receipts module get the generic answer", async () => {
    await send(photo(TG.ana));
    expect(lastText()).toContain("Entiendo mensajes de texto");
  });

  it("anti-spam: more than 20 updates per minute are dropped with one warning", async () => {
    const outcomes = [];
    for (let i = 0; i < 22; i++) outcomes.push(await send(message(TG.spammer, `/ayuda`)));
    expect(outcomes.filter((o) => o === "rate_limited")).toHaveLength(2);
    expect(calls.filter((c) => c.payload.text === SLOW_DOWN)).toHaveLength(1);
  });

  it("HU-2.2: /desvincular asks for confirmation and unlinks", async () => {
    await send(message(TG.beto, "/desvincular"));
    expect(JSON.stringify(calls.at(-1)?.payload.reply_markup)).toContain("u:yes");
    await send(callback(TG.beto, "u:yes"));
    const { count } = await db.from("telegram_links").select("user_id", { count: "exact", head: true }).eq("user_id", users.beto);
    expect(count).toBe(0);
    await send(message(TG.beto, "almuerzo 1000"));
    expect(lastText()).toContain("funciona solo con invitación"); // HU-2.3
  });
});
