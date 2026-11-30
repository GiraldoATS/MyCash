/**
 * Spec 004: CE-001 (create, edit, filter, export, delete from the web) and CE-002 (isolation).
 */
import { existsSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const run = Date.now().toString(36);
const USER = { email: `mov.${run}@test.local`, password: "clave2026" };
let db: SupabaseClient;
const ids: string[] = [];
let foreignTxId = "";

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  for (const [email, name] of [[USER.email, "Marta Web"], [`other.${run}@test.local`, "Otro"]] as const) {
    const { data, error } = await db.auth.admin.createUser({ email, password: USER.password, email_confirm: true });
    if (error) throw error;
    ids.push(data.user.id);
    await db.from("profiles").insert({ id: data.user.id, full_name: name, privacy_accepted_at: new Date().toISOString() });
  }
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
  await db.from("transactions").insert({ user_id: ids[0], kind: "income", amount: 2_000_000, occurred_on: today, description: "Salario", category_id: "salary", source: "telegram_text" });
  const { data } = await db
    .from("transactions")
    .insert({ user_id: ids[1], kind: "expense", amount: 5000, occurred_on: today, description: "Ajeno", category_id: "food", source: "telegram_photo", receipt_file_id: "x" })
    .select("id")
    .single();
  foreignTxId = data!.id;
});

test.afterAll(async () => {
  for (const id of ids) await db.auth.admin.deleteUser(id);
});

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(USER.email);
  await page.getByLabel("Contraseña", { exact: true }).fill(USER.password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await page.waitForURL(/\/dashboard/);
}

test("HU-2: the dashboard shows the month summary", async ({ page }) => {
  await login(page);
  await expect(page.getByTestId("stat-income")).toContainText("$2.000.000");
  await expect(page.getByTestId("stat-savings")).toContainText("100%");
  await expect(page.getByRole("link", { name: "Movimientos" }).first()).toBeVisible();
});

test("HU-4 / CE-001: create, edit, filter, export and delete a movement", async ({ page }) => {
  await login(page);
  await page.goto("/movimientos");

  // Create
  await page.getByRole("button", { name: "+ Nuevo movimiento" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Monto").fill("45.300");
  await dialog.getByLabel("Descripción").fill(`Mercado ${run}`);
  await dialog.getByRole("button", { name: "Crear movimiento" }).click();
  await expect(dialog.getByText("Elige una categoría.")).toBeVisible(); // validation (RF-002)
  await dialog.getByRole("combobox").click();
  await page.getByRole("option", { name: /Alimentación/ }).click();
  await dialog.getByRole("button", { name: "Crear movimiento" }).click();
  await expect(page.getByText("Movimiento creado.")).toBeVisible();
  await expect(page.getByTestId("transaction-list")).toContainText(`Mercado ${run}`);
  await expect(page.getByTestId("filter-totals")).toContainText("$45.300");

  // Edit
  await page.getByRole("button", { name: `Acciones para Mercado ${run}` }).click();
  await page.getByRole("menuitem", { name: "Editar" }).click();
  await page.getByRole("dialog").getByLabel("Descripción").fill(`Mercado D1 ${run}`);
  await page.getByRole("dialog").getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Movimiento actualizado.")).toBeVisible();
  await expect(page.getByTestId("transaction-list")).toContainText(`Mercado D1 ${run}`);

  // Filter (URL-driven)
  await page.getByLabel("Buscar").fill("D1");
  await expect(page).toHaveURL(/q=D1/);
  await expect(page.getByTestId("transaction-list")).not.toContainText("Salario");
  await expect(page.getByTestId("filter-totals")).toContainText("$45.300");

  // Export CSV with the current filters
  const csv = await page.request.get(`/movimientos/exportar?q=D1`);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  const body = await csv.text();
  expect(body).toContain(`Mercado D1 ${run}`);
  expect(body).toContain("-45300");
  expect(body).not.toContain("Salario");

  // Delete
  await page.getByRole("button", { name: `Acciones para Mercado D1 ${run}` }).click();
  await page.getByRole("menuitem", { name: "Eliminar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
  await expect(page.getByText("Movimiento eliminado.")).toBeVisible();
  await expect(page.getByText("No hay movimientos con estos filtros.")).toBeVisible();
});

test("CE-002: another user's receipt and data are not reachable", async ({ page }) => {
  await login(page);
  const receipt = await page.request.get(`/api/receipts/${foreignTxId}`);
  expect(receipt.status()).toBe(404);
  const csv = await (await page.request.get("/movimientos/exportar")).text();
  expect(csv).not.toContain("Ajeno");
  await page.goto("/movimientos");
  await expect(page.getByTestId("transaction-list")).not.toContainText("Ajeno");
});

test("export requires a session", async ({ request }) => {
  const response = await request.get("/movimientos/exportar", { maxRedirects: 0 });
  expect([302, 307, 401]).toContain(response.status());
});
