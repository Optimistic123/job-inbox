import { markApplied, validJobId } from "../../../lib/applications";
import { csrfRejected } from "../../../lib/csrf";
import { loadDashboard } from "../../../lib/dashboard";
import { jsonHeaders } from "../../../lib/urls";
import { requireIdentity } from "../../../lib/viewer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Body = {
  jobId?: string;
  url?: string;
  title?: string;
  company?: string;
  applied?: boolean;
};

export async function POST(request: Request) {
  const rejected = csrfRejected(request);
  if (rejected) return rejected;
  const identity = await requireIdentity(request);
  if (identity instanceof Response) {
    identity.headers.set("cache-control", "private, no-store");
    return identity;
  }
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400, headers: jsonHeaders() });
  }
  const jobId = typeof body.jobId === "string" ? body.jobId : "";
  if (!validJobId(jobId)) {
    return Response.json({ error: "invalid_job" }, { status: 400, headers: jsonHeaders() });
  }
  try {
    await markApplied(identity.sub, {
      jobId,
      url: typeof body.url === "string" ? body.url : "",
      title: typeof body.title === "string" ? body.title : "",
      company: typeof body.company === "string" ? body.company : "",
      applied: body.applied !== false,
    });
    return Response.json(await loadDashboard(identity), { headers: jsonHeaders() });
  } catch {
    return Response.json({ error: "Could not save applied log." }, { status: 400, headers: jsonHeaders() });
  }
}
