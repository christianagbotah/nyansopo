#!/bin/bash
# qa-run.sh (wave 143) — segmented driver for qa-sweep.ts.
#
# On this 4GB box one server lifetime cannot compile all ~90 route bundles
# with Chrome resident (kernel kills next-server at ~3GB RSS), so the sweep
# runs in segments: bounce the dev server (graceful TERM; the watchdog
# revives it and the Turbopack incremental cache makes boots fast), warm
# "/" server-side, then let qa-sweep run until it aborts on 3 consecutive
# failures (the OOM signature) or finishes. Resumes at the abort index.
#
# Results append to .zscripts/qa-results.jsonl (one record per leaf attempt;
# analysis takes the LAST record per index).
set -u
cd /home/z/my-project || exit 1
i="${1:-0}"
total=$(bun -e "console.log(JSON.parse(require('fs').readFileSync('.zscripts/nav-plan.json','utf8')).length)" 2>/dev/null || echo 157)
guard=0
while [ "$i" -lt "$total" ] && [ "$guard" -lt 40 ]; do
  guard=$((guard + 1))
  echo "=== DRIVER segment start=$i ($(date '+%T')) ==="
  # graceful bounce: watchdog revives with warm cache
  pgrep -f "next dev" | xargs -r kill -TERM 2>/dev/null || true
  for _ in $(seq 1 50); do
    h=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://localhost:3000/api || true)
    [ "$h" = "200" ] && break
    sleep 4
  done
  curl -s -o /dev/null -w "root-warm=%{http_code}\n" --max-time 150 http://localhost:3000/ || true
  out=$(timeout 1500 bun .zscripts/qa-sweep.ts "$i" "$total" 2>&1 || true)
  echo "$out" | tail -6
  if echo "$out" | grep -q "SWEEP DONE"; then
    echo "=== DRIVER FINISHED (sweep done) at guard=$guard ==="
    break
  fi
  nxt=$(echo "$out" | grep -oE "SWEEP ABORT next=[0-9]+" | grep -oE "[0-9]+$" || true)
  if [ -z "$nxt" ]; then
    # timeout or crash without abort marker — nudge the watchdog and retry
    pgrep -f "watchdog-loop" | xargs -r kill 2>/dev/null || true
    sleep 2
    setsid nohup bash .zscripts/watchdog-loop.sh >/dev/null 2>&1 &
    sleep 8
    nxt="$i"
  fi
  i="$nxt"
  # make sure the watchdog is alive before the next segment
  pgrep -f "watchdog-loop" >/dev/null 2>&1 || { setsid nohup bash .zscripts/watchdog-loop.sh >/dev/null 2>&1 & sleep 3; }
done
echo "=== DRIVER EXIT i=$i total=$total guard=$guard ==="
