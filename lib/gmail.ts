import { parseLinkedInAlert } from "./parser";
import type { ParsedJob } from "./types";

export const GMAIL_JOB_QUERY =
  'from:(jobalerts-noreply@linkedin.com OR jobs-listings@linkedin.com OR linkedin.com) newer_than:30d (subject:"job alert" OR subject:jobs OR "job alert" OR "jobs this week")';

const MAX_MESSAGES = 20;

type GmailList = { messages?: { id: string }[] };
type GmailPart = {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
};
type GmailMessage = {
  id?: string;
  payload?: GmailPart & {
    headers?: { name: string; value: string }[];
  };
};

function decodeData(data: string): string {
  return Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
}

function collectParts(part: GmailPart | undefined, into: { html: string; text: string }): void {
  if (!part) return;
  const mime = (part.mimeType || "").toLowerCase();
  if (part.body?.data) {
    const decoded = decodeData(part.body.data);
    if (mime.includes("text/html")) into.html += decoded;
    else into.text += decoded;
  }
  for (const child of part.parts ?? []) collectParts(child, into);
}

function header(message: GmailMessage, name: string): string {
  const found = message.payload?.headers?.find((item) => item.name.toLowerCase() === name.toLowerCase());
  return found?.value ?? "";
}

export async function fetchLinkedInAlertJobs(accessToken: string): Promise<ParsedJob[]> {
  const listUrl = new URL("https://gmail.googleapis.com/gmail/v1/users/me/messages");
  listUrl.searchParams.set("q", GMAIL_JOB_QUERY);
  listUrl.searchParams.set("maxResults", String(MAX_MESSAGES));
  const listResponse = await fetch(listUrl, {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  if (!listResponse.ok) throw new Error("gmail_list_failed");
  const list = (await listResponse.json()) as GmailList;
  const ids = (list.messages ?? []).map((message) => message.id).filter(Boolean) as string[];
  const jobs: ParsedJob[] = [];
  for (const id of ids) {
    const messageResponse = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=full`,
      { headers: { authorization: `Bearer ${accessToken}` } },
    );
    if (!messageResponse.ok) continue;
    const message = (await messageResponse.json()) as GmailMessage;
    const bodies = { html: "", text: "" };
    collectParts(message.payload, bodies);
    jobs.push(
      ...parseLinkedInAlert({
        id,
        subject: header(message, "Subject"),
        html: bodies.html,
        text: bodies.text,
      }),
    );
  }
  return jobs;
}
