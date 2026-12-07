import assert from "node:assert/strict";
import test from "node:test";
import { scoreJob } from "../lib/rank";
import { parseLinkedInAlert } from "../lib/parser";
import { SAMPLE_ALERTS } from "../lib/sample";

test("ranks fullstack React+Go in Bengaluru above staff frontend", () => {
  const jobs = SAMPLE_ALERTS.flatMap((mail) => parseLinkedInAlert(mail));
  const scored = jobs.map((job) => ({ title: job.title, score: scoreJob(job) }));
  scored.sort((a, b) => b.score - a.score);
  assert.match(scored[0]?.title ?? "", /Senior Fullstack Developer/);
  assert.match(scored.at(-1)?.title ?? "", /Staff Frontend Engineer/);
  assert.ok((scored[0]?.score ?? 0) > (scored[1]?.score ?? 0));
  assert.ok((scored[1]?.score ?? 0) > (scored.at(-1)?.score ?? 0));
});
