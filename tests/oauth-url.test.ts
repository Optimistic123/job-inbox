import assert from "node:assert/strict";
import test from "node:test";
import { GMAIL_DATA_ACCESS_SCOPE } from "../lib/config";
import { assertOauthState, oauthHandoffResponse, startOauth } from "../lib/oauth";

process.env.GOOGLE_OAUTH_CLIENT_ID ||= "1234567890-abcdefghijklmnopqrstuvwxyz.apps.googleusercontent.com";
process.env.GOOGLE_OAUTH_CLIENT_SECRET ||= "test-client-secret";
process.env.TOKEN_ENCRYPTION_KEY ||= "test-token-encryption-key";

function grokRequest(): Request {
  return new Request("https://job-inbox.apps.grok.bot/api/auth/google", {
    headers: {
      host: "job-inbox.apps.grok.bot",
      "x-forwarded-host": "job-inbox.apps.grok.bot",
      "x-forwarded-proto": "https",
    },
  });
}

test("authorize URL is oauth2/v2/auth with Gmail Data Access readonly scope", () => {
  const started = startOauth(grokRequest(), "user:test");
  const url = new URL(started.url);
  assert.equal(url.origin, "https://accounts.google.com");
  assert.equal(url.pathname, "/o/oauth2/v2/auth");
  assert.equal(url.searchParams.get("redirect_uri"), "https://job-inbox.apps.grok.bot/api/auth/google/callback");
  assert.equal(url.searchParams.get("scope"), GMAIL_DATA_ACCESS_SCOPE);
  assert.equal(url.searchParams.get("scope"), "https://www.googleapis.com/auth/gmail.readonly");
  assert.equal(url.searchParams.get("prompt"), "select_account consent");
  assert.equal(url.searchParams.get("response_type"), "code");
  assert.equal(url.searchParams.get("access_type"), "offline");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.match(url.searchParams.get("client_id") ?? "", /\.apps\.googleusercontent\.com$/);
  const recovered = assertOauthState(grokRequest(), url.searchParams.get("state") ?? "", "user:test");
  assert.equal(recovered.verifier, started.cookie.verifier);
  assert.equal(recovered.viewerSub, "user:test");
});

test("callback handoff is 200 HTML with a relative URL and no Location header", async () => {
  const response = oauthHandoffResponse("connected");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("location"), null);
  assert.match(response.headers.get("content-type") || "", /text\/html/);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const html = await response.text();
  assert.match(html, /location\.replace\("\/\?gmail=connected"\)/);
  assert.doesNotMatch(html, /accounts\.google\.com/);
  assert.doesNotMatch(html, /myaccount/);
});

test("encrypted oauth state requires a matching signed-in viewer", () => {
  const started = startOauth(grokRequest(), "user:test");
  const state = new URL(started.url).searchParams.get("state") ?? "";
  const bare = new Request("https://job-inbox.apps.grok.bot/api/auth/google/callback");
  const recovered = assertOauthState(bare, state, "user:test");
  assert.equal(recovered.viewerSub, "user:test");
  assert.throws(() => assertOauthState(bare, state, "user:other"));
  assert.throws(() => assertOauthState(bare, state, ""));
});
