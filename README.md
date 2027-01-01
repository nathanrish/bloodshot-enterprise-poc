# Bloodshot Enterprise POC

Working prototype of an enterprise control plane for agent-driven, deterministic film production using [Bloodshot](https://github.com/anomalyco/bloodshot).

## What this prototype does

A brand reviewer can:

1. Submit a structured brief (product, intent, duration, aspect, brand kit).
2. Let the agent emit Bloodshot-style source and `FilmParams`.
3. Fail closed on verification and brand policy.
4. Review deterministic key stills and change glaze, lighting, and camera.
5. Approve the look, run a four-worker farm, and inspect the audit trail.

The portal preview uses Three.js with a WebGPU renderer and TSL node materials. The homepage and job pages play the shot live: orbit, dolly, scrub, and FilmParams updates. On WebGPU, a compute pass bakes the surface look and a bloom pipeline finishes the frame. The server still hashes deterministic farm digests. Film source, parameter contracts, policy gates, and provenance follow the architecture in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). Native Bloodshot compile/render stays a local or farm concern; this prototype proves the control plane.

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Demo jobs:

- `/jobs/job_celadon_demo`
- `/jobs/job_bottle_demo`

```bash
npm test
npm run build
```

## Hosted prototype

The production portal is a Next.js app. Job state is held in the serverless instance and mirrored in the browser so a review session survives instance hops. Deploy with Vercel from the repository root.

## Repository layout

```
.
├── app/                   # Portal pages and API routes
├── components/            # Brief form, still review, job workspace
├── lib/                   # Agent, verifier, policy, renderer, farm, audit
├── docs/                  # Architecture, data model, agent contracts
├── services/              # Service notes for the original control-plane split
├── templates/             # Brand kits
├── tests/                 # Pipeline tests
└── infra/                 # Local container compose
```

## License

MIT (scaffolding and prototype). Bloodshot itself is MIT.
