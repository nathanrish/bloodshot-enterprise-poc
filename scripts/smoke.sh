#!/usr/bin/env bash
# Local smoke check for the working prototype
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "Bloodshot Enterprise POC – smoke check"
echo "1. Typecheck"
npx tsc --noEmit
echo "2. Pipeline tests"
npm test
echo "3. Health endpoint needs a running server; start with npm run dev"
echo "smoke OK"
