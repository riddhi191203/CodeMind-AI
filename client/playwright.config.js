import { defineConfig } from "@playwright/test";

// Start the API and `npm run dev` first. See README, "Tests".
export default defineConfig({
  testDir: "./e2e",
  metadata: { startedAt: Date.now() },
  timeout: 180000,
  expect: { timeout: 20000 },
  workers: 1,
  reporter: "list",
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:5173",
    viewport: { width: 1440, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
    screenshot: "only-on-failure",
  },
});
