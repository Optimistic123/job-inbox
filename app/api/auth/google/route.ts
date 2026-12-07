import { oauthConfigured } from "../../../../lib/config";
import { encryptionConfigured } from "../../../../lib/crypto";
import { oauthCookieHeader, oauthHandoffResponse, startOauth } from "../../../../lib/oauth";
import { jsonHeaders } from "../../../../lib/urls";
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
  if (!oauthConfigured() || !encryptionConfigured()) {
    return oauthHandoffResponse("need_secrets");
  }
  try {
    const started = startOauth(request, identity.sub);
    const cookie = oauthCookieHeader(started.cookie, request);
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
        { headers: { ...jsonHeaders(), "set-cookie": cookie } },
      );
    }
    return new Response(interstitial(started.url), {
      status: 200,
      headers: {
        "set-cookie": cookie,
        "cache-control": "private, no-store",
        "content-type": "text/html; charset=utf-8",
      },
    });
  } catch {
    return oauthHandoffResponse("oauth_error");
  }
}
