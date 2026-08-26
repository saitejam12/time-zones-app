import { expect, test } from "@playwright/test";

const API_BASE_URL = process.env.API_BASE_URL ?? "http://127.0.0.1:8000";

// AC-024: Given the endpoint is called repeatedly, when responses are
// compared, then no server-side session, cookie or stored state is involved
// and each response is computed solely from the current instant and system
// IANA tzdata.
test.describe("AC-024: /api/time is stateless across repeated calls", () => {
  test("no Set-Cookie header is ever returned, with or without a prior cookie jar", async ({ request }) => {
    const first = await request.get(`${API_BASE_URL}/api/time`);
    expect(first.headers()["set-cookie"]).toBeUndefined();

    // Fire a second call through the same APIRequestContext, which would
    // carry any cookie the first response had set -- there must be none to
    // carry, and the header must stay absent on the follow-up call too.
    const second = await request.get(`${API_BASE_URL}/api/time`);
    expect(second.headers()["set-cookie"]).toBeUndefined();
  });

  test("two calls made a moment apart are independent computations, not a replayed cached value", async ({
    request,
  }) => {
    const first = await request.get(`${API_BASE_URL}/api/time`);
    const firstBody = await first.json();

    await new Promise((resolve) => setTimeout(resolve, 50));

    const second = await request.get(`${API_BASE_URL}/api/time`);
    const secondBody = await second.json();

    const firstInstant = new Date(firstBody.utc_instant).getTime();
    const secondInstant = new Date(secondBody.utc_instant).getTime();

    // A cached/replayed response would return the identical instant every
    // time; a stateless one advances with the wall clock.
    expect(secondInstant).toBeGreaterThan(firstInstant);
  });

  test("the offset table is identical in shape across calls, derived only from tzdata -- not from a session", async ({
    request,
  }) => {
    const first = await (await request.get(`${API_BASE_URL}/api/time`)).json();
    const second = await (await request.get(`${API_BASE_URL}/api/time`)).json();

    const firstLabels = first.offsets.map((r: { offset_label: string }) => r.offset_label);
    const secondLabels = second.offsets.map((r: { offset_label: string }) => r.offset_label);
    expect(secondLabels).toEqual(firstLabels);
  });
});
