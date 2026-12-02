import { rmSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
import { E2E_ADMIN_PASSWORD, E2E_SESSION_SECRET } from "./tests/e2e/helpers.ts";

// A throwaway database, separate from the one `pnpm dev` uses.
const dataDir = ".data/e2e";
// The config is re-read by workers; only the first load may wipe the database.
if (!process.env.E2E_RESET) {
  process.env.E2E_RESET = "1";
  rmSync(dataDir, { recursive: true, force: true });
}

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  workers: 1,
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure" },
  // Uses the installed Edge, so no browser download. Set PW_CHANNEL=chrome to use Chrome instead.
  projects: [{ name: "mobile", use: { ...devices["Pixel 7"], channel: process.env.PW_CHANNEL ?? "msedge" } }],
  webServer: {
    command: "pnpm build && pnpm start --port 3100",
    url: "http://localhost:3100",
    reuseExistingServer: false,
    timeout: 240_000,
    // Blank values override .env.local, so a test run can never use a real database or send email.
    env: {
      PGLITE_DIR: dataDir,
      ENABLE_TEST_LINKS: "true",
      DATABASE_URL: "",
      RESEND_API_KEY: "",
      EMAIL_FROM: "",
      APP_URL: "http://localhost:3100",
      ADMIN_PASSWORD: E2E_ADMIN_PASSWORD,
      ADMIN_SESSION_SECRET: E2E_SESSION_SECRET,
      EMAIL_LIMIT_PER_DAY: "20",
    },
  },
});
