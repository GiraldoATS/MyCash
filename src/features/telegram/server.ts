import "server-only";
import { publicEnv } from "@/lib/env";
import { telegramEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createBot } from "./bot";
import { createRepository } from "./repository";

let instance: Promise<{ bot: ReturnType<typeof createBot>; repo: ReturnType<typeof createRepository> }> | null = null;

/** One bot per server instance; `init()` calls getMe once per cold start. */
export function getBot() {
  instance ??= (async () => {
    const env = telegramEnv();
    const repo = createRepository(createAdminClient());
    const bot = createBot({
      token: env.TELEGRAM_BOT_TOKEN,
      repo,
      siteUrl: publicEnv.NEXT_PUBLIC_SITE_URL,
      apiRoot: env.TELEGRAM_API_ROOT,
    });
    await bot.init();
    return { bot, repo };
  })().catch((error) => {
    instance = null;
    throw error;
  });
  return instance;
}
