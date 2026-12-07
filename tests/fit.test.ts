import assert from "node:assert/strict";
import test from "node:test";
import { classifyFit } from "../lib/fit";
import { parseLinkedInAlert } from "../lib/parser";
import { SAMPLE_ALERTS } from "../lib/sample";

test("remote India is a location fit", () => {
  const flags = classifyFit("Harbor Cloud · Remote · India", "Senior Software Engineer, Frontend");
  assert.equal(flags.remote, true);
  assert.equal(flags.relocationAbroad, false);
  assert.equal(flags.fit, "remote");
  assert.equal(flags.matchesFit, true);
});

test("relocation to Berlin is a location fit", () => {
  const flags = classifyFit("Bengaluru / Relocation to Berlin", "Golang Microservices Engineer");
  assert.equal(flags.relocation, true);
  assert.equal(flags.relocationAbroad, true);
  assert.equal(flags.fit, "relocation-abroad");
  assert.equal(flags.matchesFit, true);
});

test("Hyderabad onsite is not a location fit", () => {
  const flags = classifyFit("Hyderabad, India", "Staff Frontend Engineer, Next.js");
  assert.equal(flags.remote, false);
  assert.equal(flags.relocationAbroad, false);
  assert.equal(flags.fit, "none");
  assert.equal(flags.matchesFit, false);
});

test("visa sponsorship without an India-only location counts as abroad relocation", () => {
  const flags = classifyFit("Visa sponsorship available", "Senior Fullstack Developer");
  assert.equal(flags.relocation, true);
  assert.equal(flags.relocationAbroad, true);
  assert.equal(flags.matchesFit, true);
});

test("sample alerts expose two location fits", () => {
  const jobs = SAMPLE_ALERTS.flatMap((mail) => parseLinkedInAlert(mail));
  assert.equal(jobs.filter((job) => job.remote).length, 1);
  assert.equal(jobs.filter((job) => job.relocationAbroad).length, 1);
  assert.equal(jobs.filter((job) => job.remote || job.relocationAbroad).length, 2);
});
