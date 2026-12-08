"use client";

import { useEffect, useMemo, useState } from "react";
import type { DashboardData, DashboardJob } from "../lib/types";

type Filter = "fit" | "all" | "applied";

function locationSignals(job: DashboardJob): string[] {
  const hay = job.location.toLowerCase();
  const parts: string[] = [];
  if (job.remote) parts.push("remote");
  if (job.relocationAbroad) parts.push("relocation abroad");
  else if (job.relocation) parts.push("relocation");
  if (hay.includes("bengaluru") || hay.includes("bangalore")) parts.push("bengaluru");
  if (hay.includes("india") && !job.remote) parts.push("india");
  return parts;
}

function signalLine(job: DashboardJob): string {
  const bits = [];
  if (job.titleSignals.length) bits.push(`Title: ${job.titleSignals.join(", ")}`);
  if (job.skills.length) bits.push(`Stack: ${job.skills.join(", ")}`);
  const locations = locationSignals(job);
  if (locations.length) bits.push(`Location: ${locations.join(", ")}`);
  return bits.join(" · ");
}

function formatApplied(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Applied";
  return `Applied ${date.toLocaleString("en-IN", { timeZone: "Asia/Calcutta", dateStyle: "medium", timeStyle: "short" })} IST`;
}

function sameOriginHeaders(): HeadersInit {
  return { "content-type": "application/json", accept: "application/json" };
}

