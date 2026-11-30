"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { publicEnv } from "@/lib/env";
import { fail, ok, type ActionResult } from "@/lib/errors";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { LAST_ACTIVE_COOKIE, lastActiveCookieOptions } from "@/lib/session-inactivity";
import { checkRateLimit, getClientIp, hashKey, recordAttempt } from "@/lib/auth/attempts";
import { requireUser } from "@/lib/auth/dal";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient, createVerificationClient } from "@/lib/supabase/server";
import { registerUser } from "./register";
import {
  changePasswordSchema,
  deleteAccountSchema,
  formToObject,
  loginSchema,
  registerSchema,
  requestResetSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from "./schemas";

type State = ActionResult<unknown> | null;

const fieldErrors = (error: z.ZodError) => z.flattenError(error).fieldErrors as Record<string, string[]>;

async function markActive() {
  (await cookies()).set(LAST_ACTIVE_COOKIE, String(Date.now()), lastActiveCookieOptions);
}

// HU-1 ----------------------------------------------------------------------
export async function registerAction(_prev: State, formData: FormData): Promise<State> {
  const parsed = registerSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("validation", fieldErrors(parsed.error));

  const ipKey = hashKey(await getClientIp());
  if (await checkRateLimit("invite", ipKey)) return fail("rate_limited");

  const outcome = await registerUser(createAdminClient(), parsed.data);
  if (!outcome.ok) {
    if (outcome.error === "invalid_code") await recordAttempt("invite", ipKey, false);
    return fail(outcome.error);
  }
  await recordAttempt("invite", ipKey, true);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) redirect("/login?registro=ok");
  await markActive();
  redirect("/dashboard?bienvenida=1");
}

// HU-2 ----------------------------------------------------------------------
export async function loginAction(_prev: State, formData: FormData): Promise<State> {
  const parsed = loginSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("validation", fieldErrors(parsed.error));

  const emailKey = hashKey(parsed.data.email);
  if (await checkRateLimit("login", emailKey)) return fail("rate_limited");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    await recordAttempt("login", emailKey, false);
    return fail(error.code === "over_request_rate_limit" ? "rate_limited" : "invalid_credentials");
  }
  await recordAttempt("login", emailKey, true);
  await markActive();
  redirect(safeRedirectPath(formData.get("next")));
}

export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  (await cookies()).delete(LAST_ACTIVE_COOKIE);
  redirect("/login");
}

// HU-3 ----------------------------------------------------------------------
const GENERIC_RESET_MESSAGE = "Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña.";

export async function requestPasswordResetAction(_prev: State, formData: FormData): Promise<State> {
  const parsed = requestResetSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("validation", fieldErrors(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${publicEnv.NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/restablecer`,
  });
  // Never reveal whether the email exists (HU-3.2). Errors are logged only.
  if (error) console.warn("resetPasswordForEmail", error.code);
  return ok(undefined, GENERIC_RESET_MESSAGE);
}

export async function resetPasswordAction(_prev: State, formData: FormData): Promise<State> {
  const parsed = resetPasswordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("validation", fieldErrors(parsed.error));

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return fail("invalid_link");

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail(error.code === "same_password" ? "same_password" : "unexpected");
  await markActive();
  redirect("/dashboard?clave=actualizada");
}

// HU-5 ----------------------------------------------------------------------
export async function updateProfileAction(_prev: State, formData: FormData): Promise<State> {
  const user = await requireUser();
  const parsed = updateProfileSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("validation", fieldErrors(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName })
    .eq("id", user.id);
  if (error) return fail("unexpected");
  revalidatePath("/", "layout");
  return ok(undefined, "Nombre actualizado.");
}

async function verifyPassword(email: string, password: string): Promise<boolean> {
  const emailKey = hashKey(email);
  if (await checkRateLimit("login", emailKey)) return false;
  const { error } = await createVerificationClient().auth.signInWithPassword({ email, password });
  await recordAttempt("login", emailKey, !error);
  return !error;
}

export async function changePasswordAction(_prev: State, formData: FormData): Promise<State> {
  const user = await requireUser();
  const parsed = changePasswordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("validation", fieldErrors(parsed.error));

  if (!(await verifyPassword(user.email, parsed.data.currentPassword))) {
    return fail("invalid_credentials", { currentPassword: ["Contraseña actual incorrecta."] });
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.newPassword });
  if (error) return fail(error.code === "same_password" ? "same_password" : "unexpected");
  return ok(undefined, "Contraseña actualizada.");
}

export async function deleteAccountAction(_prev: State, formData: FormData): Promise<State> {
  const user = await requireUser();
  const parsed = deleteAccountSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("validation", fieldErrors(parsed.error));

  if (!(await verifyPassword(user.email, parsed.data.password))) {
    return fail("invalid_credentials", { password: ["Contraseña incorrecta."] });
  }

  const admin = createAdminClient();
  if (user.role === "admin") {
    const { count } = await admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin");
    if ((count ?? 0) <= 1) return fail("last_admin");
  }

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("deleteUser failed", error.message);
    return fail(error.message.includes("last_admin") ? "last_admin" : "unexpected");
  }

  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  (await cookies()).delete(LAST_ACTIVE_COOKIE);
  redirect("/?cuenta=eliminada");
}
