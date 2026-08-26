import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:4173";
const runAgainstDeployment = Boolean(process.env.E2E_BASE_URL);

export default defineConfig({
  testDir: "../e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // No deployed target given: boot the app locally so the suite runs against this
  // code. Skipped when E2E_BASE_URL is set -- there is already a live app.
  webServer: runAgainstDeployment
    ? undefined
    : [
      {
        // The generated backend defaults to a local SQLite database (see
        // backend/app/database.py), so the API runs end to end with no database
        // server to stand up.
        command:
          "cd ../backend && pip install -q -r requirements.txt && uvicorn app.main:app --host 127.0.0.1 --port 8000",
        url: "http://127.0.0.1:8000/health",
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      },
      {
        command: "npm run build && npm run preview -- --port 4173 --host 127.0.0.1",
        url: "http://127.0.0.1:4173",
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      },
    ],
});
