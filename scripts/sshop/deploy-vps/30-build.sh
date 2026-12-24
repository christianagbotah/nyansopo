#!/bin/bash
# 30-build.sh — production build (long; run via nohup)
set -e
export PATH=/usr/local/bin:$PATH
cd /home/lightworld/webapps/nyansapo
export DATABASE_URL="postgresql://nyansapo:__PG_APP__@127.0.0.1:55470/nyansapo?schema=public"
export CONTROL_DATABASE_URL="postgresql://nyansapo:__PG_APP__@127.0.0.1:55470/nyansapo_control?schema=public"
export PUBLIC_APP_BASE_URL="https://nyansapo.lightworldtech.com"
export NEXT_TELEMETRY_DISABLED=1
# Regenerate BOTH clients before building: engines are per-machine artifacts
# (bun's standalone runtime and next build's node workers need different
# rhel openssl targets — both are declared in binaryTargets) — the generate
# emits them locally regardless of what git carried in.
bunx --bun prisma generate --schema prisma/schema.prisma
bunx --bun prisma generate --schema prisma/control.prisma
# Demo mode is BAKE-TIME (NEXT_PUBLIC_* is inlined into the client bundle):
# the deployment root carries an untracked .env.production with
# NEXT_PUBLIC_DEMO_MODE=1 — this deployment IS the public demo app
# (nyansapo.lightworldtech.com), so the client login advertises the demo
# accounts. Tenant subdomains and nyansapoadmin (the platform console) hide
# all demo affordances in code regardless of this flag. If this box ever
# hosts real schools on the main host, delete that file and rebuild.
bun run build
echo "30-BUILD-DONE"
