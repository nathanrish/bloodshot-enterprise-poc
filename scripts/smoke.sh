#!/usr/bin/env bash
# Quick local smoke test placeholder
set -euo pipefail

echo "Bloodshot Enterprise POC – local smoke check"
echo "1. Ensure docker-compose is valid"
docker compose -f ../infra/docker-compose.yml config >/dev/null
echo "docker-compose OK"
echo "2. Next: implement agent → verify loop (see docs/IMPLEMENTATION_PLAN.md)"
