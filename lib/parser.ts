import { SKILL_ALIASES, RESUME } from "./resume";
import type { MailInput, ParsedJob } from "./types";
import { safeJobUrl } from "./urls";

const TITLE_SKIP = /^(view job|see more|apply|easy apply|new|promoted|your job alert|jobs? picks?|linkedin)$/i;

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

export function stripHtml(html: string): string {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|tr|li|h\d)>/gi, "\n")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

function extractAnchorJobs(html: string): { url: string; title: string; after: string }[] {
  const found: { url: string; title: string; after: string }[] = [];
  const re = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    const url = safeJobUrl(match[1] ?? "");
    if (!url) continue;
    const title = stripHtml(match[2] ?? "").replace(/\s+/g, " ").trim();
    if (!title || TITLE_SKIP.test(title) || title.length < 6) continue;
    const after = stripHtml(html.slice(match.index + match[0].length, match.index + match[0].length + 400));
    found.push({ url, title, after });
  }
  return found;
}

function extractUrls(value: string): string[] {
  const urls: string[] = [];
  const re = /https:\/\/(?:www\.)?linkedin\.com\/(?:comm\/)?jobs\/view\/[^\s"'<>]+/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(value))) {
    const url = safeJobUrl(match[0]);
    if (url) urls.push(url);
  }
  return [...new Set(urls)];
}

function looksLikeTitle(line: string): boolean {
  if (!line || line.length > 140 || TITLE_SKIP.test(line)) return false;
  if (/https?:\/\//i.test(line)) return false;
  return /engineer|developer|fullstack|full[- ]stack|frontend|front[- ]end|backend|software|golang|react/i.test(
    line,
  );
}

export function extractSkills(text: string): string[] {
  const hay = text.toLowerCase();
  const skills = new Set<string>();
  for (const [alias, canonical] of Object.entries(SKILL_ALIASES)) {
    const pattern = alias.endsWith(".js")
      ? alias.replace(".", "\\.")
      : `\\b${alias.replace(".", "\\.")}\\b`;
    if (new RegExp(pattern, "i").test(hay)) skills.add(canonical);
  }
  if (/\breact\b/i.test(hay)) skills.add("react");
  if (/\bgo(?:lang)?\b/i.test(hay)) skills.add("golang");
  return [...skills];
}

export function extractTitleSignals(title: string): string[] {
  const hay = title.toLowerCase();
  const signals: string[] = RESUME.preferredTitles.filter((preferred) => hay.includes(preferred));
  if (/\breact\b/i.test(hay) && !signals.includes("react")) signals.push("react");
  if (/\bgolang\b/i.test(hay) && !signals.includes("golang")) signals.push("golang");
  return signals;
}

function parseLocationCompany(block: string): { company: string; location: string } {
  const lines = block
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line && !/^https?:\/\//i.test(line) && !TITLE_SKIP.test(line));
  const combined = lines.slice(0, 3).join(" · ");
  const parts = combined
    .split(/\s*·\s*|\s+\|\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  let company = "";
  let location = "";
  for (const part of parts) {
    if (!company && !/remote|india|bengaluru|bangalore|hyderabad|berlin|hybrid|relocation/i.test(part)) {
      company = part;
      continue;
    }
    if (!company) {
      company = part;
      continue;
    }
    location = location ? `${location} · ${part}` : part;
  }
  if (!company && parts[0]) company = parts[0];
  if (!location && parts.length > 1) location = parts.slice(1).join(" · ");
  return { company, location };
}

function flagsFrom(location: string, title: string): { remote: boolean; relocation: boolean } {
  const hay = `${location} ${title}`.toLowerCase();
  return {
    remote: /\bremote\b/.test(hay),
    relocation: /\breloc/.test(hay),
  };
}

function toJob(
  title: string,
  company: string,
  location: string,
  url: string,
  sourceMessageId: string,
): ParsedJob | null {
  const cleanTitle = title.replace(/\s+/g, " ").trim();
  if (!cleanTitle || !looksLikeTitle(cleanTitle)) return null;
  const { remote, relocation } = flagsFrom(location, cleanTitle);
  return {
    title: cleanTitle,
    company: company.replace(/\s+/g, " ").trim(),
    location: location.replace(/\s+/g, " ").trim(),
    url,
    remote,
    relocation,
    skills: extractSkills(`${cleanTitle} ${location} ${company}`),
    titleSignals: extractTitleSignals(cleanTitle),
    sourceMessageId,
  };
}

function parseTextBlocks(text: string, urls: string[], sourceMessageId: string): ParsedJob[] {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const jobs: ParsedJob[] = [];
  let urlIndex = 0;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    if (!looksLikeTitle(line)) continue;
    const next = lines[i + 1] ?? "";
    const maybeUrl = safeJobUrl(line) || safeJobUrl(next) || urls[urlIndex] || "";
    if (safeJobUrl(next)) urlIndex += 1;
    let company = "";
    let location = "";
    if (next.includes("·") || /remote|india|bengaluru|bangalore|hyderabad/i.test(next)) {
      const parsed = parseLocationCompany(next);
      company = parsed.company;
      location = parsed.location;
    } else {
      company = next && !looksLikeTitle(next) ? next : "";
      const locLine = lines[i + 2] ?? "";
      location = locLine && !looksLikeTitle(locLine) && !safeJobUrl(locLine) ? locLine : "";
    }
    const job = toJob(line, company, location, maybeUrl, sourceMessageId);
    if (job) {
      jobs.push(job);
      if (maybeUrl && urls[urlIndex] === maybeUrl) urlIndex += 1;
    }
  }
  return jobs;
}

export function parseLinkedInAlert(mail: MailInput): ParsedJob[] {
  const sourceMessageId = mail.id || "sample";
  const html = mail.html ?? "";
  const text = mail.text || stripHtml(html);
  const jobs: ParsedJob[] = [];
  const seen = new Set<string>();

  const push = (job: ParsedJob | null) => {
    if (!job) return;
    const key = `${job.url}|${job.title.toLowerCase()}|${job.company.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    jobs.push(job);
  };

  for (const anchor of extractAnchorJobs(html)) {
    const parsed = parseLocationCompany(anchor.after);
    push(toJob(anchor.title, parsed.company, parsed.location, anchor.url, sourceMessageId));
  }

  if (jobs.length === 0) {
    const urls = extractUrls(`${html}\n${text}`);
    for (const job of parseTextBlocks(text, urls, sourceMessageId)) push(job);
  }

  return jobs;
}
