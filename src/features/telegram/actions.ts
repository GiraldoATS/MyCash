"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { publicEnv } from "@/lib/env";
import { fail, ok, type ActionResult } from "@/lib/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { LINK_TOKEN_TTL_MINUTES, generateLinkToken, hashLinkToken } from "./link-token";
import { getTelegramLink, type TelegramLinkStatus } from "./queries";

/** HU-1.1: single-use deep link valid for 10 minutes. */
export async function createTelegramLinkAction(): Promise<ActionResult<{ url: string; expiresAt: string }>> {
  const user = await requireUser();
  const username = publicEnv.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME;
  if (!username) return fail("unexpected");

  const token = generateLinkToken();
  const expiresAt = new Date(Date.now() + LINK_TOKEN_TTL_MINUTES * 60_000).toISOString();
  const admin = createAdminClient();
  // Only one pending token per user.
  await admin.from("telegram_link_tokens").delete().eq("user_id", user.id).is("used_at", null);
  const { error } = await admin
    .from("telegram_link_tokens")
    .insert({ token_hash: hashLinkToken(token), user_id: user.id, expires_at: expiresAt });
  if (error) {
    console.error("link token insert failed", error.message);
    return fail("unexpected");
  }
  return ok({ url: `https://t.me/${username}?start=${token}`, expiresAt });
}

export async function getTelegramLinkStatusAction(): Promise<TelegramLinkStatus> {
  const user = await requireUser();
  return getTelegramLink(user.id);
}

/** HU-2.1 */
export async function unlinkTelegramAction(): Promise<ActionResult> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("telegram_links").delete().eq("user_id", user.id);
  if (error) return fail("unexpected");
  revalidatePath("/", "layout");
  return ok(undefined, "Telegram desvinculado.");
}
