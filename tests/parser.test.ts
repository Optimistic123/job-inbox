import assert from "node:assert/strict";
import test from "node:test";
import { parseLinkedInAlert } from "../lib/parser";
import { SAMPLE_ALERTS } from "../lib/sample";

test("parses mock LinkedIn job-alert HTML into four roles", () => {
  const jobs = SAMPLE_ALERTS.flatMap((mail) => parseLinkedInAlert(mail));
  assert.equal(jobs.length, 4);
  assert.equal(jobs[0]?.title, "Senior Fullstack Developer (React + Go)");
  assert.equal(jobs[0]?.company, "Nimbus Labs");
  assert.match(jobs[0]?.location ?? "", /Bengaluru/);
  assert.equal(jobs[1]?.remote, true);
  assert.equal(jobs[2]?.relocation, true);
  assert.equal(jobs[2]?.relocationAbroad, true);
  assert.ok(jobs.every((job) => job.url.startsWith("https://www.linkedin.com/jobs/view/")));
  assert.ok(jobs.every((job) => !/javascript:|data:/i.test(job.url)));
});

test("parses plain-text LinkedIn alert blocks", () => {
  const jobs = parseLinkedInAlert({
    id: "text-1",
    text: `Senior Fullstack Developer (React + Go)
Nimbus Labs · Bengaluru, India (Hybrid)
https://www.linkedin.com/jobs/view/5550000001`,
  });
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0]?.company, "Nimbus Labs");
  assert.ok(jobs[0]?.skills.includes("react"));
  assert.ok(jobs[0]?.skills.includes("golang"));
});
