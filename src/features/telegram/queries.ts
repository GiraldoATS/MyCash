import "server-only";
import { createClient } from "@/lib/supabase/server";

export type TelegramLinkStatus = { linked: false } | { linked: true; username: string | null; linkedAt: string };

/** Uses the user's session: RLS only returns their own link. */
export async function getTelegramLink(userId: string): Promise<TelegramLinkStatus> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("telegram_links")
    .select("username, linked_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) return { linked: false };
  return { linked: true, username: data.username, linkedAt: data.linked_at };
}
