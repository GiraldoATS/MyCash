/**
 * T031: linking Telegram from the web (spec 002 HU-1, HU-2.1, HU-7).
 */
import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const run = Date.now().toString(36);
const USER = { email: `tg.${run}@test.local`, password: "clave2026", name: "Carla Telegram" };
const TG_ID = 910_000_000 + Math.floor(Math.random() * 1_000_000);
let db: SupabaseClient;
let userId = "";

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db.auth.admin.createUser({ email: USER.email, password: USER.password, email_confirm: true });
  if (error) throw error;
  userId = data.user.id;
  await db.from("profiles").insert({ id: userId, full_name: USER.name, privacy_accepted_at: new Date().toISOString() });
});

test.afterAll(async () => {
  if (userId) await db.auth.admin.deleteUser(userId);
});

test("RF-008: the webhook rejects requests without the secret", async ({ request }) => {
  const response = await request.post("/api/telegram/webhook", { data: { update_id: 1 } });
  expect(response.status()).toBe(401);
});

test("HU-1 / HU-7: link and unlink Telegram from the web", async ({ page, request }) => {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(USER.email);
  await page.getByLabel("Contraseña", { exact: true }).fill(USER.password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await page.waitForURL(/\/dashboard/);
  // The dashboard hides the card once linked; "Mi cuenta" always shows it.
  await page.goto("/cuenta");

  await page.getByRole("button", { name: "Vincular Telegram" }).click();
  const deepLink = page.getByTestId("telegram-deep-link");
  await expect(deepLink).toBeVisible();
  const href = (await deepLink.getAttribute("href"))!;
  expect(href).toMatch(/^https:\/\/t\.me\/\w+\?start=[A-Za-z0-9_-]{32}$/);
  const token = new URL(href).searchParams.get("start")!;
  // Fallback for chats that already exist (Telegram does not resend the payload).
  await expect(page.getByTestId("telegram-start-command")).toHaveText(`/start ${token}`);

  // Simulate the user pressing "Iniciar" in Telegram.
  const response = await request.post("/api/telegram/webhook", {
    headers: { "x-telegram-bot-api-secret-token": process.env.TELEGRAM_WEBHOOK_SECRET! },
    data: {
      update_id: TG_ID,
      message: {
        message_id: 1,
        date: Math.floor(Date.now() / 1000),
        from: { id: TG_ID, is_bot: false, first_name: "Carla", username: "carla_tg" },
        chat: { id: TG_ID, type: "private", first_name: "Carla" },
        text: `/start ${token}`,
        entities: [{ type: "bot_command", offset: 0, length: 6 }],
      },
    },
  });
  expect(response.ok()).toBe(true);

  // HU-1.2: the page updates by itself.
  await expect(page.getByTestId("telegram-status")).toContainText("Vinculado como @carla_tg", { timeout: 15_000 });

  // HU-2.1: unlink from the web.
  await page.getByRole("button", { name: "Desvincular" }).click();
  await expect(page.getByRole("button", { name: "Vincular Telegram" })).toBeVisible();
  const { count } = await db.from("telegram_links").select("user_id", { count: "exact", head: true }).eq("user_id", userId);
  expect(count).toBe(0);
});
