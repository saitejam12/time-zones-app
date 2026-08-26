import { test, expect } from "@playwright/test";

/**
 * US-015 -- Compute offsets and DST from tzdata rather than hard-coded rules.
 *
 * The Authoritative Time Service (GET /api/timezones) is the only surface
 * this ticket touches. Every criterion here is proven as a backend
 * contract: real HTTP calls against the running API, asserting status codes
 * and response shapes the way a client -- not a person -- depends on them.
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

  test("an instant that isn't ISO 8601 at all is rejected", async ({ request }) => {
    const response = await request.get("/api/timezones", {
      params: { at: "not-a-date" },
    });
    expect(response.status()).toBe(422);
  });

  test("`at` accepts any UTC offset, not only 'Z', and resolves the same instant", async ({ request }) => {
    // The same physical instant expressed as 'Z' and as an explicit -05:00
    // offset must produce the same row for New York, one second before its
    // spring-forward transition.
    const viaZ = await request.get("/api/timezones", { params: { at: "2024-03-10T06:59:00Z" } });
    const viaOffset = await request.get("/api/timezones", {
      params: { at: "2024-03-10T01:59:00-05:00" },
    });
    expect(viaZ.status()).toBe(200);
    expect(viaOffset.status()).toBe(200);

    const newYorkOffset = (body: {
      offsets: Array<{ utc_offset_seconds: number; cities: Array<{ name: string }> }>;
    }) => body.offsets.find((g) => g.cities.some((c) => c.name === "New York"))?.utc_offset_seconds;

    const zBody = await viaZ.json();
    const offsetBody = await viaOffset.json();
    expect(newYorkOffset(zBody)).toBe(-5 * 3600);
    expect(newYorkOffset(offsetBody)).toBe(-5 * 3600);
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

// A person never sees /api/timezones directly. The World Clock Wall screen
// (frontend/src/screens/Home.tsx) exists, but it renders a static,
// hard-coded array of offsets and cities in the component itself and never
// calls this endpoint -- so there is no wiring yet for a browser-driven
// spec to exercise, and one would currently pass or fail independently of
// whether AC-055/056/057 hold on the backend. This is a real integration
// gap between the two halves of this sprint, not a missing screen; flagged
// here and in the review notes rather than covered with a spec that would
// give false confidence. Replace this once Home.tsx fetches from
// GET /api/timezones.
test.skip(
  "a person sees the tzdata-derived offset table rendered on screen (frontend does not yet call the backend)",
  async () => {},
);
