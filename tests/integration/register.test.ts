/**
 * T040: full registration flow against the local Supabase stack (`pnpm db:start`).
 */
import { existsSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { registerUser } from "@/features/auth/register";
import { generateInvitationCode } from "@/features/invitations/code";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

let admin: SupabaseClient;
const createdUsers: string[] = [];
const createdCodes: string[] = [];
let originalMaxUsers = 20;
const run = Date.now().toString(36);

async function newCode() {
  const code = generateInvitationCode();
  const { error } = await admin.from("invitations").insert({ code });
  if (error) throw error;
  createdCodes.push(code);
  return code;
}

async function codeStatus(code: string) {
  const { data } = await admin.from("invitations").select("status").eq("code", code).single();
  return data?.status;
}

beforeAll(async () => {
  admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data } = await admin.from("app_settings").select("max_users").single();
  originalMaxUsers = data?.max_users ?? 20;
});

afterAll(async () => {
  await admin.from("app_settings").update({ max_users: originalMaxUsers }).eq("id", true);
  for (const id of createdUsers) await admin.auth.admin.deleteUser(id);
  if (createdCodes.length) await admin.from("invitations").delete().in("code", createdCodes);
});

describe("registerUser", () => {
  const email = `ana.${run}@test.local`;

  it("creates the account and consumes the code (HU-1.1)", async () => {
    const code = await newCode();
    const result = await registerUser(admin, { fullName: "Ana Prueba", email, password: "clave2026", code });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    createdUsers.push(result.userId);

    const { data: profile } = await admin.from("profiles").select("full_name, role, privacy_accepted_at").eq("id", result.userId).single();
    expect(profile).toMatchObject({ full_name: "Ana Prueba", role: "user" });
    expect(profile?.privacy_accepted_at).toBeTruthy();
    expect(await codeStatus(code)).toBe("used");

    const { data: user } = await admin.auth.admin.getUserById(result.userId);
    expect(user.user?.email_confirmed_at).toBeTruthy(); // RF-005
  });

  it("rejects a used code (HU-1.2)", async () => {
    const code = createdCodes[0];
    const result = await registerUser(admin, { fullName: "Otra", email: `otra.${run}@test.local`, password: "clave2026", code });
    expect(result).toEqual({ ok: false, error: "invalid_code" });
  });

  it("rejects unknown codes", async () => {
    const result = await registerUser(admin, { fullName: "X", email: `x.${run}@test.local`, password: "clave2026", code: "MYC-ZZZZ-ZZZZ" });
    expect(result).toEqual({ ok: false, error: "invalid_code" });
  });

  it("does not consume the code when the email already exists (HU-1.3)", async () => {
    const code = await newCode();
    const result = await registerUser(admin, { fullName: "Ana Otra", email, password: "clave2026", code });
    expect(result).toEqual({ ok: false, error: "email_taken" });
    expect(await codeStatus(code)).toBe("available");
  });

  it("blocks registration when the cap is reached (HU-1.4)", async () => {
    const code = await newCode();
    const { count } = await admin.from("profiles").select("id", { count: "exact", head: true });
    await admin.from("app_settings").update({ max_users: count ?? 1 }).eq("id", true);

    const result = await registerUser(admin, { fullName: "Tarde", email: `tarde.${run}@test.local`, password: "clave2026", code });
    expect(result).toEqual({ ok: false, error: "capacity_full" });
    expect(await codeStatus(code)).toBe("available");
  });

  it("only one of two simultaneous registrations with the same code wins", async () => {
    await admin.from("app_settings").update({ max_users: originalMaxUsers }).eq("id", true);
    const code = await newCode();
    const results = await Promise.all(
      ["uno", "dos"].map((n) =>
        registerUser(admin, { fullName: n, email: `${n}.${run}@test.local`, password: "clave2026", code }),
      ),
    );
    for (const r of results) if (r.ok) createdUsers.push(r.userId);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toEqual({ ok: false, error: "invalid_code" });
  });
});
