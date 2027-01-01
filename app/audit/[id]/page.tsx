"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchJob } from "@/lib/client-store";
import type { Job } from "@/lib/types";

export default function AuditPage({ params }: { params: Promise<{ id: string }> }) {
  const [job, setJob] = useState<Job | null>(null);
  const [id, setId] = useState<string>("");

  useEffect(() => {
    void params.then(({ id: jobId }) => {
      setId(jobId);
      void fetchJob(jobId).then(setJob);
    });
  }, [params]);

  if (!job) {
    return (
      <main className="page">
        <p className="muted">Loading provenance…</p>
      </main>
    );
  }

  return (
    <main className="page">
      <p className="kicker">Provenance</p>
      <h1>Audit {id}</h1>
      <p className="lede">
        Every output is traceable to the brief, agent version, binary hash, parameters, and approver.
      </p>
      <section className="panel" style={{ marginTop: 20 }}>
        <h2>Record</h2>
        <table className="table">
          <tbody>
            <tr>
              <th>Brief hash</th>
              <td className="mono">{job.provenance?.brief_hash}</td>
            </tr>
            <tr>
              <th>Agent</th>
              <td className="mono">{job.provenance?.agent_version}</td>
            </tr>
            <tr>
              <th>Binary hash</th>
              <td className="mono">{job.provenance?.binary_hash}</td>
            </tr>
            <tr>
              <th>Params hash</th>
              <td className="mono">{job.provenance?.params_hash}</td>
            </tr>
            <tr>
              <th>Brand kit</th>
              <td>{job.provenance?.brand_kit}</td>
            </tr>
            <tr>
              <th>Approver</th>
              <td>{job.provenance?.approver ?? "Pending"}</td>
            </tr>
            <tr>
              <th>Renderer</th>
              <td>{job.provenance?.renderer}</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section className="panel" style={{ marginTop: 18 }}>
        <h2>Events</h2>
        {job.audit.map((event) => (
          <div className="audit-item" key={`${event.hash}-${event.at}`}>
            <span className="mono muted">{event.at}</span>
            <span>
              {event.actor} · {event.action}
            </span>
            <span>
              {event.detail}
              <div className="mono muted">{event.hash}</div>
            </span>
          </div>
        ))}
      </section>
      <p className="footer-note">
        <Link href={`/jobs/${job.id}`}>Back to job</Link>
      </p>
    </main>
  );
}
