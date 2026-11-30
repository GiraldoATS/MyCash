import { defineConfig, devices } from "@playwright/test";

/** E2E tests run against the local Supabase stack (`pnpm db:start`). */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:3000",
    locale: "es-CO",
    timezoneId: "America/Bogota",
    trace: "retain-on-failure",
  },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node tests/e2e/mock-telegram.mjs",
      url: "http://127.0.0.1:3999/botX/getMe",
      reuseExistingServer: true,
    },
    {
      command: "pnpm dev --hostname 127.0.0.1 --port 3000",
      url: "http://127.0.0.1:3000",
      reuseExistingServer: true,
      timeout: 120_000,
      // The bot talks to the mock above instead of the real Telegram API.
      env: { TELEGRAM_API_ROOT: "http://127.0.0.1:3999" },
    },
  ],
});