export function Dashboard({
  initial,
  gmailAuthorizeUrl = null,
}: {
  initial: DashboardData;
  gmailAuthorizeUrl?: string | null;
}) {
  const [data, setData] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("fit");
  const [coverId, setCoverId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openedId, setOpenedId] = useState<string | null>(null);

  useEffect(() => {
    const gmail = new URLSearchParams(window.location.search).get("gmail");
    if (!gmail) return;
    if (gmail === "connected") setError(null);
    else if (gmail === "denied") setError("Gmail access was denied.");
    else if (gmail === "need_secrets") setError("Add Google OAuth secrets in Cursor, then connect Gmail.");
    else if (gmail !== "connected") setError("Could not complete Gmail sign-in. Try Connect Gmail again.");
    window.history.replaceState({}, "", "/");
  }, []);

  const sampleBanner = data.source === "sample";

  const googleAuthorize =
    gmailAuthorizeUrl?.startsWith("https://accounts.google.com/o/oauth2/v2/auth?") ? gmailAuthorizeUrl : null;
  const primary = useMemo(() => {
    if (data.gmail.connected) return { label: busy ? "Refreshing…" : "Refresh from Gmail", href: null as string | null };
    return {
      label: "Connect Gmail",
      href: googleAuthorize || "/api/auth/google",
    };
  }, [busy, data.gmail.connected, googleAuthorize]);

  const visibleJobs = useMemo(() => {
    if (filter === "applied") return data.jobs.filter((job) => job.appliedAt);
    if (filter === "fit") return data.jobs.filter((job) => job.matchesFit);
    return data.jobs;
  }, [data.jobs, filter]);

  async function refresh() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/ingest", { method: "POST", headers: sameOriginHeaders() });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Could not refresh Gmail");
      }
      setData((await response.json()) as DashboardData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not refresh Gmail");
    } finally {
      setBusy(false);
    }
  }

  async function logApplied(job: DashboardJob, applied: boolean) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/applied", {
        method: "POST",
        headers: sameOriginHeaders(),
        body: JSON.stringify({
          jobId: job.id,
          url: job.applyUrl || job.url,
          title: job.title,
          company: job.company,
          applied,
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Could not update applied log");
      }
      setData((await response.json()) as DashboardData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update applied log");
    } finally {
      setBusy(false);
    }
  }

  async function copyCover(job: DashboardJob) {
    try {
      await navigator.clipboard.writeText(job.coverDraft);
      setCopiedId(job.id);
      window.setTimeout(() => setCopiedId((current) => (current === job.id ? null : current)), 2000);
    } catch {
      setError("Could not copy the cover draft.");
    }
  }

  return (
    <main className="wrap">
      <header className="hero">
        <div>
          <p className="kicker">Gmail ingest · one-click LinkedIn apply</p>
          <h1>LinkedIn job alerts</h1>
          <p className="lede">
            Match Gmail LinkedIn alerts to a fullstack React + Golang profile. Fit means remote or relocation abroad.
            Easy Apply opens LinkedIn in a new tab using the session you are already signed into. Job Inbox never logs
            into LinkedIn or submits the application.
          </p>
        </div>
        <div className="actions">
          {primary.href ? (
            <a className="btn btn-primary" href={primary.href}>
              {primary.label}
            </a>
          ) : (
            <button className="btn btn-primary" type="button" onClick={refresh} disabled={busy}>
              {primary.label}
            </button>
          )}
        </div>
      </header>
      <hr className="rule" />
      <div className="stack">
        {data.viewer.simulated ? (
          <div className="banner">
            Local preview uses a simulated viewer, not a real Cursor sign-in. Sample jobs show until Google OAuth secrets
            are set and Gmail is connected.
          </div>
        ) : null}
        {data.notice ? <div className="banner">{data.notice}</div> : null}
        {sampleBanner ? (
          <div className="banner">
            Sample data — parsed from mock LinkedIn alerts so the dashboard is usable before Gmail is authorized.
          </div>
        ) : null}
        {data.gmail.connected && data.gmail.email ? (
          <div className="banner">Connected as {data.gmail.email}. Refresh reads new LinkedIn job-alert mail only.</div>
        ) : null}
        <div className="banner">
          LinkedIn has no apply API, and automating Easy Apply or reusing a LinkedIn login would break their terms. Open
          the listing while you stay signed in, apply yourself, optionally paste a cover draft, then log it here.
        </div>
        {error ? <div className="banner">{error}</div> : null}
        <section className="stats" aria-label="Job counts">
          <div className="stat">
            <span>Roles</span>
            <strong>{data.stats.roles}</strong>
          </div>
          <div className="stat">
            <span>Fit (remote / abroad)</span>
            <strong>{data.stats.fit}</strong>
          </div>
          <div className="stat">
            <span>Logged applied</span>
            <strong>{data.stats.applied}</strong>
          </div>
        </section>
        <div className="filters" role="tablist" aria-label="Job filters">
          {(
            [
              ["fit", `Fit (${data.stats.fit})`],
              ["all", `All (${data.stats.roles})`],
              ["applied", `Applied (${data.stats.applied})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filter === id}
              className={filter === id ? "chip chip-active" : "chip chip-btn"}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <section className="jobs" aria-label="Ranked jobs">
          {visibleJobs.length === 0 ? (
            <p className="empty">
              {filter === "fit"
                ? "No remote or relocation-abroad matches in this batch."
                : filter === "applied"
                  ? "Nothing logged as applied yet."
                  : "No LinkedIn job alerts parsed yet."}
            </p>
          ) : (
            visibleJobs.map((job) => (
              <article className="job" key={job.id}>
                <div>
                  <h2>
                    {job.applyUrl || job.url ? (
                      <a href={job.applyUrl || job.url} rel="noreferrer" target="_blank">
                        {job.title}
                      </a>
                    ) : (
                      job.title
                    )}
                  </h2>
                  <p className="meta">{[job.company, job.location].filter(Boolean).join(" · ")}</p>
                  <div className="chips">
                    {job.matchesFit ? (
                      <span className={job.remote ? "chip chip-remote" : "chip chip-reloc"}>
                        {job.remote ? "Fit · remote" : "Fit · relocation abroad"}
                      </span>
                    ) : (
                      <span className="chip">Not a location fit</span>
                    )}
                    {job.remote ? <span className="chip chip-remote">Remote</span> : null}
                    {job.relocationAbroad ? <span className="chip chip-reloc">Relocation abroad</span> : null}
                    {job.sample ? (
                      <span className="chip">Sample LinkedIn job alert</span>
                    ) : (
                      <span className="chip">LinkedIn job alert</span>
                    )}
                    {job.appliedAt ? <span className="chip chip-applied">{formatApplied(job.appliedAt)}</span> : null}
                  </div>
                  <p className="signals">{signalLine(job)}</p>
                  {job.applyUrl ? <p className="apply-url">{job.applyUrl}</p> : null}
                  <div className="job-actions">
                    {job.applyUrl ? (
                      <a
                        className="btn btn-primary btn-small"
                        href={job.applyUrl}
                        rel="noreferrer"
                        target="_blank"
                        onClick={() => setOpenedId(job.id)}
                      >
                        Easy Apply on LinkedIn
                      </a>
                    ) : (
                      <span className="muted-inline">No LinkedIn apply URL in this alert</span>
                    )}
                    <button
                      className="btn btn-ghost btn-small"
                      type="button"
                      onClick={() => setCoverId((current) => (current === job.id ? null : job.id))}
                    >
                      {coverId === job.id ? "Hide cover" : "Draft cover"}
                    </button>
                    {job.appliedAt ? (
                      <button
                        className="btn btn-ghost btn-small"
                        type="button"
                        disabled={busy}
                        onClick={() => logApplied(job, false)}
                      >
                        Undo applied
                      </button>
                    ) : (
                      <button
                        className="btn btn-ghost btn-small"
                        type="button"
                        disabled={busy || !data.viewer.signedIn}
                        onClick={() => logApplied(job, true)}
                      >
                        Log applied
                      </button>
                    )}
                  </div>
                  {openedId === job.id && !job.appliedAt ? (
                    <p className="hint">After you submit on LinkedIn, log it here. Job Inbox cannot click Easy Apply for you.</p>
                  ) : null}
                  {coverId === job.id ? (
                    <div className="cover">
                      <textarea readOnly rows={10} value={job.coverDraft} />
                      <button className="btn btn-ghost btn-small" type="button" onClick={() => copyCover(job)}>
                        {copiedId === job.id ? "Copied" : "Copy cover"}
                      </button>
                    </div>
                  ) : null}
                </div>
                <div className="score" aria-label={`Match score ${job.score}`}>
                  {job.score}
                </div>
              </article>
            ))
          )}
        </section>
      </div>
    </main>
  );
}
