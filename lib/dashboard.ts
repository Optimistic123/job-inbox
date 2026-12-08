import { listApplications } from "./applications";
import { oauthConfigured } from "./config";
import { encryptionConfigured } from "./crypto";
import { fetchLinkedInAlertJobs } from "./gmail";
import { listStoredJobs, replaceJobs } from "./jobs";
import { loadAccount, validAccessToken } from "./oauth";
import { sampleJobs } from "./sample";
import type { DashboardData } from "./types";
import { isVerified, type Identity, viewerLabel } from "./viewer";

function statsFrom(jobs: DashboardData["jobs"]): DashboardData["stats"] {
  return {
    roles: jobs.length,
    remote: jobs.filter((job) => job.remote).length,
    relocation: jobs.filter((job) => job.relocationAbroad || job.relocation).length,
    fit: jobs.filter((job) => job.matchesFit).length,
    applied: jobs.filter((job) => job.appliedAt).length,
  };
}

export async function loadDashboard(identity: Identity): Promise<DashboardData> {
  const viewer = viewerLabel(identity);
  const configured = oauthConfigured() && encryptionConfigured();
  const applications = isVerified(identity) ? await listApplications(identity.sub).catch(() => []) : [];
  if (!isVerified(identity)) {
    const jobs = sampleJobs();
    return {
      viewer,
      gmail: { configured, connected: false, email: "" },
      source: "sample",
      notice: "Sign in to connect Gmail. Showing sample jobs.",
      jobs,
      stats: statsFrom(jobs),
    };
  }

  const account = await loadAccount(identity.sub);
  const connected = Boolean(account);
  if (!configured || !connected) {
    const jobs = sampleJobs(applications);
    let notice: string | null = null;
    if (!oauthConfigured()) {
      notice =
        "Google OAuth is not configured on this environment. Add GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET in Cursor app secrets, then connect Gmail. Showing sample jobs meanwhile.";
    } else if (!encryptionConfigured()) {
      notice =
        "TOKEN_ENCRYPTION_KEY is not set. Add it in Cursor app secrets so Gmail tokens can be stored encrypted. Showing sample jobs meanwhile.";
    }
    return {
      viewer,
      gmail: { configured, connected: false, email: "" },
      source: "sample",
      notice,
      jobs,
      stats: statsFrom(jobs),
    };
  }

  const jobs = await listStoredJobs(identity.sub, applications);
  return {
    viewer,
    gmail: { configured, connected: true, email: account?.email || "" },
    source: jobs.length ? "gmail" : "empty",
    notice: jobs.length ? null : "Gmail is connected. Refresh to parse LinkedIn job-alert mail.",
    jobs,
    stats: statsFrom(jobs),
  };
}

export async function ingestFromGmail(identity: Identity): Promise<DashboardData> {
  if (!isVerified(identity)) {
    throw new Error("unauthorized");
  }
  const accessToken = await validAccessToken(identity.sub);
  if (!accessToken) throw new Error("gmail_disconnected");
  const parsed = await fetchLinkedInAlertJobs(accessToken);
  await replaceJobs(identity.sub, parsed);
  return loadDashboard(identity);
}
