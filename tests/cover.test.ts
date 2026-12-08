import assert from "node:assert/strict";
import test from "node:test";
import { draftCover } from "../lib/cover";

test("cover draft names the role and stays off phone numbers", () => {
  const cover = draftCover({
    title: "Senior Fullstack Developer (React + Go)",
    company: "Nimbus Labs",
    location: "Bengaluru, India (Hybrid)",
    skills: ["react", "golang"],
    remote: false,
    relocationAbroad: false,
  });
  assert.match(cover, /Manish Kumar/);
  assert.match(cover, /Senior Fullstack Developer/);
  assert.match(cover, /Nimbus Labs/);
  assert.match(cover, /react/i);
  assert.doesNotMatch(cover, /\+?\d[\d\s-]{8,}/);
  assert.doesNotMatch(cover, /auto-apply/i);
});

test("remote covers mention remote targeting", () => {
  const cover = draftCover({
    title: "Senior Software Engineer, Frontend (TypeScript)",
    company: "Harbor Cloud",
    location: "Remote · India",
    skills: ["typescript"],
    remote: true,
    relocationAbroad: false,
  });
  assert.match(cover, /remote/i);
});
