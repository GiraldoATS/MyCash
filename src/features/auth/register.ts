import type { SupabaseClient } from "@supabase/supabase-js";
import { dbErrorCode, type AppErrorCode } from "@/lib/errors";

export type RegisterInput = {
  fullName: string;
  email: string;
  password: string;
  code: string; // already normalized
};

export type RegisterOutcome = { ok: true; userId: string } | { ok: false; error: AppErrorCode };

/**
 * Registration with compensation (plan 001 §3):
 * reserve code → create auth user → create profile + consume code.
 * If any step fails the code is released, so it is never consumed by a failed attempt.
 *
 * Framework-agnostic so it can be integration-tested against local Supabase.
 */
export async function registerUser(admin: SupabaseClient, input: RegisterInput): Promise<RegisterOutcome> {
  const { data: invitationId, error: reserveError } = await admin.rpc("reserve_invitation", {
    p_code: input.code,
  });
  if (reserveError || !invitationId) {
    const code = dbErrorCode(reserveError);
    return { ok: false, error: code === "capacity_full" ? "capacity_full" : "invalid_code" };
  }

  const release = () => admin.rpc("release_invitation", { p_invitation_id: invitationId });

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true, // RF-005: no email confirmation
    user_metadata: { full_name: input.fullName },
  });
  if (createError || !created.user) {
    await release();
    const taken = createError?.code === "email_exists" || createError?.code === "user_already_exists";
    if (!taken) console.error("createUser failed", createError?.code, createError?.message);
    return { ok: false, error: taken ? "email_taken" : createError?.code === "weak_password" ? "validation" : "unexpected" };
  }

  const userId = created.user.id;
  const { error: completeError } = await admin.rpc("complete_registration", {
    p_invitation_id: invitationId,
    p_user_id: userId,
    p_full_name: input.fullName,
  });
  if (completeError) {
    console.error("complete_registration failed", completeError.message);
    await admin.auth.admin.deleteUser(userId);
    await release();
    return { ok: false, error: dbErrorCode(completeError) === "invalid_code" ? "invalid_code" : "unexpected" };
  }

  return { ok: true, userId };
}
