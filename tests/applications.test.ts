import assert from "node:assert/strict";
import test from "node:test";
import { appliedAtFor, listApplications, markApplied } from "../lib/applications";
import { resetSchemaCache, sql } from "../lib/db";
import { sampleJobs } from "../lib/sample";

test("applied log stores and clears a job for one viewer", async () => {
  const viewer = `user:test-applied-${Date.now()}`;
  const job = sampleJobs()[0]!;
  const saved = await markApplied(viewer, {
    jobId: job.id,
    url: job.applyUrl,
    title: job.title,
    company: job.company,
  });
  assert.equal(saved.length, 1);
  assert.equal(saved[0]?.jobId, job.id);
  assert.match(saved[0]?.url ?? "", /linkedin\.com\/jobs\/view\//);
  const listed = await listApplications(viewer);
  assert.equal(listed.length, 1);
  const decorated = sampleJobs(listed);
  const match = decorated.find((item) => item.id === job.id);
  assert.ok(match?.appliedAt);
  assert.equal(appliedAtFor(listed, { id: job.id, url: job.applyUrl }), match?.appliedAt);
  await markApplied(viewer, { jobId: job.id, applied: false });
  assert.equal((await listApplications(viewer)).length, 0);
});

test("recreates applications table if a live database missed 002", async () => {
  await sql("drop table if exists applications");
  await sql("delete from schema_migrations where name = $1", ["002_applications.sql"]);
  resetSchemaCache();
  const listed = await listApplications("user:missing-table");
  assert.equal(listed.length, 0);
  const saved = await markApplied("user:missing-table", {
    jobId: "sample:sample-harbor",
    url: "https://www.linkedin.com/jobs/view/4190000002",
    title: "Senior Software Engineer",
    company: "Harbor Cloud",
  });
  assert.equal(saved.length, 1);
  await markApplied("user:missing-table", { jobId: "sample:sample-harbor", applied: false });
});

test("sample jobs include apply URLs and cover drafts", () => {
  const jobs = sampleJobs();
  assert.ok(jobs.every((job) => job.applyUrl.startsWith("https://www.linkedin.com/jobs/view/")));
  assert.ok(jobs.every((job) => job.coverDraft.includes("Manish Kumar")));
  assert.equal(jobs.filter((job) => job.matchesFit).length, 2);
});
