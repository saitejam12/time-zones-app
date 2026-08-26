import { expect, test } from "@playwright/test";

const API_BASE_URL = process.env.API_BASE_URL ?? "http://127.0.0.1:8000";

// AC-025: Given the endpoint is called, when the response is produced, then
// it is returned within a normal page-load budget under the expected load
// of hundreds to a few thousand visits per day.
//
// A real load test (hundreds to thousands of visits/day sustained, with
// concurrency) needs a load-generation harness against a deployed
// environment; this suite has neither. What it can prove from here is the
// single-request latency budget a visitor actually experiences, and that a
// short burst of sequential calls -- the shape a real page load makes when
// the frontend and any retry both fire -- does not degrade.
test.describe("AC-025: /api/time responds within a normal page-load budget", () => {
  test("a single call completes within a normal page-load budget", async ({ request }) => {
    const started = Date.now();
    const response = await request.get(`${API_BASE_URL}/api/time`);
    const elapsedMs = Date.now() - started;

    expect(response.status()).toBe(200);
    expect(elapsedMs).toBeLessThan(2000);
  });

  test("a short burst of sequential calls each stays within budget", async ({ request }) => {
    const budgetMs = 2000;
    for (let i = 0; i < 5; i += 1) {
      const started = Date.now();
      const response = await request.get(`${API_BASE_URL}/api/time`);
      const elapsedMs = Date.now() - started;

      expect(response.status()).toBe(200);
      expect(elapsedMs).toBeLessThan(budgetMs);
    }
  });

  test.skip(
    "sustained load of hundreds to a few thousand visits per day against a deployed environment -- needs a load-generation harness and a live deployment this suite does not have",
    () => {},
  );
});
