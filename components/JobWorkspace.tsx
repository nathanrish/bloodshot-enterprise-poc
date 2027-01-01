"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { StillCanvas } from "@/components/StillCanvas";
import { fetchJob, writeLocalJob } from "@/lib/client-store";
import type { FilmParams, Job } from "@/lib/types";
import { PARAM_LIMITS } from "@/lib/types";

const STEPS = [
  ["submitted", "Brief"],
  ["authoring", "Agent"],
  ["verifying", "Verify"],
  ["policy", "Policy"],
  ["preview", "Stills"],
  ["approved", "Approve"],
  ["farm", "Farm"],
  ["delivered", "Deliver"],
] as const;

const EDITABLE: (keyof FilmParams)[] = [
  "glaze",
  "roughness",
  "clearcoat",
  "key_intensity",
  "key_width",
  "key_x",
  "fill_intensity",
  "exposure",
  "focal_mm",
  "orbit_deg",
  "logo_opacity",
];

function stepState(job: Job, key: string): "done" | "now" | "bad" | "" {
  if (job.status === "failed" || job.status === "rejected") {
    if (key === "preview" || key === job.status) return "bad";
  }
  const order = STEPS.map(([id]) => id);
  const mapped =
    job.status === "iterating"
      ? "preview"
      : job.status === "failed" || job.status === "rejected"
        ? "preview"
        : job.status;
  const current = order.indexOf(mapped);
  const index = order.indexOf(key as (typeof STEPS)[number][0]);
  if (index < current) return "done";
  if (index === current) return "now";
  return "";
}

