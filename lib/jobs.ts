import { createHash } from "node:crypto";
import { decorateJob } from "./decorate";
import { sql } from "./db";
import { scoreJob } from "./rank";
import type { Application } from "./applications";
import type { DashboardJob, ParsedJob } from "./types";

type JobRow = {
  id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  remote: boolean;
  relocation: boolean;
  skills_json: string;
  title_signals_json: string;
  score: number;
};

function jobId(viewerSub: string, job: ParsedJob): string {
  return createHash("sha256")
    .update(`${viewerSub}|${job.sourceMessageId}|${job.title}|${job.company}|${job.url}`)
    .digest("hex")
    .slice(0, 24);
}

function parseJsonArray(value: string): string[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export async function replaceJobs(viewerSub: string, jobs: ParsedJob[]): Promise<void> {
  await sql("delete from jobs where viewer_sub = $1", [viewerSub]);
  for (const job of jobs) {
    await sql(
      `insert into jobs (
        id, viewer_sub, source_message_id, title, company, location, url, remote, relocation,
        skills_json, title_signals_json, score
      ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        jobId(viewerSub, job),
        viewerSub,
        job.sourceMessageId,
        job.title,
        job.company,
        job.location,
        job.url,
        job.remote,
        job.relocation,
        JSON.stringify(job.skills),
        JSON.stringify(job.titleSignals),
        scoreJob(job),
      ],
    );
  }
}

export async function listStoredJobs(
  viewerSub: string,
  applications: Application[] = [],
): Promise<DashboardJob[]> {
  const rows = await sql<JobRow>(
    "select id, title, company, location, url, remote, relocation, skills_json, title_signals_json, score from jobs where viewer_sub = $1 order by score desc, title asc",
    [viewerSub],
  );
  return rows.map((row) =>
    decorateJob(
      {
        id: row.id,
        title: row.title,
        company: row.company,
        location: row.location,
        url: row.url,
        remote: Boolean(row.remote),
        relocation: Boolean(row.relocation),
        relocationAbroad: false,
        skills: parseJsonArray(row.skills_json),
        titleSignals: parseJsonArray(row.title_signals_json),
        score: row.score,
        sample: false,
      },
      applications,
    ),
  );
}
