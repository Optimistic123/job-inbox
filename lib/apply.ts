import { safeJobUrl } from "./urls";

/** Normalize a LinkedIn job listing into an apply page the user opens while signed in. */
export function linkedinApplyUrl(raw: string): string {
  const url = safeJobUrl(raw);
  if (!url) return "";
  try {
    const parsed = new URL(url);
    const match = parsed.pathname.match(/\/jobs\/(?:view\/)?(\d+)/i);
    if (!match?.[1]) return url;
    return `https://www.linkedin.com/jobs/view/${match[1]}/`;
  } catch {
    return "";
  }
}

export function isLinkedInApplyUrl(raw: string): boolean {
  return linkedinApplyUrl(raw) !== "";
}
