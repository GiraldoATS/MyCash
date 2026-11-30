import "server-only";
import { publicEnv } from "@/lib/env";
import { receiptsEnv, telegramEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createGroqExtractor } from "@/features/receipts/groq";
import { createOcrExtractor } from "@/features/receipts/ocr";
import { createReceiptRepository } from "@/features/receipts/repository";
import type { ReceiptExtractor } from "@/features/receipts/types";
import { createBot } from "./bot";
import { createRepository } from "./repository";

const MAX_DOWNLOAD_BYTES = 10 * 1024 * 1024;

let instance: Promise<{ bot: ReturnType<typeof createBot>; repo: ReturnType<typeof createRepository> }> | null = null;

/** One bot per server instance; `init()` calls getMe once per cold start. */
export function getBot() {
  instance ??= (async () => {
    const env = telegramEnv();
    const receipts = receiptsEnv();
    const db = createAdminClient();
    const repo = createRepository(db);
    const apiRoot = env.TELEGRAM_API_ROOT ?? "https://api.telegram.org";

    const groq = receipts.GROQ_API_KEY
      ? createGroqExtractor({ apiKey: receipts.GROQ_API_KEY, model: receipts.GROQ_VISION_MODEL })
      : null;
    const ocr = createOcrExtractor();

    const bot = createBot({
      token: env.TELEGRAM_BOT_TOKEN,
      repo,
      siteUrl: publicEnv.NEXT_PUBLIC_SITE_URL,
      apiRoot: env.TELEGRAM_API_ROOT,
      receipts: {
        repo: createReceiptRepository(db),
        limits: {
          perDay: receipts.RECEIPTS_PER_DAY,
          perMonth: receipts.RECEIPTS_PER_MONTH,
          groqPerDay: receipts.GROQ_DAILY_LIMIT,
        },
        extractors: (groqAllowed) => [groqAllowed ? groq : null, ocr].filter((e): e is ReceiptExtractor => e !== null),
        // The image only lives in memory: it is never written to disk or stored (RF-004).
        download: async (fileId) => {
          const file = await bot.api.getFile(fileId);
          if (!file.file_path) throw new Error("file without path");
          const response = await fetch(`${apiRoot}/file/bot${env.TELEGRAM_BOT_TOKEN}/${file.file_path}`, {
            signal: AbortSignal.timeout(15_000),
          });
          if (!response.ok) throw new Error(`download failed: ${response.status}`);
          const bytes = new Uint8Array(await response.arrayBuffer());
          if (bytes.byteLength > MAX_DOWNLOAD_BYTES) throw new Error("file too large");
          return bytes;
        },
      },
    });
    await bot.init();
    return { bot, repo };
  })().catch((error) => {
    instance = null;
    throw error;
  });
  return instance;
}
