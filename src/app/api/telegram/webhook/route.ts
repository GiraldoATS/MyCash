import type { Update } from "grammy/types";
import { NextResponse, type NextRequest } from "next/server";
import { telegramEnv } from "@/lib/env.server";
import { getBot } from "@/features/telegram/server";
import { isValidSecret, processUpdate } from "@/features/telegram/webhook";

export const maxDuration = 30;

/** Telegram webhook (also fed by scripts/bot-dev.mts in local development). */
export async function POST(request: NextRequest) {
  const { TELEGRAM_WEBHOOK_SECRET } = telegramEnv();
  if (!isValidSecret(request.headers.get("x-telegram-bot-api-secret-token"), TELEGRAM_WEBHOOK_SECRET)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let update: Update;
  try {
    update = (await request.json()) as Update;
    if (typeof update?.update_id !== "number") throw new Error("invalid update");
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  try {
    const { bot, repo } = await getBot();
    const outcome = await processUpdate(update, bot, repo);
    return NextResponse.json({ ok: true, outcome });
  } catch (error) {
    // Always 200 after recording the update: retries would not help and could duplicate replies.
    console.error("telegram webhook failed", error);
    return NextResponse.json({ ok: true, outcome: "error" });
  }
}
