import { agentVersion, authorFilm } from "./agent";
import { clampParams } from "./brand";
import { renderFarm } from "./farm";
import { hashObject, newId } from "./hash";
import { evaluatePolicy } from "./policy";
import { canvasSize, renderStill } from "./renderer";
import { getJob, saveJob } from "./store";
import type {
  AuditEvent,
  Brief,
  FilmParams,
  Job,
  JobStatus,
  ProductId,
} from "./types";
import { PRODUCTS } from "./types";
import { verifyFilm } from "./verify";

function now(): string {
  return new Date().toISOString();
}

function audit(job: Job, actor: string, action: string, detail: string): AuditEvent {
  const event: AuditEvent = {
    at: now(),
    actor,
    action,
    detail,
    hash: hashObject({ id: job.id, action, detail, at: Date.now(), prev: job.audit.at(-1)?.hash ?? "genesis" }),
  };
  job.audit.push(event);
  return event;
}

function stamp(job: Job, status: JobStatus): Job {
  job.status = status;
  job.updated_at = now();
  return saveJob(job);
}

export function normalizeBrief(input: Partial<Brief>): Brief {
  const product = (input.product_id && PRODUCTS[input.product_id as ProductId]
    ? input.product_id
    : "bottle-001") as ProductId;
  const aspect = input.aspect === "9:16" || input.aspect === "1:1" ? input.aspect : "16:9";
  const duration = Number(input.duration_sec);
  return {
    job_id: input.job_id,
    product_id: product,
    intent:
      typeof input.intent === "string" && input.intent.trim()
        ? input.intent.trim().slice(0, 400)
        : PRODUCTS[product].blurb,
    duration_sec: Number.isFinite(duration) ? Math.min(15, Math.max(1, duration)) : 5,
    aspect,
    brand_kit: input.brand_kit?.trim() || "default-v1",
    must_have: Array.isArray(input.must_have)
      ? input.must_have.map(String).slice(0, 8)
      : ["logo", "product"],
    constraints: {
      max_loudness_lufs: Number(input.constraints?.max_loudness_lufs ?? -14),
      no_flash: input.constraints?.no_flash !== false,
    },
  };
}

function stillsFor(job: Job) {
  if (!job.params || !job.agent) return [];
  const { width, height } = canvasSize(job.brief.aspect, 160);
  return job.agent.suggested_stills.map((id) => {
    const frame = Number(id.replace(/^f/, "")) || 0;
    const still = renderStill({
      product_id: job.brief.product_id,
      params: job.params!,
      frame,
      duration_sec: job.brief.duration_sec,
      width,
      height,
    });
    return { id, frame, digest: still.digest };
  });
}

function refreshProvenance(job: Job) {
  job.provenance = {
    brief_hash: hashObject(job.brief),
    agent_version: agentVersion(),
    binary_hash: hashObject({
      source: job.agent?.blood_source ?? "",
      params: job.params,
    }),
    params_hash: hashObject(job.params),
    brand_kit: job.brief.brand_kit,
    approver: job.provenance?.approver ?? null,
    renderer: "poc-deterministic-preview-0.1",
  };
}

export function createJob(raw: Partial<Brief>): Job {
  const brief = normalizeBrief(raw);
  const id = brief.job_id?.trim() || newId("job");
  brief.job_id = id;
  const created = now();
  const job: Job = {
    id,
    created_at: created,
    updated_at: created,
    status: "submitted",
    brief,
    agent: null,
    params: null,
    verifier: null,
    policy: null,
    stills: [],
    farm: null,
    audit: [],
    provenance: null,
    error: null,
  };
  audit(job, "portal", "brief.received", `Accepted brief for ${brief.product_id}.`);
  saveJob(job);
  return runToPreview(job);
}

export function runToPreview(job: Job): Job {
  stamp(job, "authoring");
  job.agent = authorFilm(job.brief);
  job.params = job.agent.film_params;
  audit(job, "agent", "film.authored", job.agent.notes);

  stamp(job, "verifying");
  job.verifier = verifyFilm(job.brief, job.agent, job.params);
  audit(
    job,
    "build",
    job.verifier.clean ? "verify.clean" : "verify.failed",
    job.verifier.clean
      ? `CLEAN across ${job.verifier.frames} frames.`
      : job.verifier.first_defect?.detail ?? "Verifier failed.",
  );
  if (!job.verifier.clean) {
    job.error = job.verifier.first_defect?.detail ?? "Verification failed.";
    refreshProvenance(job);
    return stamp(job, "failed");
  }

  stamp(job, "policy");
  job.policy = evaluatePolicy(job.brief, job.params, job.verifier);
  audit(
    job,
    "policy",
    job.policy.passed ? "policy.passed" : "policy.blocked",
    job.policy.passed
      ? "Brand, loudness, and flash gates passed."
      : job.policy.findings.find((item) => item.severity === "block")?.detail ?? "Policy blocked.",
  );
  if (!job.policy.passed) {
    job.error =
      job.policy.findings.find((item) => item.severity === "block")?.detail ?? "Policy blocked.";
    refreshProvenance(job);
    return stamp(job, "failed");
  }

  job.stills = stillsFor(job);
  job.error = null;
  refreshProvenance(job);
  audit(job, "preview", "stills.ready", `Rendered ${job.stills.length} key stills.`);
  return stamp(job, "preview");
}

