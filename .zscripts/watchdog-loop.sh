#!/bin/bash
# Persistent dev-server watchdog LOOP (wave 60, hardened wave 121, wave 108).
# Runs forever (started by safety-net.sh / dev-watchdog.sh, idempotently).
#
# Two defenses, one loop (20s cadence):
# 1. REVIVE  — probe /api; when the OOM killer has taken the server down
#    (Turbopack grows unbounded on this 4 GB sandbox — observed at 2.86 GB
#    RSS despite --max-old-space-size=1792 and turbopackMemoryLimit: 1664;
#    the limit is enforced against Turbopack's own allocator metric, not
#    process RSS, so it never fires), bring it back and wait for settle.
# 2. SAFETY VALVE (wave 108) — watch the resident set of next-server. The
#    band analysis (live-tested 2026-12-10): a boot + the browser tab's own
#    reload recompile lands the worker at 2.2–2.8 GB within a minute (the
#    kernel OOM'd the box at ~2.86 GB with a verification browser resident);
#    Turbopack never returns module-graph memory, so a long session keeps
#    growing until the kernel kills it hard: up to 2 minutes of dead preview
#    AND a half-written incremental cache (the wave-121 failure mode).
#    An aggressive threshold churns (every boot re-enters the band and would
#    recycle every 20s — observed live), so the valve sits at
#    WATCHDOG_RSS_MB (default 3500): above a healthy session's steady state,
#    below the kernel's desperation zone (user scenario). It fires only on true unbounded
#    growth, stops the server GRACEFULLY (TERM → 8s → KILL) so exit handlers
#    flush the cache, and restarts in the same pass.
#
# Hardening (wave 121, from the 2026-12-08 incident) retained:
# - Probe /api, not /: the landing route compiles for up to ~40s cold and
#   blocks any request while it runs; /api compiles in <1s and is a truthful
#   liveness signal.
# - Two consecutive failed settles → clear .next/cache on the next restart.
#
# 3. CONTROL-PLANE SELF-HEAL (2026-12-22, F2 second recurrence) — a recycle
#    can leave the dev server AND the main DB healthy while the SaaS control
#    plane (nyansapo_control — /api/public/plans, tenants, platform
#    endpoints) is missing for up to 8 h until the next GitHub Actions
#    safety-net cycle. The local boot chain (dev.sh, restore-all.sh,
#    reseed-chain.sh) restores the main DB only; init-control.sh was a
#    separate manual step. This defense probes the control plane on the
#    same 20 s cadence (only when the server itself answers) and, on two
#    consecutive 500s, runs the idempotent init-control.sh (rebuilds
#    control + template DBs). A 10-min cooldown bounds retry noise.
#
# Log: .zscripts/watchdog.log (bounded by dev-watchdog.sh's rotation).
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT" || exit 1
LOG="$ROOT/.zscripts/watchdog.log"

# safety-valve threshold (MB). Env-overridable for testing:
#   WATCHDOG_RSS_MB=1200 bash .zscripts/watchdog-loop.sh
# 3500: measured bands — post-boot steady ≈2.9–3.0 GB (tab reload included),
# kernel kill with the user's off-box browser ≈3.4–3.5 GB. Below 3.5 churns
# (steady state re-enters the band on every boot); at 3.5 the valve fires only
# on true unbounded growth, ahead of the kernel, with a graceful TERM.
WATCHDOG_RSS_MB="${WATCHDOG_RSS_MB:-3500}"

# RSS (KB) of the dev server's worker process(es). next-server is the
# Next 16 worker; the wrapper/bun/tee pids stay <40 MB combined.
server_rss_kb() {
  ps -eo rss,comm 2>/dev/null | awk '$2 ~ /^next-server/ { s += $1 } END { print s + 0 }'
}

