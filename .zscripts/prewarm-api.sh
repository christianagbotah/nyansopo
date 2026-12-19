#!/bin/bash
# prewarm-api.sh (wave 143) — compile every API route bundle BEFORE a browser
# session, so the QA sweep runs against a warm server instead of dying in the
# Turbopack compile/OOM flap (kernel kills next-server at ~3GB with Chrome
# resident; warm boots stay ~600MB).
#
# Tolerates the OOM/revival cycle: on a dead route (000) it waits for the
# watchdog to bring /api back, then retries the route once. The incremental
# cache keeps every bundle already compiled, so progress is monotonic.
set -u
LIST="${1:-/tmp/qa/routes.txt}"
LOG=/tmp/qa/prewarm.log
: > "$LOG"
ok=0; revived=0; dead=0
while read -r path; do
  [ -z "$path" ] && continue
  url="http://localhost:3000/api${path}"
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 45 "$url" || true)
  if [ "$code" = "000" ]; then
    # wait for the watchdog revival (up to 3 min), then retry once
    for _ in $(seq 1 36); do
      h=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://localhost:3000/api || true)
      [ "$h" = "200" ] && break
      sleep 5
    done
    code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 45 "$url" || true)
    [ "$code" != "000" ] && revived=$((revived+1))
  fi
  if [ "$code" = "000" ]; then
    dead=$((dead+1)); echo "STILLDEAD $path" >> "$LOG"
  else
    ok=$((ok+1)); echo "$code $path" >> "$LOG"
  fi
done < "$LIST"
echo "PREWARM DONE ok=$ok revivedAfterWait=$revived stillDead=$dead total=$(grep -c . "$LIST" || true)" | tee -a "$LOG"
