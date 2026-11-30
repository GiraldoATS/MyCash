/**
 * T041: end-to-end verification of the acceptance criteria of spec 001 (HU-1 … HU-5).
 */
import { existsSync } from "node:fs";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const run = Date.now().toString(36);
const ADMIN = { email: `admin.${run}@test.local`, password: "admin2026x", name: "Admin Prueba" };
const USER = { email: `ana.${run}@test.local`, password: "clave2026", name: "Ana Gómez" };
const MAILPIT = "http://127.0.0.1:54324";

let admin: SupabaseClient;
const userIds: string[] = [];

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.auth.admin.createUser({
    email: ADMIN.email,
    password: ADMIN.password,
    email_confirm: true,
  });
  if (error) throw error;
  userIds.push(data.user.id);
  await admin.from("profiles").insert({
    id: data.user.id,
    full_name: ADMIN.name,
    role: "admin",
    privacy_accepted_at: new Date().toISOString(),
  });
});

test.afterAll(async () => {
  // Demote first so the "last admin" guard does not block cleanup.
  await admin.from("profiles").update({ role: "user" }).in("id", userIds);
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
  await admin.from("invitations").delete().like("note", `e2e-${run}%`);
});

async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
}

async function newPage(browser: Browser) {
  const context = await browser.newContext();
  return context.newPage();
}

let code = "";

test("RF-009: private pages require a session", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
});

test("HU-2.2: wrong credentials show a generic message", async ({ page }) => {
  await login(page, ADMIN.email, "incorrecta1");
  await expect(page.getByText("Email o contraseña incorrectos.")).toBeVisible();
});

test("HU-4: the admin generates and lists invitation codes", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await expect(page.getByRole("heading", { name: /Hola, Admin/ })).toBeVisible();

  await page.goto("/admin/invitaciones");
  await page.getByLabel("Nota (opcional)").fill(`e2e-${run}`);
  await page.getByRole("button", { name: "Generar código" }).click();
  const shown = page.getByTestId("new-invitation-code");
  await expect(shown).toHaveText(/^MYC-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  code = (await shown.textContent())!.trim();

  const row = page.getByRole("row", { name: new RegExp(code) });
  await expect(row.getByText("Disponible")).toBeVisible();
});

test("HU-4.3: the admin revokes a code", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL(/\/dashboard/);
  await page.goto("/admin/invitaciones");
  await page.getByLabel("Nota (opcional)").fill(`e2e-${run}-revocar`);
  await page.getByRole("button", { name: "Generar código" }).click();
  const revokeCode = (await page.getByTestId("new-invitation-code").textContent())!.trim();
  const row = page.getByRole("row", { name: new RegExp(revokeCode) });
  await row.getByRole("button", { name: "Revocar" }).click();
  await expect(row.getByText("Revocado")).toBeVisible();
});

test("HU-1: register with the invitation code", async ({ page }) => {
  await page.goto(`/registro?codigo=${code}`);
  await expect(page.getByLabel("Código de invitación")).toHaveValue(code);
  await page.getByLabel("Nombre").fill(USER.name);
  await page.getByLabel("Correo").fill(USER.email);
  await page.getByLabel("Contraseña", { exact: true }).fill("corta");
  await expect(page.getByText("Al menos un número")).toBeVisible(); // HU-1.5 live checklist

  await page.getByLabel("Contraseña", { exact: true }).fill(USER.password);
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByText("Debes aceptar la política de privacidad.")).toBeVisible();

  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page).toHaveURL(/\/dashboard\?bienvenida=1/);
  await expect(page.getByRole("heading", { name: /Hola, Ana/ })).toBeVisible();

  const { data } = await admin.from("profiles").select("id").eq("full_name", USER.name).single();
  if (data) userIds.push(data.id);
});

test("HU-1.2: a used code cannot be reused", async ({ browser }) => {
  const page = await newPage(browser);
  await page.goto(`/registro?codigo=${code}`);
  await page.getByLabel("Nombre").fill("Intruso");
  await page.getByLabel("Correo").fill(`intruso.${run}@test.local`);
  await page.getByLabel("Contraseña", { exact: true }).fill("clave2026");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByText("Código de invitación inválido o vencido.")).toBeVisible();
});

test("HU-4.5: a regular user cannot open the admin page", async ({ page }) => {
  await login(page, USER.email, USER.password);
  await page.waitForURL(/\/dashboard/);
  const response = await page.goto("/admin/invitaciones");
  expect(response?.status()).toBe(404);
});

