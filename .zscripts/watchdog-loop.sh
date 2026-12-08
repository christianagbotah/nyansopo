#!/bin/bash
# Persistent dev-server watchdog LOOP (wave 60, hardened wave 121).
# Runs forever (started by safety-net.sh / dev-watchdog.sh, idempotently):
# every 2 minutes it probes the dev server and, when the OOM killer has taken
# it down (the Turbopack dev server grows to ~2.2 GB on this 4 GB sandbox and
# gets killed every ~30-40 min of active compilation), brings it back and
# waits for the first compile. The loop itself is a ~1 MB bash+curl process,
# so the OOM killer (which targets the largest RSS) never touches it.
#
# Hardening (wave 121, from the 2026-12-08 incident):
# 1. Probe /api, not /. The landing route compiles for up to ~40s cold and
#    blocks ANY request while it runs — a 60s curl to / therefore timed out
#    during perfectly healthy cold starts, the loop then killed -9 a LIVE
#    compiling server, the half-written turbopack cache stalled the next
#    boot inside "Compiling /", and the whole thing became a kill loop.
#    /api compiles in <1s and never blocks on the landing compile, so it is
#    a truthful liveness signal.
# 2. An OOM kill can still leave the turbopack incremental cache half-written
#    (every restart re-stalled inside "Compiling /"). If two consecutive
#    settles fail, the next restart clears .next/cache, which restores clean
#    compiles immediately.
#
# Log: .zscripts/watchdog.log (bounded by dev-watchdog.sh's rotation).
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT" || exit 1
LOG="$ROOT/.zscripts/watchdog.log"

# single instance guard
if pgrep -f "watchdog-loop.sh" | grep -v "$$" | grep -q . 2>/dev/null; then
  echo "$(date '+%F %T') loop: another instance already running — exiting" >> "$LOG"
  exit 0
fi

echo "$(date '+%F %T') loop: watchdog started (pid $$)" >> "$LOG"
fail_streak=0
while true; do
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 90 http://localhost:3000/api || true)
  if [ "$code" != "200" ]; then
    echo "$(date '+%F %T') loop: server down (api=$code) — restarting" >> "$LOG"
    pgrep -f "next dev" | xargs -r kill -9 2>/dev/null
    sleep 1
    rm -f dev.log
    if [ "$fail_streak" -ge 2 ]; then
      echo "$(date '+%F %T') loop: $fail_streak failed settles — clearing turbopack cache" >> "$LOG"
      rm -rf "$ROOT/.next/cache"
    fi
    setsid nohup bun run dev > dev.log 2>&1 &
    # wait up to ~5 min for the API to come up (covers the cold landing
    # compile, which the API probe no longer depends on)
    for _ in $(seq 1 60); do
      code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 90 http://localhost:3000/api || true)
      [ "$code" = "200" ] && break
      sleep 5
    done
    echo "$(date '+%F %T') loop: restart settled (api=$code)" >> "$LOG"
    if [ "$code" = "200" ]; then fail_streak=0; else fail_streak=$((fail_streak+1)); fi
  fi
  sleep 120
done
