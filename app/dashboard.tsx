"use client";

import { useEffect, useMemo, useState, type MouseEvent } from "react";
import type { DashboardData } from "../lib/types";

function locationSignals(job: DashboardData["jobs"][number]): string[] {
  const hay = job.location.toLowerCase();
  const parts: string[] = [];
  if (job.remote) parts.push("remote");
  if (hay.includes("bengaluru") || hay.includes("bangalore")) parts.push("bengaluru");
  if (hay.includes("india") && !job.remote) parts.push("india");
  return parts;
}

function signalLine(job: DashboardData["jobs"][number]): string {
  const bits = [];
  if (job.titleSignals.length) bits.push(`Title: ${job.titleSignals.join(", ")}`);
  if (job.skills.length) bits.push(`Stack: ${job.skills.join(", ")}`);
  const locations = locationSignals(job);
  if (locations.length) bits.push(`Location: ${locations.join(", ")}`);
  return bits.join(" · ");
}

export function Dashboard({ initial }: { initial: DashboardData }) {
  const [data, setData] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const connectHref = "/api/auth/google";
  const primary = useMemo(() => {
    if (data.gmail.connected) return { label: busy ? "Refreshing…" : "Refresh from Gmail", href: null, connect: false };
    return { label: busy ? "Connecting…" : "Connect Gmail", href: connectHref, connect: true };
  }, [busy, data.gmail.connected]);

  async function connectGmail(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/google?format=json", {
        headers: { accept: "application/json" },
      });
      const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!response.ok || !body.url?.startsWith("https://accounts.google.com/o/oauth2/v2/auth?")) {
        throw new Error(body.error || "Could not start Gmail authorization");
      }
      window.location.assign(body.url);
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : "Could not start Gmail authorization");
    }
  }

  async function refresh() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/ingest", { method: "POST" });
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

  return (
    <main className="wrap">
      <header className="hero">
        <div>
          <p className="kicker">Gmail ingest · gmail.readonly</p>
          <h1>LinkedIn job alerts</h1>
          <p className="lede">
            Sign in with Google, read job-alert mail from LinkedIn, and rank roles against a fullstack React + Golang
            profile. No scraping. No auto-apply.
          </p>
        </div>
        <div className="actions">
          {primary.href ? (
            <a className="btn btn-primary" href={primary.href} onClick={primary.connect ? connectGmail : undefined}>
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
        {error ? <div className="banner">{error}</div> : null}
        <section className="stats" aria-label="Job counts">
          <div className="stat">
            <span>Roles</span>
            <strong>{data.stats.roles}</strong>
          </div>
          <div className="stat">
            <span>Remote signals</span>
            <strong>{data.stats.remote}</strong>
          </div>
          <div className="stat">
            <span>Relocation signals</span>
            <strong>{data.stats.relocation}</strong>
          </div>
        </section>
        <section className="jobs" aria-label="Ranked jobs">
          {data.jobs.length === 0 ? (
            <p className="empty">No LinkedIn job alerts parsed yet.</p>
          ) : (
            data.jobs.map((job) => (
              <article className="job" key={job.id}>
                <div>
                  <h2>
                    {job.url ? (
                      <a href={job.url} rel="noreferrer" target="_blank">
                        {job.title}
                      </a>
                    ) : (
                      job.title
                    )}
                  </h2>
                  <p className="meta">
                    {[job.company, job.location].filter(Boolean).join(" · ")}
                  </p>
                  <div className="chips">
                    {job.remote ? <span className="chip chip-remote">Remote</span> : null}
                    {job.relocation ? <span className="chip chip-reloc">Relocation</span> : null}
                    {job.sample ? <span className="chip">Sample LinkedIn job alert</span> : <span className="chip">LinkedIn job alert</span>}
                  </div>
                  <p className="signals">{signalLine(job)}</p>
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
