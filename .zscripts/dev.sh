#!/bin/bash

set -euo pipefail

# 获取脚本所在目录（.zscripts）
# 使用 $0 获取脚本路径（与 build.sh 保持一致）
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

log_step_start() {
        local step_name="$1"
        echo "=========================================="
        echo "[$(date '+%Y-%m-%d %H:%M:%S')] Starting: $step_name"
        echo "=========================================="
        export STEP_START_TIME
        STEP_START_TIME=$(date +%s)
}

log_step_end() {
        local step_name="${1:-Unknown step}"
        local end_time
        end_time=$(date +%s)
        local duration=$((end_time - STEP_START_TIME))
        echo "=========================================="
        echo "[$(date '+%Y-%m-%d %H:%M:%S')] Completed: $step_name"
        echo "[LOG] Step: $step_name | Duration: ${duration}s"
        echo "=========================================="
        echo ""
}

start_mini_services() {
        local mini_services_dir="$PROJECT_DIR/mini-services"
        local started_count=0

        log_step_start "Starting mini-services"
        if [ ! -d "$mini_services_dir" ]; then
                echo "Mini-services directory not found, skipping..."
                log_step_end "Starting mini-services"
                return 0
        fi

        echo "Found mini-services directory, scanning for sub-services..."

        for service_dir in "$mini_services_dir"/*; do
                if [ ! -d "$service_dir" ]; then
                        continue
                fi

                local service_name
                service_name=$(basename "$service_dir")
                echo "Checking service: $service_name"

                if [ ! -f "$service_dir/package.json" ]; then
                        echo "[$service_name] No package.json found, skipping..."
                        continue
                fi

                if ! grep -q '"dev"' "$service_dir/package.json"; then
                        echo "[$service_name] No dev script found, skipping..."
                        continue
                fi

                echo "Starting $service_name in background..."
                (
                        cd "$service_dir"
                        echo "[$service_name] Installing dependencies..."
                        bun install
                        echo "[$service_name] Running bun run dev..."
                        exec bun run dev
                ) >"$PROJECT_DIR/.zscripts/mini-service-${service_name}.log" 2>&1 &

                local service_pid=$!
                echo "[$service_name] Started in background (PID: $service_pid)"
                echo "[$service_name] Log: $PROJECT_DIR/.zscripts/mini-service-${service_name}.log"
                disown "$service_pid" 2>/dev/null || true
                started_count=$((started_count + 1))
        done

        echo "Mini-services startup completed. Started $started_count service(s)."
        log_step_end "Starting mini-services"
}

wait_for_service() {
        local host="$1"
        local port="$2"
        local service_name="$3"
        local max_attempts="${4:-60}"
        local attempt=1

        echo "Waiting for $service_name to be ready on $host:$port..."

        while [ "$attempt" -le "$max_attempts" ]; do
                if curl -s --connect-timeout 2 --max-time 5 "http://$host:$port" >/dev/null 2>&1; then
                        echo "$service_name is ready!"
                        return 0
                fi

                echo "Attempt $attempt/$max_attempts: $service_name not ready yet, waiting..."
                sleep 1
                attempt=$((attempt + 1))
        done

        echo "ERROR: $service_name failed to start within $max_attempts seconds"
        return 1
}

cleanup() {
        if [ -n "${DEV_PID:-}" ] && kill -0 "$DEV_PID" >/dev/null 2>&1; then
                echo "Stopping Next.js dev server (PID: $DEV_PID)..."
                kill "$DEV_PID" >/dev/null 2>&1 || true
        fi
}

trap cleanup EXIT INT TERM

cd "$PROJECT_DIR"

if ! command -v bun >/dev/null 2>&1; then
        echo "ERROR: bun is not installed or not in PATH"
        exit 1
fi

log_step_start "Starting PostgreSQL"
echo "[PG] Starting embedded PostgreSQL 17..."
export DATABASE_URL="postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public"
# The launcher is self-healing (bootstraps a wiped cluster) and prints the
# authoritative "UP:" line — fail fast on DOWN instead of sailing past a dead
# database into a confusing first-page Prisma error.
if ! "$PROJECT_DIR/scripts/pg/start-postgres.sh" | grep -q '^UP:'; then
        echo "ERROR: PostgreSQL did not come up — aborting dev start"
        exit 1
fi
log_step_end "Starting PostgreSQL"

log_step_start "bun install"
echo "[BUN] Installing dependencies..."
bun install
log_step_end "bun install"

log_step_start "bun run db:push"
echo "[BUN] Setting up database..."
bun run db:push
log_step_end "bun run db:push"

log_step_start "Recycle recovery (data + control plane)"
# /start.sh (container init) runs THIS script on every boot, but until now the
# boot chain only ensured postgres + schema. A recycle that wipes the cluster
# booted the site with ZERO data, a dead control plane (/api/public/plans 500)
# and NO watchdog for up to 8 h until the safety-net cron ran. Close that
# window at the source: dev.sh is the one hook every recycle provably hits.
# Order mirrors safety-net.sh: snapshot restore first (real data), reseed
# chain only when no snapshot; control plane via the idempotent init-control.
# A FAILING data probe aborts recovery — never reseed on a glitch, because
# reseed-chain force-resets and would wipe real data.
(
  RECOVERY_SUMMARY=""
  PROBE="$(node -e 'const{PrismaClient}=require("@prisma/client");const p=new PrismaClient();p.school.count().then(c=>{console.log(c);return p.$disconnect()}).catch(()=>{console.log("ERR")})' 2>/dev/null || echo ERR)"
  case "$PROBE" in
    ERR|"")
      echo "RECOVERY: data probe failed — leaving DB untouched (8h cron will re-evaluate)"
      RECOVERY_SUMMARY="probe-failed(skipped)"
      ;;
    0)
      if [ -s "$PROJECT_DIR/backups/latest-cluster.tar.gz" ] && [ -f "$PROJECT_DIR/scripts/pg/restore-cluster.sh" ]; then
        echo "RECOVERY: cluster empty — restoring snapshot"
        if bash "$PROJECT_DIR/scripts/pg/restore-cluster.sh"; then
          RECOVERY_SUMMARY="restored-from-snapshot"
        else
          echo "RECOVERY: snapshot restore failed — falling back to reseed"
        fi
      fi
      if [ -z "$RECOVERY_SUMMARY" ]; then
        echo "RECOVERY: cluster empty — running reseed chain"
        if bash "$PROJECT_DIR/scripts/reseed-chain.sh"; then
          RECOVERY_SUMMARY="reseeded"
        else
          echo "RECOVERY: RESEED FAILED — booting with empty DB; 8h cron + watchdog will retry"
          RECOVERY_SUMMARY="reseed-failed"
        fi
      fi
      ;;
    *)
      echo "RECOVERY: data present (schools=$PROBE) — no restore needed"
      RECOVERY_SUMMARY="data-present"
      ;;
  esac
  echo "RECOVERY: control plane ensure (idempotent)..."
  if bash "$PROJECT_DIR/scripts/pg/init-control.sh"; then
    echo "RECOVERY: control ok"
  else
    echo "RECOVERY: control ensure FAILED — watchdog defense 3 will retry at runtime"
  fi
  echo "RECOVERY SUMMARY: $RECOVERY_SUMMARY"
) >>"$PROJECT_DIR/.zscripts/dev-recovery.log" 2>&1 || true
tail -1 "$PROJECT_DIR/.zscripts/dev-recovery.log" 2>/dev/null || true
log_step_end "Recycle recovery (data + control plane)"

log_step_start "Starting Next.js dev server"
echo "[BUN] Starting development server..."
bun run dev &
DEV_PID=$!
log_step_end "Starting Next.js dev server"

log_step_start "Waiting for Next.js dev server"
wait_for_service "localhost" "3000" "Next.js dev server"
log_step_end "Waiting for Next.js dev server"

log_step_start "Health check"
echo "[BUN] Performing health check..."
curl -fsS localhost:3000 >/dev/null
echo "[BUN] Health check passed"
log_step_end "Health check"

log_step_start "Dev-server watchdog"
# Start the persistent watchdog LOOP (single-instance guarded): OOM revive,
# RSS safety valve and control-plane defense 3. Until now only the 8h
# safety-net cron restarted it, so every recycle left the box unwatched for
# up to 8 h (observed twice: 2026-12-22 and 2026-12-23). Started AFTER the
# health check so it never races the server it is meant to supervise.
setsid nohup bash "$PROJECT_DIR/.zscripts/watchdog-loop.sh" >/dev/null 2>&1 &
echo "[WATCHDOG] loop started (pid $!)"
log_step_end "Dev-server watchdog"

start_mini_services

echo "Next.js dev server is running in background (PID: $DEV_PID)."
echo "Use 'kill $DEV_PID' to stop it."
disown "$DEV_PID" 2>/dev/null || true
unset DEV_PID
