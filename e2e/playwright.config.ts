import { defineConfig } from "@playwright/test";

/**
 * Minimal Playwright config for the Time zones app's acceptance suite.
 *
 * No e2e runner existed in the repository yet when this ticket's tests were
 * written (no frontend build, no prior playwright.config), so this sets up
 * only what these specs need: an API base URL for backend-contract specs run
 * through Playwright's `request` fixture. `API_BASE_URL` defaults to the
 * FastAPI dev server's default port; override it in CI to point at whatever
 * host the backend is actually reachable on.
 *
 * There is no browser-driven spec here yet because no frontend exists in
 * this repository for US-015 to test through -- see the notes on
 * US-015's e2e spec.
 */
export default defineConfig({
  testDir: ".",
  use: {
    baseURL: process.env.API_BASE_URL ?? "http://localhost:8000",
  },
  reporter: [["list"]],
});
