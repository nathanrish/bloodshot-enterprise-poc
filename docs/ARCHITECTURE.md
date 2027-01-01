# Architecture

## Design Principles
1. **Determinism first** — every pixel and sample is a pure function of the film binary + parameters + timestamp.
2. **Agent-native** — the Bloodshot `SKILL.md` is a first-class citizen; agents iterate via verifier feedback and `--set`.
3. **Fail closed** — CPU verification and brand policy must pass before any expensive render.
4. **Tiny artifacts** — film binaries are content-addressed and ~5 MB; farm workers pull only what they need.
5. **Full provenance** — every output is traceable to brief, agent version, binary hash, parameters, and approver.

## Component Diagram

```mermaid
flowchart TB
    subgraph Experience
        Portal[Brand Portal]
        API[API Gateway + SSO]
    end

    subgraph Control
        Orchestrator[Job Orchestrator]
        Agent[Agent Service]
        Policy[Policy Engine]
        Audit[Audit Log]
    end

    subgraph Compute
        Build[Build & Verify]
        Farm[Deterministic Render Farm]
        Preview[Still / Preview Service]
    end

    subgraph Data
        Templates[Template & Brand Kit Store]
        Binaries[Film Binary Registry]
        Outputs[Output DAM]
    end

    Portal --> API --> Orchestrator
    Orchestrator --> Agent
    Orchestrator --> Policy
    Orchestrator --> Build
    Build --> Farm
    Farm --> Outputs
    Agent --> Templates
    Build --> Binaries
    Orchestrator --> Audit
    Preview --> Portal
```

## Data Flow (Happy Path)
1. User submits structured brief (product ID, duration, aspect ratios, brand kit, intent).
2. Orchestrator creates job and calls Agent Service.
3. Agent loads Bloodshot skill + templates, emits `.blood` file with `FilmParams`.
4. Build service compiles and runs Bloodshot CPU verifier.
5. Policy engine checks brand rules, loudness, flash safety, legal text.
6. On success, Preview service renders key stills; user/agent iterates with parameter overrides.
7. On approval, Orchestrator shards frame ranges to the farm.
8. Workers render independently, return frames + digests; final assembly + audio mix.
9. Outputs land in DAM with full audit record.

## Technology Choices (POC)
| Concern              | Choice                          | Notes |
|----------------------|---------------------------------|-------|
| Orchestration        | Temporal or Prefect             | Durable workflows, retries |
| Agent runtime        | OpenCode / Claude Code style    | Tool use against Bloodshot skill |
| Build / Verify       | Containerized Bloodshot CLI     | Pin toolchain exactly |
| Farm                 | K8s / ECS + Bloodshot farm tools| Content-addressed binary sync |
| Storage              | S3-compatible + Postgres        | Binaries, parameters, audit |
| Portal               | Next.js                         | Request, still review, approve |
| Auth                 | SSO (OIDC) + RBAC               | Tenant isolation |

## Security & Governance
- Sandboxed agent and build containers.
- Film binaries are content-addressed; no mutable shared state.
- Policy failures block promotion.
- Immutable audit log of every job transition.
- Brand kits versioned and tenant-scoped.