export function JobWorkspace({ jobId }: { jobId: string }) {
  const [job, setJob] = useState<Job | null>(null);
  const [params, setParams] = useState<FilmParams | null>(null);
  const [stillId, setStillId] = useState("f0");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchJob(jobId).then((loaded) => {
      if (cancelled) return;
      if (!loaded) {
        setError("This job is not on the server or in this browser.");
        return;
      }
      setJob(loaded);
      setParams(loaded.params);
      setStillId(loaded.stills[0]?.id ?? "f0");
    });
    return () => {
      cancelled = true;
    };
  }, [jobId]);

  const frame = useMemo(() => Number(stillId.replace(/^f/, "")) || 0, [stillId]);
  const locked = job?.status === "delivered" || job?.status === "approved" || job?.status === "farm";

  async function persistParams(next: FilmParams) {
    if (!job) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/jobs/${job.id}/params`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ params: next, job }),
      });
      const data = (await response.json()) as { job?: Job; error?: string };
      if (!response.ok || !data.job) throw new Error(data.error ?? "Could not save parameters.");
      writeLocalJob(data.job);
      setJob(data.job);
      setParams(data.job.params);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Parameter update failed.");
    } finally {
      setBusy(false);
    }
  }

  async function decide(action: "approve" | "reject") {
    if (!job || !params) return;
    setBusy(true);
    setError(null);
    try {
      let current = job;
      if (action === "approve") {
        const saved = await fetch(`/api/jobs/${job.id}/params`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ params, job }),
        });
        const savedData = (await saved.json()) as { job?: Job; error?: string };
        if (!saved.ok || !savedData.job) {
          throw new Error(savedData.error ?? "Could not save parameters before approval.");
        }
        current = savedData.job;
      }
      const response = await fetch(`/api/jobs/${job.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          approver: "brand-reviewer",
          reason: "Needs another look pass.",
          job: current,
        }),
      });
      const data = (await response.json()) as { job?: Job; error?: string };
      if (!response.ok || !data.job) throw new Error(data.error ?? "Decision failed.");
      writeLocalJob(data.job);
      setJob(data.job);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!job || !params) {
    return (
      <main className="page">
        <p className="muted">{error ?? "Loading job…"}</p>
      </main>
    );
  }

  return (
    <main className="page">
      <p className="kicker">{job.id}</p>
      <div className="chip-row">
        <span className={`status ${job.status}`}>{job.status}</span>
        <span className="chip">{job.brief.product_id}</span>
        <span className="chip">{job.brief.duration_sec}s</span>
        <span className="chip">{job.brief.aspect}</span>
      </div>
      <h1 style={{ marginTop: 12 }}>{job.brief.intent}</h1>
      <p className="lede">{job.agent?.notes}</p>

      <div className="pipeline">
        {STEPS.map(([key, label]) => (
          <div key={key} className={`step ${stepState(job, key)}`}>
            <b>{label}</b>
            <span>{key}</span>
          </div>
        ))}
      </div>

      {job.error ? <p className="error">{job.error}</p> : null}
      {error ? <p className="error">{error}</p> : null}

      <div className="workspace">
        <section className="panel">
          <div className="still-tabs">
            {(job.stills.length ? job.stills.map((still) => still.id) : ["f0"]).map((id) => (
              <button
                key={id}
                type="button"
                className={id === stillId ? "active" : ""}
                onClick={() => setStillId(id)}
              >
                {id}
              </button>
            ))}
          </div>
          <div style={{ marginTop: 12 }}>
            <StillCanvas
              productId={job.brief.product_id}
              params={params}
              frame={frame}
              durationSec={job.brief.duration_sec}
              aspect={job.brief.aspect}
            />
          </div>
          <p className="muted" style={{ marginTop: 10 }}>
            Live WebGPU preview. Play the shot, drag to orbit, and change FilmParams while the
            frame is moving. A compute pass bakes the surface look before each shaded frame.
          </p>
          <div className="actions" style={{ marginTop: 16 }}>
            <button
              className="primary"
              type="button"
              disabled={busy || locked || job.status === "failed"}
              onClick={() => void persistParams(params)}
            >
              {busy ? "Checking gates…" : "Save look and re-verify"}
            </button>
            <button
              className="primary"
              type="button"
              disabled={busy || locked || job.status !== "preview"}
              onClick={() => void decide("approve")}
            >
              Approve and render farm
            </button>
            <button
              className="danger"
              type="button"
              disabled={busy || locked}
              onClick={() => void decide("reject")}
            >
              Reject
            </button>
            <Link className="ghost" href={`/audit/${job.id}`}>
              Open audit
            </Link>
          </div>
        </section>

        <aside className="panel">
          <h2>FilmParams</h2>
          {EDITABLE.map((name) => {
            const spec = PARAM_LIMITS[name];
            return (
              <label key={name} className="slider">
                <span>{name}</span>
                <span className="mono">{params[name].toFixed(3)}</span>
                <input
                  type="range"
                  min={spec.min}
                  max={spec.max}
                  step={(spec.max - spec.min) / 100}
                  value={params[name]}
                  disabled={locked}
                  onChange={(event) =>
                    setParams({ ...params, [name]: Number(event.target.value) })
                  }
                />
              </label>
            );
          })}
          <h3>Verifier</h3>
          <p className={job.verifier?.clean ? "muted" : "error"}>
            {job.verifier?.clean
              ? `CLEAN · ${job.verifier.frames} frames`
              : job.verifier?.first_defect?.detail ?? "No report"}
          </p>
          <h3>Policy</h3>
          {job.policy?.findings.length ? (
            <ul>
              {job.policy.findings.map((finding) => (
                <li key={finding.rule}>
                  {finding.rule}: {finding.detail}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{job.policy?.passed ? "All brand gates passed." : "No report"}</p>
          )}
        </aside>
      </div>

      {job.farm ? (
        <section className="panel" style={{ marginTop: 18 }}>
          <h2>Farm</h2>
          <p className="muted">
            {job.farm.frame_count} frames at {job.farm.fps} fps · assembly {job.farm.assembly_digest}
          </p>
          <table className="table">
            <thead>
              <tr>
                <th>Worker</th>
                <th>Range</th>
                <th>Frames</th>
                <th>Digest</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {job.farm.workers.map((worker) => (
                <tr key={worker.id}>
                  <td>{worker.id}</td>
                  <td>{worker.range}</td>
                  <td>{worker.frames}</td>
                  <td className="mono">{worker.digest}</td>
                  <td>{worker.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      <section className="panel" style={{ marginTop: 18 }}>
        <h2>Blood source</h2>
        <pre>{job.agent?.blood_source}</pre>
      </section>
    </main>
  );
}
