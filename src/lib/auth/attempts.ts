import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { serverEnv } from "@/lib/env.server";
import { RATE_LIMITS, isRateLimited, type AttemptKind } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

/** Emails and IPs are never stored in clear text (RNF-002). */
export function hashKey(value: string): string {
  return createHmac("sha256", serverEnv.AUTH_ATTEMPTS_SECRET).update(value.toLowerCase()).digest("hex");
}

export async function getClientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

export async function checkRateLimit(kind: AttemptKind, keyHash: string): Promise<boolean> {
  const admin = createAdminClient();
  const since = new Date(Date.now() - RATE_LIMITS[kind].windowMinutes * 60_000).toISOString();
  const { data, error } = await admin
    .from("auth_attempts")
    .select("success, created_at")
    .eq("kind", kind)
    .eq("key_hash", keyHash)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(RATE_LIMITS[kind].maxFailures + 1);
  if (error) {
    console.error("rate limit lookup failed", error.message);
    return false; // fail open: Supabase Auth keeps its own per-IP limits
  }
  return isRateLimited(
    kind,
    (data ?? []).map((row) => ({ success: row.success, createdAt: new Date(row.created_at) })),
  );
}

export async function recordAttempt(kind: AttemptKind, keyHash: string, success: boolean) {
  const admin = createAdminClient();
  await admin.from("auth_attempts").insert({ kind, key_hash: keyHash, success });
  // Housekeeping: keep the table tiny (free tier).
  if (Math.random() < 0.05) {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    await admin.from("auth_attempts").delete().lt("created_at", cutoff);
  }
}
