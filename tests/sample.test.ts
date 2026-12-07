import assert from "node:assert/strict";
import test from "node:test";
import { sampleJobs } from "../lib/sample";

test("sample dashboard jobs come from parsed mock alerts", () => {
  const jobs = sampleJobs();
  assert.equal(jobs.length, 4);
  assert.equal(jobs.filter((job) => job.remote).length, 1);
  assert.equal(jobs.filter((job) => job.relocation).length, 1);
  assert.equal(jobs.filter((job) => job.matchesFit).length, 2);
  assert.ok(jobs.every((job) => job.sample));
  assert.ok(jobs.every((job) => job.applyUrl.startsWith("https://www.linkedin.com/jobs/view/")));
  assert.ok(jobs[0]!.score >= jobs[1]!.score);
  assert.equal(
    jobs.some((job) => /apply now|easy apply|auto-apply/i.test(job.title)),
    false,
  );
});
