import assert from "node:assert/strict";
import test from "node:test";
import { PUBLIC_APP_ORIGIN, PUBLIC_OAUTH_CALLBACK, oauthCallbackUri, requestOrigin } from "../lib/urls";

function req(url: string, headers: Record<string, string> = {}): Request {
  return new Request(url, { headers });
}

test("local preview keeps the 127.0.0.1 http callback", () => {
  const request = req("http://127.0.0.1:3000/api/auth/google");
  assert.equal(oauthCallbackUri(request), "http://127.0.0.1:3000/api/auth/google/callback");
});

test("forces https for the grok.bot host even when the proxy forwards http", () => {
  const request = req("http://job-inbox.apps.grok.bot/api/auth/google", {
    host: "job-inbox.apps.grok.bot",
    "x-forwarded-host": "job-inbox.apps.grok.bot",
    "x-forwarded-proto": "http",
  });
  assert.equal(oauthCallbackUri(request), "https://job-inbox.apps.grok.bot/api/auth/google/callback");
  assert.equal(requestOrigin(request), "https://job-inbox.apps.grok.bot");
});

test("prefers the grok.bot forwarded host over a Vercel deployment host", () => {
  const request = req("https://job-inbox-abc123.vercel.app/api/auth/google", {
    host: "job-inbox-abc123.vercel.app",
    "x-forwarded-host": "job-inbox.apps.grok.bot",
    "x-forwarded-proto": "https",
  });
  assert.equal(oauthCallbackUri(request), "https://job-inbox.apps.grok.bot/api/auth/google/callback");
});

test("does not use VERCEL_URL when a grok.bot host is available", () => {
  const previousUrl = process.env.VERCEL_URL;
  const previousProd = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  process.env.VERCEL_URL = "job-inbox-abc123.vercel.app";
  process.env.VERCEL_PROJECT_PRODUCTION_URL = "job-inbox.apps.grok.bot";
  try {
    const request = req("https://job-inbox-abc123.vercel.app/api/auth/google", {
      host: "job-inbox-abc123.vercel.app",
    });
    assert.equal(oauthCallbackUri(request), "https://job-inbox.apps.grok.bot/api/auth/google/callback");
  } finally {
    if (previousUrl === undefined) delete process.env.VERCEL_URL;
    else process.env.VERCEL_URL = previousUrl;
    if (previousProd === undefined) delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    else process.env.VERCEL_PROJECT_PRODUCTION_URL = previousProd;
  }
});

test("strips a trailing slash and :443 from the public origin", () => {
  const request = req("https://job-inbox.apps.grok.bot/api/auth/google", {
    host: "job-inbox.apps.grok.bot:443",
    "x-forwarded-host": "job-inbox.apps.grok.bot.",
    "x-forwarded-proto": "https",
  });
  assert.equal(oauthCallbackUri(request), "https://job-inbox.apps.grok.bot/api/auth/google/callback");
});

test("Google callback Referer does not become the app origin", () => {
  const previousProd = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
  try {
    const request = req("https://job-inbox-abc123.vercel.app/api/auth/google/callback?code=x&state=y", {
      host: "job-inbox-abc123.vercel.app",
      origin: "https://accounts.google.com",
      referer: "https://accounts.google.com/o/oauth2/v2/auth?client_id=x",
    });
    assert.equal(requestOrigin(request), PUBLIC_APP_ORIGIN);
    assert.equal(oauthCallbackUri(request), PUBLIC_OAUTH_CALLBACK);
    assert.equal(oauthCallbackUri(request), "https://job-inbox.apps.grok.bot/api/auth/google/callback");
  } finally {
    if (previousProd === undefined) delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    else process.env.VERCEL_PROJECT_PRODUCTION_URL = previousProd;
  }
});
