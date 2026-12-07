const GOOGLE_CLIENT_ID_RE = /(\d+-[a-z0-9]+\.apps\.googleusercontent\.com)/i;

export function clientId(): string {
  const raw = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() ?? "";
  const match = raw.match(GOOGLE_CLIENT_ID_RE);
  return match?.[1] ?? raw.replace(/^["']|["']$/g, "").trim();
}

export function clientSecret(): string {
  return process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim().replace(/^["']|["']$/g, "") ?? "";
}

export function oauthConfigured(): boolean {
  return Boolean(clientId() && clientSecret());
}

export function gmailScope(): string {
  return "https://www.googleapis.com/auth/gmail.readonly";
}

export function isGoogleWebClientId(value: string): boolean {
  return /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(value);
}
