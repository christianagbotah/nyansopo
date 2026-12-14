#!/bin/sh
# ── Nyansapo container entrypoint ──────────────────────────────────────────
# Brings every database (control, main, template, all tenants) up to the
# current schema BEFORE the server accepts traffic, then execs the server.
# Safe to re-run on every boot: the runner is idempotent, baseline-resolves
# pre-migration databases and deploys forward.
set -e

echo "[nyansapo] applying migrations to all databases..."
node /app/scripts/migrate-all.mjs

echo "[nyansapo] migrations complete — starting server"
exec "$@"
