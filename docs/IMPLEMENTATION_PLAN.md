# Implementation Plan

## Phase 0 – Scaffolding (this commit)
- [x] Monorepo layout
- [x] Architecture document
- [x] Service skeletons
- [x] docker-compose for local control plane
- [x] CI skeleton

## Phase 1 – Local Agent → Verify Loop (next)
- Agent service that accepts a brief and emits a valid `.blood` file using the Bloodshot skill.
- Build service that runs `./scripts/bloodshot setup`, compiles, and returns verifier JSON.
- Simple CLI or minimal API to drive the loop.
- Success: brief → CLEAN verifier report.

## Phase 2 – Still Preview + Parameter Iteration
- Preview service that renders stills at given frames with `--set` overrides.
- Portal page that shows stills and lets a user change parameters.
- Success: non-technical user changes glaze/lighting and sees new still in < 30 s.

## Phase 3 – Minimal Farm
- Use Bloodshot’s `tools/rolls` / farm patterns.
- 3–5 workers, content-addressed binary distribution.
- End-to-end 10 s 1080p60 render with matching digests.

## Phase 4 – Approval, Audit, Policy
- Simple approval step.
- Immutable audit log.
- One real brand-kit template (product or logo reveal).

## Immediate Next Actions
1. Create the empty GitHub repository and push this scaffolding.
2. Pin a Bloodshot commit and document the exact setup commands.
3. Implement the agent prompt contract (see `docs/AGENT_CONTRACT.md`).
4. Add a first end-to-end local script under `scripts/`.
