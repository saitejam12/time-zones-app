import { expect, test } from "@playwright/test";

// The backend leg of the webServer config in frontend/playwright.config.ts
// boots the FastAPI app on this port; hit it directly since /api/time is a
// pure API guarantee a person never sees on screen.
const API_BASE_URL = process.env.API_BASE_URL ?? "http://127.0.0.1:8000";

const ISO_MS_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

// AC-023: Given the backend service is running, when the JSON time endpoint
// is called, then the response contains the current UTC instant with at
// least millisecond precision and the full set of offsets with their
// prominent cities for that instant.
test.describe("AC-023: /api/time returns the authoritative UTC instant and the full offset-to-city table", () => {
  test("response is 200 with a millisecond-precision UTC instant and an ordered, ~38-row offset table", async ({
    request,
  }) => {
    const response = await request.get(`${API_BASE_URL}/api/time`);
    expect(response.status()).toBe(200);

    const body = await response.json();

    expect(body.utc_instant).toMatch(ISO_MS_UTC);
    expect(typeof body.tzdata_version).toBe("string");
    expect(body.tzdata_version.length).toBeGreaterThan(0);
    expect(Array.isArray(body.offsets)).toBe(true);

    // Full range UTC-12 to UTC+14, ordered, ~38 rows as the api_spec describes.
    const minutes: number[] = body.offsets.map((row: { offset_minutes: number }) => row.offset_minutes);
    expect(minutes.length).toBeGreaterThanOrEqual(30);
    expect(minutes.length).toBeLessThanOrEqual(45);
    expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
    expect(Math.min(...minutes)).toBeLessThanOrEqual(-720);
    expect(Math.max(...minutes)).toBeGreaterThanOrEqual(780);

    for (const row of body.offsets) {
      expect(row).toHaveProperty("offset_label");
      expect(row).toHaveProperty("offset_minutes");
      expect(Array.isArray(row.cities)).toBe(true);
      for (const city of row.cities) {
        expect(typeof city).toBe("string");
      }
    }
  });

  test("uninhabited UTC-12 row is present with an empty city list rather than omitted", async ({ request }) => {
    const response = await request.get(`${API_BASE_URL}/api/time`);
    const body = await response.json();

    const row = body.offsets.find((r: { offset_minutes: number }) => r.offset_minutes === -720);
    expect(row).toBeDefined();
    expect(row.offset_label).toBe("UTC-12:00");
    expect(row.cities).toEqual([]);
  });

  test("a known prominent city (Mumbai) is filed under its UTC+05:30 row", async ({ request }) => {
    const response = await request.get(`${API_BASE_URL}/api/time`);
    const body = await response.json();

    const row = body.offsets.find((r: { offset_minutes: number }) => r.offset_minutes === 330);
    expect(row).toBeDefined();
    expect(row.offset_label).toBe("UTC+05:30");
    expect(row.cities).toContain("Mumbai");
  });
});