# Control-plane heal (defense 3): bounded by a 10-minute cooldown so a
# persistently broken control plane retries at most 6x/hour, not 3x/minute.
ctrl_streak=0
ctrl_last_heal=0
heal_control_plane() {
  local now; now=$(date +%s)
  if [ $((now - ctrl_last_heal)) -lt 600 ]; then
    return 0
  fi
  ctrl_last_heal=$now
  echo "$(date '+%F %T') loop: control plane down (plans 500 x$ctrl_streak) — running init-control.sh" >> "$LOG"
  if bash "$ROOT/scripts/pg/init-control.sh" >> "$LOG" 2>&1; then
    echo "$(date '+%F %T') loop: control plane restored" >> "$LOG"
  else
    echo "$(date '+%F %T') loop: control plane heal FAILED (retry after cooldown)" >> "$LOG"
  fi
  ctrl_streak=0
}

# Full restart pass: graceful stop → optional cache clear → spawn → settle.
# $1 = reason string for the log.
restart_dev() {
  local reason="$1"
  echo "$(date '+%F %T') loop: $reason" >> "$LOG"
  # graceful: let exit handlers run (protects the incremental cache)
  pids=$(pgrep -f "next dev" 2>/dev/null || true)
  [ -n "$pids" ] && kill -TERM $pids 2>/dev/null
  for _ in $(seq 1 8); do pgrep -f "next dev" >/dev/null 2>&1 || break; sleep 1; done
  pids=$(pgrep -f "next dev" 2>/dev/null || true)
  [ -n "$pids" ] && kill -9 $pids 2>/dev/null
  sleep 1
  rm -f dev.log
  # recycles wipe node_modules wholesale (untracked dir) — a revive without
  # deps boots into instant crash; reinstall (fast, cached) before spawning.
  if [ ! -d "$ROOT/node_modules/next" ]; then
    echo "$(date '+%F %T') loop: node_modules missing — reinstalling" >> "$LOG"
    bun install >> "$LOG" 2>&1
  fi
  if [ "$fail_streak" -ge 2 ]; then
    echo "$(date '+%F %T') loop: $fail_streak failed settles — clearing turbopack cache" >> "$LOG"
    rm -rf "$ROOT/.next/cache"
  fi
  setsid nohup bun run dev > dev.log 2>&1 &
  # wait up to ~5 min for the API to come up (covers cold landing compiles)
  local code=""
  for _ in $(seq 1 60); do
    code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 90 http://localhost:3000/api || true)
    [ "$code" = "200" ] && break
    sleep 5
  done
  echo "$(date '+%F %T') loop: restart settled (api=$code)" >> "$LOG"
  if [ "$code" = "200" ]; then fail_streak=0; else fail_streak=$((fail_streak+1)); fi
}

# single instance guard
if pgrep -f "watchdog-loop.sh" | grep -v "$$" | grep -q . 2>/dev/null; then
  echo "$(date '+%F %T') loop: another instance already running — exiting" >> "$LOG"
  exit 0
fi

echo "$(date '+%F %T') loop: watchdog started (pid $$, rss_limit=${WATCHDOG_RSS_MB}MB)" >> "$LOG"
fail_streak=0
while true; do
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 90 http://localhost:3000/api || true)
  if [ "$code" != "200" ]; then
    restart_dev "server down (api=$code) — restarting"
  else
    # defense 3: control-plane liveness (only meaningful when the server answers)
    ctrl_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 30 http://localhost:3000/api/public/plans || true)
    case "$ctrl_code" in
      200) ctrl_streak=0 ;;
      500) ctrl_streak=$((ctrl_streak + 1))
           if [ "$ctrl_streak" -ge 2 ]; then heal_control_plane; fi ;;
      *) : ;;  # compile in progress / timeout: no signal either way
    esac
    rss_kb=$(server_rss_kb)
    if [ "$rss_kb" -gt $((WATCHDOG_RSS_MB * 1024)) ]; then
      restart_dev "safety valve — next-server rss $((rss_kb / 1024))MB > ${WATCHDOG_RSS_MB}MB (graceful TERM to protect the cache, restart in-pass)"
    fi
  fi
  sleep 20
done
