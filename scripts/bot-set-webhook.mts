/**
 * Production (feature 009): registers the webhook URL and the bot commands menu.
 *
 *   pnpm bot:set-webhook --url https://tu-app.vercel.app
 */
import { existsSync } from "node:fs";
import { parseArgs } from "node:util";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const { values } = parseArgs({ options: { url: { type: "string" } } });
const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;

async function call(method: string, body: Record<string, unknown>) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await response.json()) as { ok: boolean; description?: string };
  console.log(`${json.ok ? "✔" : "✖"} ${method}${json.description ? `: ${json.description}` : ""}`);
  return json.ok;
}

if (!token || !secret || !values.url?.startsWith("https://")) {
  console.error("Uso: pnpm bot:set-webhook --url https://tu-app.vercel.app  (requiere TELEGRAM_BOT_TOKEN y TELEGRAM_WEBHOOK_SECRET)");
  process.exitCode = 1;
} else {
  await call("setWebhook", {
    url: `${values.url.replace(/\/$/, "")}/api/telegram/webhook`,
    secret_token: secret,
    allowed_updates: ["message", "edited_message", "callback_query"],
    drop_pending_updates: true,
  });
  await call("setMyCommands", {
    commands: [
      { command: "hoy", description: "Movimientos de hoy" },
      { command: "mes", description: "Resumen del mes" },
      { command: "ultimos", description: "Últimos 5 movimientos" },
      { command: "deshacer", description: "Borrar mi último registro" },
      { command: "ayuda", description: "Cómo registrar movimientos" },
      { command: "desvincular", description: "Desconectar este Telegram" },
    ],
  });
}
