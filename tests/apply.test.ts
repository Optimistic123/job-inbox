import assert from "node:assert/strict";
import test from "node:test";
import { isLinkedInApplyUrl, linkedinApplyUrl } from "../lib/apply";
import { csrfRejected } from "../lib/csrf";
import { safeJobUrl } from "../lib/urls";

test("normalizes LinkedIn job view URLs for Easy Apply", () => {
  assert.equal(
    linkedinApplyUrl("https://www.linkedin.com/jobs/view/4190000002?trk=flagship"),
    "https://www.linkedin.com/jobs/view/4190000002/",
  );
  assert.equal(
    linkedinApplyUrl("https://www.linkedin.com/comm/jobs/view/4190000002"),
    "https://www.linkedin.com/jobs/view/4190000002/",
  );
  assert.equal(isLinkedInApplyUrl("https://www.linkedin.com/jobs/view/4190000002"), true);
});

test("rejects non-LinkedIn and unsafe apply URLs", () => {
  assert.equal(linkedinApplyUrl("javascript:alert(1)"), "");
  assert.equal(linkedinApplyUrl("https://evil.example/jobs/view/1"), "");
  assert.equal(linkedinApplyUrl("http://www.linkedin.com/jobs/view/1"), "");
  assert.equal(safeJobUrl("javascript:alert(1)"), "");
});

test("CSRF allows same-origin fetches and refuses cross-site", () => {
  const post = (headers: Record<string, string>) =>
    csrfRejected(new Request("http://127.0.0.1:3000/api/applied", { method: "POST", headers }));
  assert.equal(post({ "sec-fetch-site": "same-origin" }), null);
  assert.equal(post({ "sec-fetch-site": "none" }), null);
  assert.equal(post({ origin: "http://127.0.0.1:3000" }), null);
  assert.equal(post({ "sec-fetch-site": "cross-site" })?.status, 403);
  assert.equal(post({})?.status, 403);
  assert.equal(post({ origin: "null" })?.status, 403);
});
