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

const receiptsSchema = z.object({
  /** Optional: without it, only the local OCR fallback is used. */
  GROQ_API_KEY: z.string().min(10).optional(),
  GROQ_VISION_MODEL: z.string().min(3).optional(),
  GROQ_DAILY_LIMIT: z.coerce.number().int().positive().default(500),
  RECEIPTS_PER_DAY: z.coerce.number().int().positive().default(15),
  RECEIPTS_PER_MONTH: z.coerce.number().int().positive().default(200),
});

export function receiptsEnv() {
  return receiptsSchema.parse({
    GROQ_API_KEY: process.env.GROQ_API_KEY || undefined,
    GROQ_VISION_MODEL: process.env.GROQ_VISION_MODEL || undefined,
    GROQ_DAILY_LIMIT: process.env.GROQ_DAILY_LIMIT || undefined,
    RECEIPTS_PER_DAY: process.env.RECEIPTS_PER_DAY || undefined,
    RECEIPTS_PER_MONTH: process.env.RECEIPTS_PER_MONTH || undefined,
  });
}

/** Parsed lazily so the web app can build and run without the bot configured. */
export function telegramEnv() {
  return telegramSchema.parse({
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
    TELEGRAM_WEBHOOK_SECRET: process.env.TELEGRAM_WEBHOOK_SECRET,
    TELEGRAM_API_ROOT: process.env.TELEGRAM_API_ROOT || undefined,
  });
}
