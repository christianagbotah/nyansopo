#!/bin/bash
# ── Wave 111/112 · SaaS data-plane bootstrap (recycle-proof) ────────────────
# Idempotent: safe on every safety-net cycle. Ensures the three databases the
# database-per-school architecture depends on exist and are usable:
#
#   nyansapo_control  — plans (with their module allowlists), tenants, the
#                       email→tenant login index   (seed-control.ts)
#   nyansapo_template — schema clone source for instant tenant provisioning
#                       (created + schema-pushed here so the FIRST signup
#                       never waits on a cold push)
#   nyansapo_t_<slug> — customer databases (created on demand by provision)
#
# Contract: prints "CONTROL: ok" and exits 0 on success; "CONTROL: fail
# <reason>" and exits 1 otherwise. The safety-net turns this into CONTROL=ok.
set -u

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT" || exit 1

PG_URL_BASE="${PG_URL_BASE:-postgresql://nyansapo@127.0.0.1:5433}"
export PG_URL_BASE

# 1. control plane: create DB + push schema + seed plan/module matrix + demo row
if ! bun prisma/seed-control.ts > /tmp/init-control.log 2>&1; then
  echo "CONTROL: fail seed"
  tail -5 /tmp/init-control.log
  exit 1
fi

# 2. template database: create if absent + push the 187-model tenant schema
TEMPLATE_EXISTS="$(DATABASE_URL="$PG_URL_BASE/postgres" node -e '
const {PrismaClient}=require("@prisma/client");
const p=new PrismaClient({datasources:{db:{url:process.env.DATABASE_URL}}});
p.$queryRawUnsafe("SELECT 1 FROM pg_database WHERE datname=$1", "nyansapo_template")
  .then(r=>{console.log(r.length);return p.$disconnect()})
  .catch(()=>{console.log(0)});
' 2>/dev/null || echo 0)"
if [ "$TEMPLATE_EXISTS" = "0" ]; then
  DATABASE_URL="$PG_URL_BASE/postgres" node -e '
const {PrismaClient}=require("@prisma/client");
const p=new PrismaClient({datasources:{db:{url:process.env.DATABASE_URL}}});
p.$executeRawUnsafe("CREATE DATABASE \"nyansapo_template\"")
  .then(()=>p.$disconnect())
  .catch(()=>{});
' 2>/dev/null
fi
if ! DATABASE_URL="$PG_URL_BASE/nyansapo_template?schema=public" bunx prisma db push --skip-generate --accept-data-loss >> /tmp/init-control.log 2>&1; then
  echo "CONTROL: fail template-push"
  tail -5 /tmp/init-control.log
  exit 1
fi

# 3. verify the control plane actually answers
CHECK="$(DATABASE_URL="$PG_URL_BASE/nyansapo_control?schema=public" CONTROL_DATABASE_URL="$PG_URL_BASE/nyansapo_control?schema=public" node -e '
const {PrismaClient}=require("./src/generated/control");
const p=new PrismaClient({datasources:{db:{url:process.env.CONTROL_DATABASE_URL}}});
Promise.all([p.plan.count(), p.tenant.count()])
  .then(([plans,tenants])=>{console.log("plans="+plans+" tenants="+tenants);return p.$disconnect()})
  .catch(e=>{console.log("ERR");process.exit(0)});
' 2>/dev/null || echo "ERR")"
case "$CHECK" in
  plans=*) echo "CONTROL: ok ($CHECK, template ready)"; exit 0 ;;
  *) echo "CONTROL: fail verify"; tail -5 /tmp/init-control.log; exit 1 ;;
esac
