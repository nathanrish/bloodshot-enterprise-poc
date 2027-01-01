# Bloodshot Enterprise POC

Enterprise-grade proof-of-concept architecture and scaffolding for agent-driven, deterministic film production using [Bloodshot](https://github.com/anomalyco/bloodshot) (from the OpenCode / Anomaly team).

## Goals
- Turn a structured brief into a governed, reproducible short film or product visualization.
- Leverage Bloodshot’s pure-function model (`t_ns → Frame`), tiny binaries (~5 MB), independent deterministic frames, CPU verifier, and agent skill.
- Provide the control plane, policy gates, audit trail, and render farm patterns needed for enterprise use.

## Status
Architecture + scaffolding (option 1). Ready for local development and incremental implementation of the local working POC.

## Quick Start
```bash
# Clone and enter
git clone https://github.com/nathanrish/bloodshot-enterprise-poc.git
cd bloodshot-enterprise-poc

# Bring up the local control plane (after filling in secrets)
docker compose -f infra/docker-compose.yml up
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full design and [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) for the next steps.

## Repository Layout
```
.
├── docs/                  # Architecture, data model, agent contracts
├── services/
│   ├── agent/             # Agent service (OpenCode / Claude style)
│   ├── build/             # Bloodshot build + verify wrapper
│   ├── orchestrator/      # Job workflow (Temporal-compatible)
│   └── portal/            # Request + approval UI scaffold
├── infra/                 # docker-compose, k8s sketches
├── templates/             # Brand kits and example FilmParams
├── scripts/               # Helper scripts
└── .github/workflows/     # CI skeleton
```

## License
MIT (scaffolding). Bloodshot itself is MIT.
