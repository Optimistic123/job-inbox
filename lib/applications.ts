import { createHash } from "node:crypto";
import { linkedinApplyUrl } from "./apply";
import { sql } from "./db";

export type ApplicationRow = {
  job_id: string;
  job_url: string;
  title: string;
  company: string;
  applied_at: string;
};

export type Application = {
  jobId: string;
  url: string;
  title: string;
  company: string;
  appliedAt: string;
};

const JOB_ID_RE = /^[a-zA-Z0-9:_-]{1,64}$/;

export function validJobId(value: string): boolean {
  return JOB_ID_RE.test(value);
}

function rowId(viewerSub: string, jobId: string): string {
  return createHash("sha256").update(`${viewerSub}|${jobId}`).digest("hex").slice(0, 32);
}

function asIso(value: string | Date): string {
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

export async function listApplications(viewerSub: string): Promise<Application[]> {
  const rows = await sql<ApplicationRow>(
    "select job_id, job_url, title, company, applied_at from applications where viewer_sub = $1 order by applied_at desc",
    [viewerSub],
  );
  return rows.map((row) => ({
    jobId: row.job_id,
    url: row.job_url,
    title: row.title,
    company: row.company,
    appliedAt: asIso(row.applied_at),
  }));
}

export async function markApplied(
  viewerSub: string,
  input: { jobId: string; url?: string; title?: string; company?: string; applied?: boolean },
): Promise<Application[]> {
  if (!validJobId(input.jobId)) throw new Error("invalid_job");
  if (input.applied === false) {
    await sql("delete from applications where viewer_sub = $1 and job_id = $2", [viewerSub, input.jobId]);
    return listApplications(viewerSub);
  }
  const url = linkedinApplyUrl(input.url ?? "");
  const title = (input.title ?? "").slice(0, 200);
  const company = (input.company ?? "").slice(0, 200);
  await sql(
    `insert into applications (id, viewer_sub, job_id, job_url, title, company)
     values ($1,$2,$3,$4,$5,$6)
     on conflict (viewer_sub, job_id)
     do update set job_url = excluded.job_url, title = excluded.title, company = excluded.company, applied_at = now()`,
    [rowId(viewerSub, input.jobId), viewerSub, input.jobId, url, title, company],
  );
  return listApplications(viewerSub);
}

export function appliedAtFor(
  applications: Application[],
  job: { id: string; url: string },
): string | null {
  const byId = applications.find((item) => item.jobId === job.id);
  if (byId) return byId.appliedAt;
  const applyUrl = linkedinApplyUrl(job.url);
  if (!applyUrl) return null;
  return applications.find((item) => item.url === applyUrl)?.appliedAt ?? null;
}
