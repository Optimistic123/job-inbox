export function oauthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() && process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim(),
  );
}

export function gmailScope(): string {
  return "https://www.googleapis.com/auth/gmail.readonly";
}

export function clientId(): string {
  return process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() ?? "";
}

export function clientSecret(): string {
  return process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim() ?? "";
}
