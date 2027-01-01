# Orchestrator

Implemented in `lib/orchestrator.ts`.

Drives the job state machine:
1. receive brief
2. call agent
3. call build/verify
4. call policy
5. still iteration
6. approve
7. farm render
8. deliver + audit
