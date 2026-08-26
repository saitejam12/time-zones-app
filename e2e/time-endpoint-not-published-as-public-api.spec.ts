import { expect, test } from "@playwright/test";

const API_BASE_URL = process.env.API_BASE_URL ?? "http://127.0.0.1:8000";

// AC-026: Given the product has no documented public API and no embeddable
// widget at this scope, when the endpoint is deployed, then it exists to
// serve the site's own frontend only and is not published or documented as
// a third-party integration point.
//
// What an automated request can prove: the browser-enforced half of "not a
// third-party integration point" -- a page on an origin the app was not
// configured to trust gets no CORS grant back, so it cannot read the
// response even though there is no auth gate (architecture notes: "No
// authentication mechanism exists anywhere in the system"). What it cannot
// prove: that nobody has *documented* this endpoint publicly, or published a
// widget around it -- that is an editorial/deployment fact about what marketing
// pages and docs sites contain, not something this endpoint's behaviour can
// attest to.
test.describe("AC-026: /api/time is not exposed as a third-party integration point", () => {
  test("an untrusted third-party Origin receives no Access-Control-Allow-Origin grant", async ({ request }) => {
    const response = await request.get(`${API_BASE_URL}/api/time`, {
      headers: { Origin: "https://some-unrelated-third-party.example" },
    });

    // The endpoint still answers -- there is no auth gate anywhere in the
    // system -- but a browser acting on behalf of that third-party origin
    // would refuse to hand the response to its page's script.
    expect(response.status()).toBe(200);
    expect(response.headers()["access-control-allow-origin"]).toBeUndefined();
  });

  test("the site's own configured frontend origin does receive an Access-Control-Allow-Origin grant", async ({
    request,
  }) => {
    // The complement of the case above: the endpoint isn't locked down
    // entirely, it exists specifically to serve the site's own frontend --
    // so the origin the backend is actually configured to trust (the local
    // equivalent of the deployed CloudFront origin) gets the grant back.
    const response = await request.get(`${API_BASE_URL}/api/time`, {
      headers: { Origin: "http://localhost:5173" },
    });

    expect(response.status()).toBe(200);
    expect(response.headers()["access-control-allow-origin"]).toBe("http://localhost:5173");
  });

  test.skip(
    "the endpoint is not listed in any published developer documentation or embeddable widget -- an editorial/deployment fact, not something a request against the running service can verify",
    () => {},
  );
});
