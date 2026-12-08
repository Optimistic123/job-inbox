import { headers } from "next/headers";
import { oauthConfigured } from "../lib/config";
import { encryptionConfigured } from "../lib/crypto";
import { loadDashboard } from "../lib/dashboard";
import { startOauth } from "../lib/oauth";
import { requestFromHeaders } from "../lib/urls";
import { getIdentity, isVerified } from "../lib/viewer";
import { Dashboard } from "./dashboard";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function Page() {
  const headerList = await headers();
  const request = requestFromHeaders(headerList);
  const identity = await getIdentity(headerList);
  const data = await loadDashboard(identity);
  let gmailAuthorizeUrl: string | null = null;
  if (isVerified(identity) && oauthConfigured() && encryptionConfigured() && !data.gmail.connected) {
    try {
      gmailAuthorizeUrl = startOauth(request, identity.sub).url;
    } catch {
      gmailAuthorizeUrl = null;
    }
  }
  return <Dashboard initial={data} gmailAuthorizeUrl={gmailAuthorizeUrl} />;
}
