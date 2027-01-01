# Orchestrator

Drives the job state machine:
1. receive brief
2. call agent
3. call build/verify
4. call policy
5. optional still iteration
6. approve
7. farm render
8. deliver + audit

Temporal or simple state machine for the POC.
