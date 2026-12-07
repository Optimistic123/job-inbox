import { oauthConfigured } from "../../../../lib/config";
import { encryptionConfigured } from "../../../../lib/crypto";
import { oauthCookieHeader, startOauth } from "../../../../lib/oauth";
import { jsonHeaders, requestOrigin } from "../../../../lib/urls";
import { requireIdentity } from "../../../../lib/viewer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function wantsJson(request: Request): boolean {
  const accept = request.headers.get("accept") || "";
  const format = new URL(request.url).searchParams.get("format");
  return format === "json" || accept.includes("application/json");
}

function interstitial(url: string): string {
  const safe = JSON.stringify(url);
  const escaped = url.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta http-equiv="refresh" content="0;url=${escaped}"/>
  <title>Continue to Google</title>
</head>
<body>
  <p>Continue to Google to connect Gmail (read-only).</p>
  <p><a href="${escaped}">Open Google authorization</a></p>
  <script>window.location.replace(${safe});</script>
</body>
</html>`;
}

export async function GET(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) {
    identity.headers.set("cache-control", "private, no-store");
    return identity;
  }
  const origin = requestOrigin(request);
  if (!oauthConfigured() || !encryptionConfigured()) {
    return Response.redirect(`${origin}/?gmail=need_secrets`, 302);
  }
  try {
    const started = startOauth(request);
    const headers: HeadersInit = {
      "set-cookie": oauthCookieHeader(started.cookie, request),
      "cache-control": "private, no-store",
    };
    if (wantsJson(request)) {
      return Response.json(
        {
          url: started.url,
          redirect_uri: new URL(started.url).searchParams.get("redirect_uri"),
          prompt: new URL(started.url).searchParams.get("prompt"),
          scope: new URL(started.url).searchParams.get("scope"),
          authorize_host: "accounts.google.com",
          authorize_path: "/o/oauth2/v2/auth",
        },
        { headers: { ...jsonHeaders(), "set-cookie": headers["set-cookie"] as string } },
      );
    }
    return new Response(interstitial(started.url), {
      status: 200,
      headers: {
        ...headers,
        "content-type": "text/html; charset=utf-8",
      },
    });
  } catch {
    return Response.redirect(`${origin}/?gmail=oauth_error`, 302);
  }
}
