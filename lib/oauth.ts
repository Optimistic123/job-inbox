import { clientId, clientSecret, gmailScope, oauthConfigured } from "./config";
import { decryptString, encryptString, encryptionConfigured, randomToken, safeEqual, sha256Base64Url } from "./crypto";
import { sql } from "./db";
import { appHandoffPath, isAppHandoffPath, oauthCallbackUri, requestOrigin } from "./urls";

const STATE_COOKIE = "job_inbox_oauth";
const COOKIE_MAX_AGE = 600;

type StoredOauth = {
  state: string;
  verifier: string;
  viewerSub: string;
};

type PackedState = {
  v: string;
  s: string;
  e: number;
};

type TokenSet = {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  expiry?: number;
  token_type?: string;
  scope?: string;
};

function cookieBase(secure: boolean): string {
  if (secure) {
    return `Path=/; HttpOnly; SameSite=None; Secure; Max-Age=${COOKIE_MAX_AGE}`;
  }
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE}`;
}

export function redirectUri(request: Request): string {
  return oauthCallbackUri(request);
}

export function readOauthCookie(request: Request): StoredOauth | null {
  const header = request.headers.get("cookie") || "";
  const match = header.match(new RegExp(`(?:^|;\\s*)${STATE_COOKIE}=([^;]+)`));
  if (!match?.[1]) return null;
  try {
    const parsed = JSON.parse(Buffer.from(match[1], "base64url").toString("utf8")) as StoredOauth;
    if (!parsed.state || !parsed.verifier) return null;
    return { ...parsed, viewerSub: parsed.viewerSub || "" };
  } catch {
    return null;
  }
}

export function oauthCookieHeader(value: StoredOauth | null, request: Request): string {
  const secure = requestOrigin(request).startsWith("https://");
  if (!value) {
    const clear = secure
      ? `${STATE_COOKIE}=; Path=/; HttpOnly; SameSite=None; Secure; Max-Age=0`
      : `${STATE_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
    return clear;
  }
  const encoded = Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
  return `${STATE_COOKIE}=${encoded}; ${cookieBase(secure)}`;
}

export function startOauth(request: Request, viewerSub: string): { url: string; cookie: StoredOauth } {
  if (!oauthConfigured() || !encryptionConfigured()) throw new Error("oauth_unconfigured");
  const id = clientId();
  if (!id) throw new Error("oauth_unconfigured");
  if (!viewerSub) throw new Error("oauth_unconfigured");
  const verifier = randomToken(32);
  const challenge = sha256Base64Url(verifier);
  const packed: PackedState = {
    v: verifier,
    s: viewerSub,
    e: Date.now() + COOKIE_MAX_AGE * 1000,
  };
  const state = encryptString(JSON.stringify(packed));
  const params = new URLSearchParams({
    client_id: id,
    redirect_uri: redirectUri(request),
    response_type: "code",
    scope: gmailScope(),
    access_type: "offline",
    prompt: "select_account consent",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  return {
    url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    cookie: { state, verifier, viewerSub },
  };
}

function unpackState(state: string): PackedState | null {
  try {
    const packed = JSON.parse(decryptString(state)) as PackedState;
    if (!packed.v || !packed.s || packed.e < Date.now()) return null;
    return packed;
  } catch {
    return null;
  }
}

export function assertOauthState(request: Request, state: string, viewerSub?: string): StoredOauth {
  const packed = state ? unpackState(state) : null;
  if (packed) {
    if (viewerSub && !safeEqual(packed.s, viewerSub)) throw new Error("invalid_state");
    return { state, verifier: packed.v, viewerSub: packed.s };
  }
  const stored = readOauthCookie(request);
  if (!stored || !state || !safeEqual(stored.state, state)) {
    throw new Error("invalid_state");
  }
  if (viewerSub && stored.viewerSub && !safeEqual(stored.viewerSub, viewerSub)) {
    throw new Error("invalid_state");
  }
  return {
    ...stored,
    viewerSub: stored.viewerSub || viewerSub || "",
  };
}

/** 200 HTML, relative URL, no Location — the private-app gate rewrites 302 Location. */
export function oauthHandoffResponse(reasonOrPath: string, cookie?: string): Response {
  const path = reasonOrPath.startsWith("/") ? reasonOrPath : appHandoffPath(reasonOrPath);
  const safePath = isAppHandoffPath(path) ? path : appHandoffPath("oauth_error");
  const safe = JSON.stringify(safePath);
  const escaped = safePath.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const headers = new Headers({
    "content-type": "text/html; charset=utf-8",
    "cache-control": "private, no-store",
  });
  if (cookie) headers.set("set-cookie", cookie);
  return new Response(
    `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta http-equiv="refresh" content="0;url=${escaped}"/>
  <title>Job Inbox</title>
</head>
<body>
  <p>Returning to Job Inbox…</p>
  <p><a href="${escaped}">Continue</a></p>
  <script>location.replace(${safe});</script>
</body>
</html>`,
    { status: 200, headers },
  );
}

async function tokenRequest(body: URLSearchParams): Promise<TokenSet> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) throw new Error("token_exchange_failed");
  return (await response.json()) as TokenSet;
}

