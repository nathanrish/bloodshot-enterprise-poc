import assert from "node:assert/strict";
import test from "node:test";
import { authorFilm } from "../lib/agent";
import { evaluatePolicy } from "../lib/policy";
import { renderStill } from "../lib/renderer";
import { approveJob, createJob, updateParams } from "../lib/orchestrator";
import { verifyFilm } from "../lib/verify";

const brief = {
  product_id: "bottle-001" as const,
  intent: "Matte black ceramic bottle on wooden table, slow orbit, soft studio lighting",
  duration_sec: 5,
  aspect: "16:9" as const,
  brand_kit: "default-v1",
  must_have: ["logo", "product"],
  constraints: { max_loudness_lufs: -14, no_flash: true },
};

test("agent authors FilmParams and Blood source from a brief", () => {
  const output = authorFilm(brief);
  assert.match(output.blood_source, /namespace bloodshot/);
  assert.match(output.blood_source, /FilmParams/);
  assert.equal(output.suggested_stills.length, 3);
  assert.ok(output.film_params.logo_opacity > 0.8);
});

test("verifier returns CLEAN for a well-formed film", () => {
  const agent = authorFilm(brief);
  const report = verifyFilm(brief, agent, agent.film_params);
  assert.equal(report.clean, true);
  assert.equal(report.first_defect, null);
});

test("policy fails closed when verification fails", () => {
  const agent = authorFilm(brief);
  const broken = { ...agent, blood_source: "not a film" };
  const verifier = verifyFilm(brief, broken, agent.film_params);
  const policy = evaluatePolicy(brief, agent.film_params, verifier);
  assert.equal(verifier.clean, false);
  assert.equal(policy.passed, false);
});

test("renderer is deterministic for the same params and frame", () => {
  const agent = authorFilm(brief);
  const a = renderStill({
    product_id: "bottle-001",
    params: agent.film_params,
    frame: 30,
    duration_sec: 5,
    width: 80,
    height: 45,
  });
  const b = renderStill({
    product_id: "bottle-001",
    params: agent.film_params,
    frame: 30,
    duration_sec: 5,
    width: 80,
    height: 45,
  });
  assert.equal(a.digest, b.digest);
  const changed = renderStill({
    product_id: "bottle-001",
    params: { ...agent.film_params, glaze: 0.7 },
    frame: 30,
    duration_sec: 5,
    width: 80,
    height: 45,
  });
  assert.notEqual(a.digest, changed.digest);
});

test("pipeline reaches preview, accepts a look tweak, and delivers after approval", () => {
  const job = createJob({ ...brief, job_id: "job_test_pipeline" });
  assert.equal(job.status, "preview");
  assert.equal(job.verifier?.clean, true);
  const tweaked = updateParams(job.id, { glaze: 0.4, key_width: 4.8 });
  assert.equal(tweaked.status, "preview");
  const delivered = approveJob(job.id, "qa-reviewer");
  assert.equal(delivered.status, "delivered");
  assert.equal(delivered.farm?.matched, true);
  assert.equal(delivered.provenance?.approver, "qa-reviewer");
  assert.ok(delivered.audit.length >= 6);
});
