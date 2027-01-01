# Implementation Plan

## Phase 0 – Scaffolding
- [x] Monorepo layout
- [x] Architecture document
- [x] Service skeletons
- [x] docker-compose for local control plane
- [x] CI skeleton

## Phase 1 – Local Agent → Verify Loop
- [x] Agent service that accepts a brief and emits Bloodshot-style source with `FilmParams`.
- [x] Verifier that returns structured CLEAN / defect JSON.
- [x] Portal + API to drive the loop.
- Success: brief → CLEAN verifier report.

## Phase 2 – Still Preview + Parameter Iteration
- [x] Deterministic still renderer driven by `FilmParams`.
- [x] Portal page that shows stills and lets a user change parameters.
- Success: non-technical user changes glaze/lighting and sees a new still immediately.

## Phase 3 – Minimal Farm
- [x] Four workers render independent frame shards and return matching digests.
- Success: approve → farm assembly digest.

## Phase 4 – Approval, Audit, Policy
- [x] Approval step.
- [x] Immutable audit log.
- [x] Brand-kit template and fail-closed policy.

## Native Bloodshot follow-on
The hosted prototype uses a CPU preview renderer that honors the same parameter contract. Pinning the Bloodshot CLI and swapping the preview path for `bloodshot verify` / `--still` remains the path to native frames on a render host.
