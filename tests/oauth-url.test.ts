import assert from "node:assert/strict";
import test from "node:test";
import { startOauth } from "../lib/oauth";

test("authorize URL is oauth2/v2/auth with gmail.readonly and the grok.bot callback", () => {
  if (!process.env.GOOGLE_OAUTH_CLIENT_ID) {
    return;
  }
  const started = startOauth(
    new Request("https://job-inbox.apps.grok.bot/api/auth/google", {
      headers: {
        host: "job-inbox.apps.grok.bot",
        "x-forwarded-host": "job-inbox.apps.grok.bot",
        "x-forwarded-proto": "https",
      },
    }),
  );
  const url = new URL(started.url);
  assert.equal(url.origin, "https://accounts.google.com");
  assert.equal(url.pathname, "/o/oauth2/v2/auth");
  assert.equal(url.searchParams.get("redirect_uri"), "https://job-inbox.apps.grok.bot/api/auth/google/callback");
  assert.equal(url.searchParams.get("scope"), "https://www.googleapis.com/auth/gmail.readonly");
  assert.equal(url.searchParams.get("prompt"), "select_account consent");
  assert.equal(url.searchParams.get("response_type"), "code");
  assert.equal(url.searchParams.get("access_type"), "offline");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(url.searchParams.has("include_granted_scopes"), false);
  assert.match(url.searchParams.get("client_id") ?? "", /\.apps\.googleusercontent\.com$/);
});
