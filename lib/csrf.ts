import { jsonHeaders } from "./urls";

function forbidden(): Response {
  return Response.json({ error: "forbidden" }, { status: 403, headers: jsonHeaders() });
}

/**
 * Same-origin writes. Allows Sec-Fetch-Site same-origin or none.
 * If that header is missing, refuses missing/null Origin. Does not compare
 * Origin to Host / X-Forwarded-Host (those are the provider address on publish).
 */
export function csrfRejected(request: Request): Response | null {
  if (request.method === "GET" || request.method === "HEAD") return null;
  const site = (request.headers.get("sec-fetch-site") || "").toLowerCase();
  if (site === "same-origin" || site === "none") return null;
  if (site !== "") return forbidden();
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") return forbidden();
  return null;
}
