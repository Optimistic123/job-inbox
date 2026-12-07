const JOB_HOSTS = new Set(["www.linkedin.com", "linkedin.com"]);

export function safeJobUrl(raw: string): string {
  try {
    const url = new URL(raw.replace(/&amp;/g, "&"));
    if (url.protocol !== "https:") return "";
    if (!JOB_HOSTS.has(url.hostname)) return "";
    if (!url.pathname.includes("/jobs/")) return "";
    url.hash = "";
    url.username = "";
    url.password = "";
    return url.toString();
  } catch {
    return "";
  }
}

export function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  const proto = (request.headers.get("x-forwarded-proto") || url.protocol.replace(":", "")).split(",")[0]!.trim();
  const host = (request.headers.get("x-forwarded-host") || request.headers.get("host") || url.host)
    .split(",")[0]!
    .trim();
  if (!host || /[\s]/.test(host)) return url.origin;
  const protocol = proto === "https" ? "https" : "http";
  return `${protocol}://${host}`;
}

export function jsonHeaders(): HeadersInit {
  return { "cache-control": "private, no-store", "content-type": "application/json" };
}
