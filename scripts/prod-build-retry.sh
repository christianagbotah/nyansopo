#!/bin/bash
# Production build retry loop for the 4GB sandbox.
# Turbopack `next build` is memory-marginal here; a retry usually lands
# (attempt phases vary: compile -> collect page data -> static gen).
# Success signal: .next/standalone/server.js exists and build exits 0.
set -u
cd /home/z/my-project || exit 1
LOG=/tmp/prod-build.log

for attempt in 1 2 3 4 5; do
  echo "=== build attempt $attempt $(date '+%T') ==="
  # clear any orphaned build workers first
  pgrep -f "next build|next-server" | xargs -r kill -9 2>/dev/null
  sleep 2
  NODE_OPTIONS="--max-old-space-size=2560" NEXT_TELEMETRY_DISABLED=1 \
    bun run build >> "$LOG" 2>&1
  rc=$?
  if [ $rc -eq 0 ] && [ -f .next/standalone/server.js ]; then
    echo "=== BUILD OK on attempt $attempt $(date '+%T') ==="
    exit 0
  fi
  echo "=== attempt $attempt failed rc=$rc $(date '+%T') ==="
done
echo "=== BUILD FAILED after 5 attempts ==="
exit 1
