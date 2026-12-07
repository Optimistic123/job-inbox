import { oauthConfigured } from "../../../../lib/config";
import { encryptionConfigured } from "../../../../lib/crypto";
import { oauthCookieHeader, startOauth } from "../../../../lib/oauth";
import { requestOrigin } from "../../../../lib/urls";
import { requireIdentity } from "../../../../lib/viewer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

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
    return new Response(null, {
      status: 302,
      headers: {
        location: started.url,
        "set-cookie": oauthCookieHeader(started.cookie, request),
        "cache-control": "private, no-store",
      },
    });
  } catch {
    return Response.redirect(`${origin}/?gmail=oauth_error`, 302);
  }
}