test("HU-5.1 / 5.2: edit name and change password", async ({ page }) => {
  await login(page, USER.email, USER.password);
  await page.waitForURL(/\/dashboard/);
  await page.goto("/cuenta");

  await page.getByLabel("Nombre").fill("Ana María Gómez");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByText("Nombre actualizado.")).toBeVisible();

  await page.getByLabel("Contraseña actual").fill("equivocada1");
  await page.getByLabel("Nueva contraseña", { exact: true }).fill("nueva2026");
  await page.getByLabel("Confirmar nueva contraseña").fill("nueva2026");
  await page.getByRole("button", { name: "Cambiar contraseña" }).click();
  await expect(page.getByText("Contraseña actual incorrecta.")).toBeVisible();

  await page.getByLabel("Contraseña actual").fill(USER.password);
  await page.getByRole("button", { name: "Cambiar contraseña" }).click();
  await expect(page.getByText("Contraseña actualizada.")).toBeVisible();
  USER.password = "nueva2026";
});

test("HU-2.4: logout ends the session", async ({ page }) => {
  await login(page, USER.email, USER.password);
  await page.waitForURL(/\/dashboard/);
  await page.getByRole("button", { name: "Menú de usuario" }).click();
  await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test("HU-3: recover the password by email", async ({ page }) => {
  await fetch(`${MAILPIT}/api/v1/messages`, { method: "DELETE" });

  await page.goto("/recuperar");
  await page.getByLabel("Correo").fill(`nadie.${run}@test.local`);
  await page.getByRole("button", { name: "Enviar enlace" }).click();
  const generic = "Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña.";
  await expect(page.getByText(generic)).toBeVisible(); // HU-3.2

  await page.goto("/recuperar");
  await page.getByLabel("Correo").fill(USER.email);
  await page.getByRole("button", { name: "Enviar enlace" }).click();
  await expect(page.getByText(generic)).toBeVisible();

  let link: string | undefined;
  await expect
    .poll(async () => {
      const list = await (await fetch(`${MAILPIT}/api/v1/search?query=to:${encodeURIComponent(USER.email)}`)).json();
      const id = list.messages?.[0]?.ID;
      if (!id) return undefined;
      const message = await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json();
      link = (message.HTML as string).match(/href="([^"]+auth\/confirm[^"]+)"/)?.[1]?.replaceAll("&amp;", "&");
      return link;
    }, { timeout: 15_000 })
    .toBeTruthy();

  await page.goto(link!);
  await expect(page).toHaveURL(/\/restablecer/);
  await page.getByLabel("Nueva contraseña", { exact: true }).fill("recuperada2026");
  await page.getByLabel("Confirmar contraseña").fill("recuperada2026");
  await page.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(page).toHaveURL(/\/dashboard\?clave=actualizada/);
  USER.password = "recuperada2026";

  // HU-3.4: the link is single use
  const reused = await newPage(page.context().browser()!);
  await reused.goto(link!);
  await expect(reused).toHaveURL(/\/recuperar\?error=enlace/);
});

test("RF-012: sessions inactive for more than 30 days are closed", async ({ page }) => {
  await login(page, USER.email, USER.password);
  await page.waitForURL(/\/dashboard/);
  const old = Date.now() - 31 * 24 * 60 * 60 * 1000;
  await page.context().addCookies([{ name: "mc_last_active", value: String(old), url: "http://127.0.0.1:3000" }]);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?motivo=inactividad/);
  await expect(page.getByText(/30 días sin uso/)).toBeVisible();
});

test("HU-2.3: repeated failed logins are throttled", async ({ page }) => {
  const victim = `bloqueo.${run}@test.local`;
  for (let i = 0; i < 5; i++) {
    await login(page, victim, `mala${i}aaaa`);
    await expect(page.getByText("Email o contraseña incorrectos.")).toBeVisible();
  }
  await login(page, victim, "otra1aaaa");
  await expect(page.getByText(/Demasiados intentos/)).toBeVisible();
});

test("HU-5.3: delete the account and all data", async ({ page }) => {
  await login(page, USER.email, USER.password);
  await page.waitForURL(/\/dashboard/);
  await page.goto("/cuenta");
  await page.getByRole("button", { name: "Eliminar mi cuenta" }).click();
  await page.getByLabel("Escribe tu contraseña para confirmar").fill(USER.password);
  await page.getByRole("button", { name: "Eliminar definitivamente" }).click();
  await expect(page).toHaveURL(/\/\?cuenta=eliminada/);
  await expect(page.getByText("Tu cuenta y todos tus datos fueron eliminados.")).toBeVisible();

  await login(page, USER.email, USER.password);
  await expect(page.getByText("Email o contraseña incorrectos.")).toBeVisible();
});