function requireJob(id: string, fallback?: Job): Job {
  const existing = getJob(id) ?? fallback;
  if (!existing) {
    throw new Error(`Unknown job ${id}`);
  }
  if (!getJob(id) && fallback) saveJob(fallback);
  return existing;
}

export function updateParams(id: string, patch: Partial<FilmParams>, fallback?: Job): Job {
  const job = requireJob(id, fallback);
  if (!job.params || !job.agent) throw new Error("Job has no film parameters yet.");
  if (job.status === "delivered" || job.status === "approved" || job.status === "farm") {
    throw new Error("Approved jobs cannot change look parameters.");
  }
  job.params = clampParams({ ...job.params, ...patch });
  job.agent = { ...job.agent, film_params: job.params };
  stamp(job, "iterating");
  job.verifier = verifyFilm(job.brief, job.agent, job.params);
  job.policy = evaluatePolicy(job.brief, job.params, job.verifier);
  if (!job.verifier.clean || !job.policy.passed) {
    job.error =
      job.verifier.first_defect?.detail ??
      job.policy.findings.find((item) => item.severity === "block")?.detail ??
      "Iteration failed the gates.";
    audit(job, "preview", "params.blocked", job.error);
    refreshProvenance(job);
    return stamp(job, "failed");
  }
  job.stills = stillsFor(job);
  job.error = null;
  refreshProvenance(job);
  audit(job, "preview", "params.updated", `Updated look parameters; stills re-rendered.`);
  return stamp(job, "preview");
}

export function approveJob(id: string, approver: string, fallback?: Job): Job {
  const job = requireJob(id, fallback);
  if (job.status !== "preview" && job.status !== "iterating") {
    throw new Error("Only a previewed job can be approved.");
  }
  if (!job.verifier?.clean || !job.policy?.passed) {
    throw new Error("Fail closed: verify and policy must pass before approval.");
  }
  stamp(job, "approved");
  if (job.provenance) job.provenance.approver = approver || "brand-reviewer";
  audit(job, approver || "brand-reviewer", "job.approved", "Stills approved for farm render.");

  stamp(job, "farm");
  job.farm = renderFarm(job.brief, job.params!);
  audit(
    job,
    "farm",
    job.farm.matched ? "farm.matched" : "farm.mismatch",
    `Assembled ${job.farm.frame_count} frames; digest ${job.farm.assembly_digest}.`,
  );
  refreshProvenance(job);
  return stamp(job, job.farm.matched ? "delivered" : "failed");
}

export function rejectJob(id: string, reason: string, fallback?: Job): Job {
  const job = requireJob(id, fallback);
  job.error = reason || "Rejected in review.";
  audit(job, "brand-reviewer", "job.rejected", job.error);
  return stamp(job, "rejected");
}

export function restoreJob(job: Job): Job {
  saveJob(job);
  return job;
}

export function seedDemoJobs(): Job[] {
  const existing = getJob("job_celadon_demo");
  if (existing) return [existing, getJob("job_bottle_demo")!].filter(Boolean);
  const celadon = createJob({
    job_id: "job_celadon_demo",
    product_id: "cup-celadon",
    intent: "Celadon ceramic cup on a wooden table, slow orbit, soft studio lighting",
    duration_sec: 4,
    aspect: "16:9",
    brand_kit: "default-v1",
    must_have: ["logo", "product"],
    constraints: { max_loudness_lufs: -14, no_flash: true },
  });
  const bottle = createJob({
    job_id: "job_bottle_demo",
    product_id: "bottle-001",
    intent: "Matte black ceramic bottle on wooden table, slow orbit, soft studio lighting",
    duration_sec: 5,
    aspect: "16:9",
    brand_kit: "default-v1",
    must_have: ["logo", "product"],
    constraints: { max_loudness_lufs: -14, no_flash: true },
  });
  return [celadon, bottle];
}
