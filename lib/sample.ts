import { parseLinkedInAlert } from "./parser";
import { scoreJob } from "./rank";
import type { DashboardJob, MailInput } from "./types";

export const SAMPLE_ALERTS: MailInput[] = [
  {
    id: "sample-nimbus",
    subject: "Your job alert for Senior Fullstack Developer",
    html: `<html><body>
      <a href="https://www.linkedin.com/jobs/view/4190000001">Senior Fullstack Developer (React + Go)</a>
      <div>Nimbus Labs</div>
      <div>Bengaluru, India (Hybrid)</div>
    </body></html>`,
  },
  {
    id: "sample-harbor",
    subject: "Your job alert for Senior Software Engineer",
    html: `<html><body>
      <a href="https://www.linkedin.com/jobs/view/4190000002">Senior Software Engineer, Frontend (TypeScript)</a>
      <div>Harbor Cloud · Remote · India</div>
    </body></html>`,
  },
  {
    id: "sample-northwind",
    subject: "Your job alert for Golang",
    html: `<html><body>
      <a href="https://www.linkedin.com/jobs/view/4190000003">Golang Microservices Engineer</a>
      <div>Northwind Payments · Bengaluru / Relocation to Berlin</div>
    </body></html>`,
  },
  {
    id: "sample-kite",
    subject: "Your job alert for Frontend Engineer",
    html: `<html><body>
      <a href="https://www.linkedin.com/jobs/view/4190000004">Staff Frontend Engineer, Next.js</a>
      <div>Kite Analytics · Hyderabad, India</div>
    </body></html>`,
  },
];

export function sampleJobs(): DashboardJob[] {
  const parsed = SAMPLE_ALERTS.flatMap((mail) => parseLinkedInAlert(mail));
  return parsed
    .map((job) => ({
      id: `sample:${job.sourceMessageId}`,
      title: job.title,
      company: job.company,
      location: job.location,
      url: job.url,
      remote: job.remote,
      relocation: job.relocation,
      skills: job.skills,
      titleSignals: job.titleSignals,
      score: scoreJob(job),
      sample: true,
    }))
    .sort((a, b) => b.score - a.score);
}
