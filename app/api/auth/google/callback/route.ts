import { assertOauthState, exchangeCode, fetchGmailEmail, oauthCookieHeader, storeTokens } from "../../../../../lib/oauth";
import { requestOrigin } from "../../../../../lib/urls";
import { requireIdentity } from "../../../../../lib/viewer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const origin = requestOrigin(request);
  const identity = await requireIdentity(request);
  const clear = oauthCookieHeader(null, request);
  const redirectWithCookie = (location: string) =>
    new Response(null, {
      status: 302,
      headers: {
        location,
        "set-cookie": clear,
        "cache-control": "private, no-store",
      },
    });
  const fail = (reason: string) => redirectWithCookie(`${origin}/?gmail=${encodeURIComponent(reason)}`);
  if (identity instanceof Response) return fail("unauthorized");
  const url = new URL(request.url);
  if (url.searchParams.get("error")) return fail("denied");
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  if (!code || !state) return fail("missing_code");
  try {
    const stored = assertOauthState(request, state);
    const tokens = await exchangeCode(request, code, stored.verifier);
    const email = await fetchGmailEmail(tokens.access_token);
    await storeTokens(identity.sub, email, tokens);
    return redirectWithCookie(`${origin}/?gmail=connected`);
  } catch {
    return fail("oauth_error");
  }
}
