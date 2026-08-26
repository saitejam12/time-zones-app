import { test, expect } from "@playwright/test";

/**
 * US-015 -- Compute offsets and DST from tzdata rather than hard-coded rules.
 *
 * The Authoritative Time Service (GET /api/timezones) is the only surface
 * this ticket touches, and there is no frontend in this repository yet to
 * drive through a browser (see the skipped spec below), so every criterion
 * here is proven as a backend contract: real HTTP calls against the running
 * API, asserting status codes and response shapes the way a client -- not a
 * person -- depends on them.
 */

test.describe("AC-055: offsets and DST are evaluated against tzdata for the requested instant, not hard-coded", () => {
  test("the offset table for a historical instant reflects the DST rule that actually applied that year", async ({
    request,
  }) => {
    // Through 2006 the US ended DST on the last Sunday of October; from 2007
    // it moved to the first Sunday of November. A table built from a rule
    // hard-coded to "today" rather than resolved from tzdata for the
    // instant requested would keep New York on DST until the modern
    // (2007+) cutover even in 2006, and so would misplace it in the +04:00
    // (EDT) row instead of -05:00 (EST) on this date.
    const response = await request.get("/api/timezones", {
      params: { at: "2006-10-30T12:00:00Z" },
    });
    expect(response.status()).toBe(200);

    const body = await response.json();
    const estRow = body.offsets.find((g: { utc_offset_seconds: number }) => g.utc_offset_seconds === -5 * 3600);
    const edtRow = body.offsets.find((g: { utc_offset_seconds: number }) => g.utc_offset_seconds === -4 * 3600);

    expect(estRow?.cities.map((c: { name: string }) => c.name)).toContain("New York");
    expect(edtRow?.cities.map((c: { name: string }) => c.name) ?? []).not.toContain("New York");

    const newYork = estRow.cities.find((c: { name: string }) => c.name === "New York");
    expect(newYork.is_dst).toBe(false);
  });

  test("the response reports the tzdata release it was computed from", async ({ request }) => {
    const response = await request.get("/api/timezones");
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(typeof body.tzdata_version).toBe("string");
    expect(body.tzdata_version.length).toBeGreaterThan(0);
  });

  test("an instant without a UTC offset is rejected rather than silently assumed", async ({ request }) => {
    // A client depends on this failing loudly: a naive instant is ambiguous
    // against tzdata, so the contract is to reject it, not guess a zone.
    const response = await request.get("/api/timezones", {
      params: { at: "2024-03-10T06:59:00" },
    });
    expect(response.status()).toBe(422);
  });
});

test.describe("AC-056: locations move between offset rows consistent with a DST transition", () => {
  test("London moves from +00:00 to +01:00 across the March 2024 BST transition", async ({ request }) => {
    // Europe/London springs forward at 01:00 UTC on 2024-03-31. This is a
    // different region and a different transition instant to the one the
    // unit and route tests already exercise for New York, so it proves the
    // behaviour generalises rather than being special-cased for one zone.
    const before = await request.get("/api/timezones", { params: { at: "2024-03-31T00:59:00Z" } });
    const after = await request.get("/api/timezones", { params: { at: "2024-03-31T01:01:00Z" } });
    expect(before.status()).toBe(200);
    expect(after.status()).toBe(200);

    const londonOffset = (body: { offsets: Array<{ utc_offset_seconds: number; cities: Array<{ name: string }> }> }) => {
      const row = body.offsets.find((g) => g.cities.some((c) => c.name === "London"));
      return row?.utc_offset_seconds;
    };

    expect(londonOffset(await before.json())).toBe(0);
    expect(londonOffset(await after.json())).toBe(1 * 3600);
  });
});

test.describe("AC-057: a seasonal, part-year offset row is present exactly when it applies", () => {
  test("the +10:30 row (Lord Howe Island standard time) appears only during the southern-hemisphere winter", async ({
    request,
  }) => {
    const winter = await request.get("/api/timezones", { params: { at: "2024-07-15T00:00:00Z" } });
    const summer = await request.get("/api/timezones", { params: { at: "2024-01-15T00:00:00Z" } });
    expect(winter.status()).toBe(200);
    expect(summer.status()).toBe(200);

    const halfHourRowCities = (body: {
      offsets: Array<{ utc_offset_seconds: number; cities: Array<{ name: string }> }>;
    }) => {
      const row = body.offsets.find((g) => g.utc_offset_seconds === 10 * 3600 + 30 * 60);
      return row?.cities.map((c) => c.name) ?? [];
    };

    const winterBody = await winter.json();
    const summerBody = await summer.json();

    expect(halfHourRowCities(winterBody)).toContain("Lord Howe Island");
    expect(halfHourRowCities(summerBody)).not.toContain("Lord Howe Island");

    // And the row is correctly populated, not just present: the response
    // shape for every city in it matches the documented contract.
    const winterRow = winterBody.offsets.find(
      (g: { utc_offset_seconds: number }) => g.utc_offset_seconds === 10 * 3600 + 30 * 60,
    );
    for (const city of winterRow.cities) {
      expect(Object.keys(city).sort()).toEqual(["abbreviation", "is_dst", "name", "timezone"]);
    }
  });
});

// A person never sees /api/timezones directly -- there is no frontend view
// of the offset table anywhere in this repository yet for US-015 to drive
// through a browser. Once a UI ticket renders this table, replace this with
// a real browser spec that reads the on-screen rows the way a person would;
// until then this is a named gap, not a silent one.
test.skip(
  "a person sees the correct offset table for their locations rendered on screen (no frontend exists yet to drive)",
  async () => {},
);
