const JOB_HOSTS = new Set(["www.linkedin.com", "linkedin.com"]);

/** Published private-app origin. Google redirect_uri must match this exactly. */
export const PUBLIC_APP_ORIGIN = "https://job-inbox.apps.grok.bot";
export const PUBLIC_OAUTH_CALLBACK = `${PUBLIC_APP_ORIGIN}/api/auth/google/callback`;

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

function headerParts(request: Request, name: string): string[] {
  return (request.headers.get(name) ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function firstHeader(request: Request, name: string): string {
  return headerParts(request, name)[0] ?? "";
}

function stripDefaultPort(host: string): string {
  if (/^(localhost|127\.0\.0\.1):\d+$/i.test(host)) return host;
  return host.replace(/:(80|443)$/i, "").replace(/\.$/, "");
}

function isLoopback(host: string): boolean {
  const hostname = host.split(":")[0]!.toLowerCase();
  return hostname === "127.0.0.1" || hostname === "localhost";
}

function isVercelDeployment(host: string): boolean {
  return stripDefaultPort(host).toLowerCase().endsWith(".vercel.app");
}

function isGrokAppHost(host: string): boolean {
  return stripDefaultPort(host).toLowerCase().endsWith(".apps.grok.bot");
}

function isGoogleHost(host: string): boolean {
  const hostname = stripDefaultPort(host).split(":")[0]!.toLowerCase();
  return hostname === "google.com" || hostname.endsWith(".google.com");
}

function productionHost(): string {
  const raw = (process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "").trim();
  if (!raw) return "";
  try {
    const url = raw.includes("://") ? new URL(raw) : new URL(`https://${raw}`);
    return stripDefaultPort(url.host);
  } catch {
    return stripDefaultPort(raw.replace(/^https?:\/\//i, "").replace(/\/.*$/, ""));
  }
}

function hostCandidate(value: string | undefined): string {
  if (!value) return "";
  const host = stripDefaultPort(value.split(",")[0]!.trim());
  if (!host || isGoogleHost(host)) return "";
  return host;
}

function pickPublicHost(request: Request, url: URL): string {
  const forwarded = headerParts(request, "x-forwarded-host").map(hostCandidate).filter(Boolean);
  const hostHeader = hostCandidate(firstHeader(request, "host") || url.host);
  const prod = productionHost();
  // Never use Origin/Referer: Google's callback request carries
  // accounts.google.com, and a 302 there is rewritten to myaccount.google.com.
  const candidates = [...forwarded, hostHeader, prod].filter(Boolean);

  const grok = candidates.find(isGrokAppHost);
  if (grok) return grok;

  const local = candidates.find(isLoopback);
  if (local) return local;

  const nonVercel = candidates.find((host) => !isVercelDeployment(host) && !isGoogleHost(host));
  if (nonVercel) return nonVercel;

  return "job-inbox.apps.grok.bot";
}

export function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  const host = pickPublicHost(request, url);
  if (isLoopback(host) || isLoopback(url.host)) {
    const local = isLoopback(host) ? host : stripDefaultPort(url.host);
    return `http://${local}`;
  }
  if (isGrokAppHost(host)) return `https://${stripDefaultPort(host)}`;
  return PUBLIC_APP_ORIGIN;
}

export function oauthCallbackUri(request: Request): string {
  const origin = requestOrigin(request);
  if (origin.startsWith("http://127.0.0.1") || origin.startsWith("http://localhost")) {
    return `${origin}/api/auth/google/callback`;
  }
  return PUBLIC_OAUTH_CALLBACK;
}

export function requestFromHeaders(headerList: Headers): Request {
  const proto = (headerList.get("x-forwarded-proto") || "http").split(",")[0]!.trim() || "http";
  const host = (headerList.get("x-forwarded-host") || headerList.get("host") || "127.0.0.1:3000")
    .split(",")[0]!
    .trim();
  const protocol = proto === "https" ? "https" : "http";
  return new Request(`${protocol}://${host}/`, { headers: headerList });
}

export function jsonHeaders(): HeadersInit {
  return { "cache-control": "private, no-store", "content-type": "application/json" };
}

const HANDOFF_PATH = /^\/(?:\?gmail=[a-z_]+)?$/;

export function appHandoffPath(reason: string): string {
  const gmail = reason.replace(/[^a-z_]/g, "") || "oauth_error";
  return `/?gmail=${gmail}`;
}

export function isAppHandoffPath(path: string): boolean {
  return HANDOFF_PATH.test(path);
}
