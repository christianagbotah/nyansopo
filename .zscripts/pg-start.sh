#!/bin/bash
# Thin delegate to the canonical self-healing launcher
# (scripts/pg/start-postgres.sh). Kept as a stable path for the safety-net
# and watchdog callers; the implementation lives in exactly one place now.
#
# Contract (unchanged): prints "UP: postgresql://nyansapo@127.0.0.1:5433/nyansapo"
# and exits 0 on success; prints "DOWN" and exits 1 otherwise.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
exec bash "$ROOT/scripts/pg/start-postgres.sh" "$@"
