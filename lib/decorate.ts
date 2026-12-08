import { linkedinApplyUrl } from "./apply";
import { appliedAtFor, type Application } from "./applications";
import { draftCover } from "./cover";
import { classifyFit } from "./fit";
import type { DashboardJob, ParsedJob } from "./types";

type JobLike = Pick<
  ParsedJob,
  "title" | "company" | "location" | "url" | "remote" | "relocation" | "relocationAbroad" | "skills" | "titleSignals"
> & {
  id: string;
  score: number;
  sample: boolean;
};

export function decorateJob(job: JobLike, applications: Application[] = []): DashboardJob {
  const flags = classifyFit(job.location, job.title, job.company);
  const remote = job.remote || flags.remote;
  const relocation = job.relocation || flags.relocation;
  const relocationAbroad = job.relocationAbroad || flags.relocationAbroad;
  const fit = remote ? "remote" : relocationAbroad ? "relocation-abroad" : "none";
  const applyUrl = linkedinApplyUrl(job.url);
  return {
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    url: applyUrl || job.url,
    applyUrl,
    remote,
    relocation,
    relocationAbroad,
    fit,
    matchesFit: fit !== "none",
    skills: job.skills,
    titleSignals: job.titleSignals,
    score: job.score,
    sample: job.sample,
    appliedAt: appliedAtFor(applications, { id: job.id, url: applyUrl || job.url }),
    coverDraft: draftCover({
      title: job.title,
      company: job.company,
      location: job.location,
      skills: job.skills,
      remote,
      relocationAbroad,
    }),
  };
}
