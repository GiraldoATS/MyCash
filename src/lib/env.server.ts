import "server-only";
import { z } from "zod";

const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(1),
  /** HMAC key used to hash emails/IPs in auth_attempts. */
  AUTH_ATTEMPTS_SECRET: z.string().min(32),
});

export const serverEnv = serverSchema.parse({
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  AUTH_ATTEMPTS_SECRET: process.env.AUTH_ATTEMPTS_SECRET,
});

const telegramSchema = z.object({
  TELEGRAM_BOT_TOKEN: z.string().regex(/^\d+:[\w-]{30,}$/, "Invalid Telegram bot token"),
  TELEGRAM_WEBHOOK_SECRET: z.string().regex(/^[A-Za-z0-9_-]{32,256}$/),
  TELEGRAM_API_ROOT: z.url().optional(),
});

/** Parsed lazily so the web app can build and run without the bot configured. */
export function telegramEnv() {
  return telegramSchema.parse({
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
    TELEGRAM_WEBHOOK_SECRET: process.env.TELEGRAM_WEBHOOK_SECRET,
    TELEGRAM_API_ROOT: process.env.TELEGRAM_API_ROOT || undefined,
  });
}
