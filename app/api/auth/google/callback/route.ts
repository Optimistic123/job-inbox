import {
  assertOauthState,
  exchangeCode,
  fetchGmailEmail,
  oauthCookieHeader,
  oauthHandoffResponse,
  storeTokens,
} from "../../../../../lib/oauth";
import { getIdentity, isVerified } from "../../../../../lib/viewer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const clear = oauthCookieHeader(null, request);
  const done = (reason: string) => oauthHandoffResponse(reason, clear);
  const identity = await getIdentity(request);
  const identitySub = isVerified(identity) ? identity.sub : undefined;
  const url = new URL(request.url);
  if (url.searchParams.get("error")) return done("denied");
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  if (!code || !state) return done("missing_code");
  try {
    const stored = assertOauthState(request, state, identitySub);
    if (!stored.viewerSub) return done("unauthorized");
    const tokens = await exchangeCode(request, code, stored.verifier);
    const email = await fetchGmailEmail(tokens.access_token);
    await storeTokens(stored.viewerSub, email, tokens);
    return done("connected");
  } catch {
    return done("oauth_error");
  }
}
