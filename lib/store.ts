import type { Job } from "./types";

const globalStore = globalThis as typeof globalThis & {
  __bloodshotJobs?: Map<string, Job>;
};

function jobs(): Map<string, Job> {
  if (!globalStore.__bloodshotJobs) {
    globalStore.__bloodshotJobs = new Map();
  }
  return globalStore.__bloodshotJobs;
}

export function saveJob(job: Job): Job {
  jobs().set(job.id, job);
  return job;
}

export function getJob(id: string): Job | undefined {
  return jobs().get(id);
}

export function listJobs(): Job[] {
  return [...jobs().values()].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}
