import { csrfRejected } from "../../../lib/csrf";
import { ingestFromGmail } from "../../../lib/dashboard";
import { jsonHeaders } from "../../../lib/urls";
import { requireIdentity } from "../../../lib/viewer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const rejected = csrfRejected(request);
  if (rejected) return rejected;
  const identity = await requireIdentity(request);
  if (identity instanceof Response) {
    identity.headers.set("cache-control", "private, no-store");
    return identity;
  }
  try {
    const data = await ingestFromGmail(identity);
    return Response.json(data, { headers: jsonHeaders() });
  } catch {
    return Response.json(
      { error: "Could not read Gmail. Reconnect Gmail and try again." },
      { status: 400, headers: jsonHeaders() },
    );
  }
}
