#!/bin/bash
# test-cycle.sh (wave 145) — prepare the dev server for a browser test burst.
# 1. If server is down: start it (single instance) and wait for /api.
# 2. Compile the root page + auth + sync with the BROWSER CLOSED, so the
#    Turbopack compile never collides with Chrome's resident memory (the
#    4 GB sandbox kills next-server at ~2.7 GB when Chrome holds ~800 MB).
# Usage: bash .zscripts/test-cycle.sh   (then open the browser and test)
set -u
cd /home/z/my-project
code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 15 http://localhost:3000/api || true)
if [ "$code" != "200" ]; then
  pgrep -f "next dev" | xargs -r kill -9 2>/dev/null
  pkill -9 -f "bun.*--hot" 2>/dev/null
  sleep 2
  setsid nohup env TURBOPACK_MEMORY_MB=1664 bun run dev > dev.log 2>&1 &
  for _ in $(seq 1 40); do
    code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 30 http://localhost:3000/api || true)
    [ "$code" = "200" ] && break
    sleep 5
  done
fi
# warm the root page (the heavy compile) — must happen BEFORE the browser opens
rc=$(curl -s -o /dev/null -w "%{http_code}" --max-time 120 http://localhost:3000/ || true)
echo "root=$rc"
# warm auth + sync + the two most-used data routes
curl -s -o /dev/null --max-time 60 -X POST http://localhost:3000/api/auth -H "Content-Type: application/json" -d '{"email":"head@nyansapo.gh","password":"nyansapo"}'
curl -s -o /dev/null --max-time 60 -X POST http://localhost:3000/api/sync -H "Content-Type: application/json" -d '{"deviceId":"CYCLE-0001","ops":[]}'
curl -s -o /dev/null --max-time 60 "http://localhost:3000/api/school/cmxuyyiby000zq2run2ghbgd1/students"
curl -s -o /dev/null --max-time 60 "http://localhost:3000/api/school/cmxuyyiby000zq2run2ghbgd1/ops/overview"
rss=$(ps -o rss= -p "$(pgrep -f next-server | head -1)" 2>/dev/null | awk '{print int($1/1024)}')
echo "prewarmed. next-server RSS=${rss:-?}MB"
