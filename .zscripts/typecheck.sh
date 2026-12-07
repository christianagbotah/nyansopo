#!/bin/bash
# Full-project TypeScript check that survives the 4GB sandbox.
#
# Why this exists (wave 104): `npx tsc --noEmit` next to the Turbopack dev
# server gets kernel-OOM-killed (~3GB RSS wall, wave-96 documented) — and the
# kill looks like a clean exit through pipes, so waves 96-103 recorded
# "tsc clean" while 71 real errors accumulated. The honest check therefore:
#   1. pause the watchdog (so it doesn't revive the server mid-check)
#   2. stop the dev server (frees ~2.2GB)
#   3. run tsc with a capped heap
#   4. revive the dev server + watchdog whatever the outcome
#   5. append TSC=ok|fail(N) to the safety-net log line
# Exit 0 = clean, 1 = errors, 2 = environment problem.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT" || exit 2
LOG="$ROOT/.zscripts/safety-net.log"

echo "$(date '+%F %T') typecheck: pausing dev server + watchdog for a clean run" >> "$LOG"
WATCHDOG_PIDS="$(pgrep -f "watchdog-loop.sh" | tr '\n' ' ')"
[ -n "$WATCHDOG_PIDS" ] && kill $WATCHDOG_PIDS 2>/dev/null
pkill -f "next dev" 2>/dev/null
sleep 2

NODE_OPTIONS="--max-old-space-size=2560" npx tsc --noEmit > /tmp/tsc-check.txt 2>&1
TSC_EXIT=$?
ERRS="$(grep -c "error TS" /tmp/tsc-check.txt 2>/dev/null || echo 0)"

# always bring the stack back
echo "$(date '+%F %T') typecheck: reviving dev server" >> "$LOG"
rm -f dev.log
setsid nohup bun run dev > dev.log 2>&1 < /dev/null &
sleep 2
nohup bash "$ROOT/.zscripts/watchdog-loop.sh" > /dev/null 2>&1 &

if [ "$TSC_EXIT" = "0" ]; then
  echo "TSC=ok"
  echo "$(date '+%F %T') typecheck: TSC=ok (0 errors)" >> "$LOG"
  exit 0
elif grep -q "heap out of memory\|Killed" /tmp/tsc-check.txt 2>/dev/null; then
  echo "TSC=oom (retry when the sandbox is quieter)"
  echo "$(date '+%F %T') typecheck: TSC=oom — inconclusive, rerun later" >> "$LOG"
  exit 2
else
  echo "TSC=fail ($ERRS errors) — head of /tmp/tsc-check.txt:"
  head -20 /tmp/tsc-check.txt
  echo "$(date '+%F %T') typecheck: TSC=fail ($ERRS errors)" >> "$LOG"
  exit 1
fi