export async function exchangeCode(request: Request, code: string, verifier: string): Promise<TokenSet> {
  const tokens = await tokenRequest(
    new URLSearchParams({
      client_id: clientId(),
      client_secret: clientSecret(),
      code,
      code_verifier: verifier,
      grant_type: "authorization_code",
      redirect_uri: redirectUri(request),
    }),
  );
  return withExpiry(tokens);
}

export async function refreshTokens(refreshToken: string): Promise<TokenSet> {
  const tokens = await tokenRequest(
    new URLSearchParams({
      client_id: clientId(),
      client_secret: clientSecret(),
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  );
  return withExpiry({ ...tokens, refresh_token: tokens.refresh_token || refreshToken });
}

function withExpiry(tokens: TokenSet): TokenSet {
  const expiresIn = Number(tokens.expires_in || 3500);
  return { ...tokens, expiry: Date.now() + Math.max(60, expiresIn - 60) * 1000 };
}

export async function storeTokens(viewerSub: string, email: string, tokens: TokenSet): Promise<void> {
  if (!encryptionConfigured()) throw new Error("encryption_unconfigured");
  const existing = await loadTokens(viewerSub);
  const merged: TokenSet = {
    ...existing,
    ...tokens,
    refresh_token: tokens.refresh_token || existing?.refresh_token,
  };
  const tokenEnc = encryptString(JSON.stringify(merged));
  await sql(
    `insert into gmail_accounts (viewer_sub, email, token_enc, updated_at)
     values ($1, $2, $3, now())
     on conflict (viewer_sub) do update set email = excluded.email, token_enc = excluded.token_enc, updated_at = now()`,
    [viewerSub, email, tokenEnc],
  );
}

export async function loadTokens(viewerSub: string): Promise<TokenSet | null> {
  const rows = await sql<{ token_enc: string }>(
    "select token_enc from gmail_accounts where viewer_sub = $1",
    [viewerSub],
  );
  if (!rows[0]?.token_enc || !encryptionConfigured()) return null;
  try {
    return JSON.parse(decryptString(rows[0].token_enc)) as TokenSet;
  } catch {
    return null;
  }
}

export async function loadAccount(viewerSub: string): Promise<{ email: string } | null> {
  const rows = await sql<{ email: string }>(
    "select email from gmail_accounts where viewer_sub = $1",
    [viewerSub],
  );
  return rows[0] ?? null;
}

export async function validAccessToken(viewerSub: string): Promise<string | null> {
  const tokens = await loadTokens(viewerSub);
  if (!tokens?.access_token) return null;
  if (tokens.expiry && tokens.expiry > Date.now() + 30_000) return tokens.access_token;
  if (!tokens.refresh_token) return tokens.access_token;
  const refreshed = await refreshTokens(tokens.refresh_token);
  await storeTokens(viewerSub, (await loadAccount(viewerSub))?.email || "", refreshed);
  return refreshed.access_token;
}

export async function fetchGmailEmail(accessToken: string): Promise<string> {
  const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) return "";
  const body = (await response.json()) as { emailAddress?: string };
  return body.emailAddress || "";
}
