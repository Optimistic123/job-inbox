import type { ParsedJob } from "./types";

export function scoreJob(job: ParsedJob): number {
  const title = job.title.toLowerCase();
  const loc = job.location.toLowerCase();
  const skills = new Set(job.skills.map((skill) => skill.toLowerCase()));
  const hasGo = title.includes("golang") || /\bgo\b/.test(title) || skills.has("golang") || skills.has("go");
  const hasReact = title.includes("react") || skills.has("react");
  const hasTs = title.includes("typescript") || skills.has("typescript");
  const hasNext = title.includes("next") || skills.has("next.js");
  const hasMicro = title.includes("microservice") || skills.has("microservices");

  let score = 10;
  if (title.includes("senior fullstack")) score += 38;
  else if (title.includes("fullstack") || title.includes("full stack")) score += 18;
  else if (title.includes("senior software engineer")) score += 22;
  else if (title.includes("staff")) score += 6;
  else if (title.includes("frontend")) score += 10;
  else if (title.includes("golang") || /\bgo\b/.test(title)) score += 14;

  if (title.includes("frontend")) score += 6;
  if (hasReact) score += 8;
  if (hasGo) score += 8;
  if (hasTs) score += 6;
  if (hasNext) score += 12;
  if (hasMicro) score += 4;

  if (loc.includes("bengaluru") || loc.includes("bangalore")) score += 12;
  else if (loc.includes("india") || loc.includes("hyderabad")) score += 4;
  if (job.remote) score += 14;
  if (job.relocationAbroad) score += 12;
  else if (job.relocation) score += 3;

  return Math.max(1, Math.min(99, score));
}

export function rankJobs(jobs: ParsedJob[]): ParsedJob[] {
  return [...jobs].sort((a, b) => scoreJob(b) - scoreJob(a) || a.title.localeCompare(b.title));
}
