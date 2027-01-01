import type { Job } from "./types";

const KEY = "bloodshot.poc.jobs.v1";

export function readLocalJobs(): Job[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Job[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalJob(job: Job) {
  const jobs = readLocalJobs().filter((item) => item.id !== job.id);
  jobs.unshift(job);
  window.localStorage.setItem(KEY, JSON.stringify(jobs.slice(0, 40)));
}

export function readLocalJob(id: string): Job | undefined {
  return readLocalJobs().find((job) => job.id === id);
}

export async function fetchJob(id: string): Promise<Job | null> {
  const response = await fetch(`/api/jobs/${id}`, { cache: "no-store" });
  if (response.ok) {
    const data = (await response.json()) as { job: Job };
    writeLocalJob(data.job);
    return data.job;
  }
  const local = readLocalJob(id);
  if (!local) return null;
  const restore = await fetch("/api/jobs/restore", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ job: local }),
  });
  if (!restore.ok) return local;
  const data = (await restore.json()) as { job: Job };
  writeLocalJob(data.job);
  return data.job;
}
