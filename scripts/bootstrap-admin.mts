/**
 * Creates the initial administrator (RF-011). Run once per environment:
 *
 *   pnpm admin:bootstrap --email tu@correo.com --name "Tu Nombre"
 *
 * The password is read from ADMIN_PASSWORD; if missing, a strong one is
 * generated and printed once. Refuses to run if an admin already exists.
 */
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { checkPassword } from "../src/features/auth/password-policy.ts";

class BootstrapError extends Error {}

async function main(): Promise<void> {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");

  const { values } = parseArgs({
    options: { email: { type: "string" }, name: { type: "string" } },
    allowPositionals: true,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const email = values.email?.trim().toLowerCase();
  const name = values.name?.trim();

  if (!url || !secret) throw new BootstrapError("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY en .env.local");
  if (!email || !name) throw new BootstrapError('Uso: pnpm admin:bootstrap --email tu@correo.com --name "Tu Nombre"');

  const generated = !process.env.ADMIN_PASSWORD;
  const password = process.env.ADMIN_PASSWORD ?? `${randomBytes(12).toString("base64url")}9a`;
  if (!checkPassword(password).valid) throw new BootstrapError("ADMIN_PASSWORD no cumple la política de contraseñas");

  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

  const { count, error: countError } = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin");
  if (countError) throw new BootstrapError(`No se pudo consultar la base de datos: ${countError.message}`);
  if ((count ?? 0) > 0) throw new BootstrapError("Ya existe un administrador. No se hizo ningún cambio.");

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  });
  if (error || !data.user) throw new BootstrapError(`No se pudo crear el usuario: ${error?.message}`);

  const { error: profileError } = await admin.from("profiles").insert({
    id: data.user.id,
    full_name: name,
    role: "admin",
    privacy_accepted_at: new Date().toISOString(),
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id);
    throw new BootstrapError(`No se pudo crear el perfil: ${profileError.message}`);
  }

  console.log(`✔ Administrador creado: ${email}`);
  if (generated) console.log(`  Contraseña generada (guárdala, no se mostrará de nuevo): ${password}`);
}

main().catch((error: unknown) => {
  console.error(`✖ ${error instanceof BootstrapError ? error.message : String(error)}`);
  process.exitCode = 1;
});
