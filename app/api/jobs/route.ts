import { loadDashboard } from "../../../lib/dashboard";
import { jsonHeaders } from "../../../lib/urls";
import { getIdentity } from "../../../lib/viewer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const identity = await getIdentity(request);
  const data = await loadDashboard(identity);
  return Response.json(data, { headers: jsonHeaders() });
}
