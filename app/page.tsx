import { headers } from "next/headers";
import { loadDashboard } from "../lib/dashboard";
import { getIdentity } from "../lib/viewer";
import { Dashboard } from "./dashboard";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function Page() {
  const identity = await getIdentity(await headers());
  const data = await loadDashboard(identity);
  return <Dashboard initial={data} />;
}
