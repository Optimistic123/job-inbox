import { RESUME } from "./resume";

type CoverJob = {
  title: string;
  company: string;
  location: string;
  skills: string[];
  remote: boolean;
  relocationAbroad: boolean;
};

function matchingSkills(job: CoverJob): string[] {
  const wanted = new Set<string>(RESUME.stack);
  const hits = job.skills.filter((skill) => wanted.has(skill.toLowerCase()));
  const unique = [...new Set(hits.map((skill) => skill))];
  return unique.slice(0, 6);
}

export function draftCover(job: CoverJob): string {
  const company = job.company.trim() || "the team";
  const skills = matchingSkills(job);
  const skillLine = skills.length
    ? `Recent work covers ${skills.join(", ")}, which maps to this role.`
    : `I build fullstack products with ${RESUME.headline.split("|")[1]?.trim() || "Golang and React"}.`;
  const locationBit = job.remote
    ? "I am targeting remote roles."
    : job.relocationAbroad
      ? "I am open to relocating abroad for the right team."
      : job.location
        ? `I noticed the ${job.location} listing.`
        : "I am open to remote work and relocation abroad.";

  return [
    `Hi ${company} hiring team,`,
    "",
    `I am ${RESUME.name}, ${RESUME.headline}. I am writing about the ${job.title} role.`,
    "",
    skillLine,
    locationBit,
    "",
    "I can apply on LinkedIn from my own account. Happy to share more or jump on a call.",
    "",
    "Thanks,",
    RESUME.name,
  ].join("\n");
}
