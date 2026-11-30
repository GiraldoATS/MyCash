/**
 * Local development: reads updates from Telegram with long polling and forwards
 * them to the local webhook route, so the PC never needs to be exposed to the internet.
 *
 *   pnpm dev        (in one terminal)
 *   pnpm bot:dev    (in another)
 */
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const target = `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3000"}/api/telegram/webhook`;

if (!token || !secret) {
  console.error("✖ Faltan TELEGRAM_BOT_TOKEN o TELEGRAM_WEBHOOK_SECRET en .env.local");
  process.exitCode = 1;
} else {
  await run(token, secret);
}

async function telegram<T>(token: string, method: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await response.json()) as { ok: boolean; result: T; description?: string };
  if (!json.ok) throw new Error(`${method}: ${json.description}`);
  return json.result;
}

async function run(token: string, secret: string) {
  // Polling and webhooks are mutually exclusive in Telegram.
  await telegram(token, "deleteWebhook", { drop_pending_updates: false });
  const me = await telegram<{ username: string }>(token, "getMe", {});
  await telegram(token, "setMyCommands", {
    commands: [
      { command: "hoy", description: "Movimientos de hoy" },
      { command: "mes", description: "Resumen del mes" },
      { command: "ultimos", description: "Últimos 5 movimientos" },
      { command: "deshacer", description: "Borrar mi último registro" },
      { command: "ayuda", description: "Cómo registrar movimientos" },
      { command: "desvincular", description: "Desconectar este Telegram" },
    ],
  });
  console.log(`✔ @${me.username} escuchando (long polling) → ${target}`);
  console.log("  Ctrl+C para detener.");

  let offset = 0;
  for (;;) {
    try {
      const updates = await telegram<{ update_id: number }[]>(token, "getUpdates", {
        offset,
        timeout: 30,
        allowed_updates: ["message", "edited_message", "callback_query"],
      });
      for (const update of updates) {
        offset = update.update_id + 1;
        const response = await fetch(target, {
          method: "POST",
          headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret },
          body: JSON.stringify(update),
        });
        const result = (await response.json().catch(() => ({}))) as { outcome?: string };
        console.log(`  update ${update.update_id} → ${response.status} ${result.outcome ?? ""}`);
      }
    } catch (error) {
      console.error("  error:", error instanceof Error ? error.message : error);
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
}
