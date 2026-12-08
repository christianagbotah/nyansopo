#!/bin/bash
# Lightweight dev-server watchdog (wave 60, hardened wave 121).
# The sandbox has 4 GB RAM; the Turbopack dev server slowly grows to ~2.2 GB
# during active compilation and the OOM killer takes it down every ~30-40 min
# of heavy use — the root cause behind intermittent "preview not working"
# reports. The daily safety-net restores it once a night; this watchdog closes
# the gap by checking every few minutes and restarting only when the server
# is actually down. Idempotent, cheap (one curl when healthy).
#
# Hardening (wave 121): probe /api, not /. The landing route compiles for up
# to ~40s cold and blocks every request while it runs, so a short curl to /
# can time out during a perfectly healthy cold start and the restart below
# would kill -9 a LIVE compiling server (half-written turbopack cache →
# stalled next boot). /api compiles in <1s and never blocks on the landing
# compile — a truthful liveness signal.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT" || exit 1
LOG="$ROOT/.zscripts/watchdog.log"

# keep the log bounded
if [ -f "$LOG" ] && [ "$(wc -l < "$LOG" 2>/dev/null || echo 0)" -gt 2000 ]; then
  tail -n 500 "$LOG" > "$LOG.t" && mv "$LOG.t" "$LOG"
fi

code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 30 http://localhost:3000/api || true)
if [ "$code" != "200" ]; then
  echo "$(date '+%F %T') watchdog: server down (api=$code) — restarting" >> "$LOG"
  pgrep -f "next dev" | xargs -r kill -9 2>/dev/null
  sleep 1
  rm -f dev.log
  setsid nohup bun run dev > dev.log 2>&1 &
  sleep 5
  # wait up to ~3 min for the API to come up
  for _ in $(seq 1 36); do
    code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 30 http://localhost:3000/api || true)
    [ "$code" = "200" ] && break
    sleep 5
  done
  echo "$(date '+%F %T') watchdog: restart settled (api=$code)" >> "$LOG"
fi
