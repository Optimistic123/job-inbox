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
  return stripDefaultPort(value.split(",")[0]!.trim());
}

function hostFromReferrer(request: Request): string {
  const raw = firstHeader(request, "origin") || firstHeader(request, "referer");
  if (!raw) return "";
  try {
    return stripDefaultPort(new URL(raw).host);
  } catch {
    return "";
  }
}

function pickPublicHost(request: Request, url: URL): string {
  const forwarded = headerParts(request, "x-forwarded-host").map(hostCandidate).filter(Boolean);
  const hostHeader = hostCandidate(firstHeader(request, "host") || url.host);
  const referrerHost = hostFromReferrer(request);
  const prod = productionHost();
  const candidates = [...forwarded, hostHeader, referrerHost, prod].filter(Boolean);

  const grok = candidates.find(isGrokAppHost);
  if (grok) return grok;

  const local = candidates.find(isLoopback);
  if (local) return local;

  const nonVercel = candidates.find((host) => !isVercelDeployment(host));
  if (nonVercel) return nonVercel;

  // Never use VERCEL_URL: it is the *.vercel.app deployment host and will not
  // match the Google-authorized https://<app>.apps.grok.bot callback.
  if (prod) return prod;
  return forwarded[0] || hostHeader || stripDefaultPort(url.host);
}

export function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  const host = pickPublicHost(request, url);
  if (!host || /\s/.test(host)) return url.origin.replace(/\/$/, "");
  const protocol = isLoopback(host) ? "http" : "https";
  return `${protocol}://${host}`;
}

export function oauthCallbackUri(request: Request): string {
  return `${requestOrigin(request)}/api/auth/google/callback`;
}

export function jsonHeaders(): HeadersInit {
  return { "cache-control": "private, no-store", "content-type": "application/json" };
}
