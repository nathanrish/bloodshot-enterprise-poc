"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readLocalJobs, writeLocalJob } from "@/lib/client-store";
import type { Job } from "@/lib/types";

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const response = await fetch("/api/jobs", { cache: "no-store" });
      const data = (await response.json()) as { jobs: Job[] };
      const merged = new Map<string, Job>();
      for (const job of [...readLocalJobs(), ...data.jobs]) merged.set(job.id, job);
      const list = [...merged.values()].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
      list.forEach(writeLocalJob);
      if (!cancelled) setJobs(list);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="page">
      <p className="kicker">Control plane</p>
      <h1>Jobs</h1>
      <p className="lede">Open a job to review stills, change look parameters, approve, or inspect provenance.</p>
      <div className="job-grid" style={{ marginTop: 24 }}>
        {jobs.map((job) => (
          <Link key={job.id} href={`/jobs/${job.id}`} className="job-card">
            <div className="chip-row">
              <span className={`status ${job.status}`}>{job.status}</span>
              <span className="chip">{job.brief.product_id}</span>
              <span className="chip">{job.brief.aspect}</span>
            </div>
            <h2 style={{ marginTop: 12 }}>{job.brief.intent}</h2>
            <p className="muted mono">{job.id}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
