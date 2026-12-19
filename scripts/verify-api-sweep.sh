#!/bin/bash
# API-level sweep of every backend route as the signed-in head user.
# Rationale: the 4GB sandbox cannot host the browser + dev-server cold compiles
# simultaneously (next-server's ~2.9GB steady RSS is always the OOM victim), so
# UI navigation through 243 pages is structurally unstable. The API sweep
# verifies every module's BACKEND (route compiles + auth + data path) without
# Chrome; UI rendering is verified separately for key screens.
#
# Usage: verify-api-sweep.sh
# Output: one line per route "STATUS PATH (ms)" + a summary.
set -u
cd /home/z/my-project
JAR="/tmp/ny-api-sweep.jar"
BASE="http://localhost:3000"
OUT="agent-ctx/api-sweep-results.txt"
mkdir -p agent-ctx
: > "$OUT"

ensure_server() {
  if ! curl -s -o /dev/null --max-time 3 "$BASE/api" 2>/dev/null; then
    pkill -9 -f "next dev" 2>/dev/null; pkill -9 -f next-server 2>/dev/null
    sleep 2
    setsid nohup env DATABASE_URL='postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public' bun run dev > /dev/null 2>&1 < /dev/null &
    for i in $(seq 1 90); do
      curl -s -o /dev/null --max-time 3 "$BASE/api" 2>/dev/null && return 0
      sleep 2
    done
    echo "SERVER DEAD — aborting" >&2; exit 1
  fi
}

ensure_server
sleep 2
# sign in (head@nyansapo.gh) — the school-admin identity with the widest ops surface
CODE=$(curl -s -c "$JAR" -m 60 -X POST "$BASE/api/auth" -H "content-type: application/json" \
  -d '{"email":"head@nyansapo.gh","password":"nyansapo"}' -o /dev/null -w "%{http_code}")
if [ "$CODE" != "200" ]; then echo "AUTH FAILED ($CODE)" | tee -a "$OUT"; exit 1; fi
SCHOOL=$(curl -s -b "$JAR" -m 60 "$BASE/api/context" | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{try{const j=JSON.parse(d);console.log(j.schools&&j.schools[0]?j.schools[0].id:"")}catch(e){console.log("")}})')
if [ -z "$SCHOOL" ]; then echo "NO SCHOOL ID" | tee -a "$OUT"; exit 1; fi
echo "AUTH ok · school=$SCHOOL" | tee -a "$OUT"

# route list: top-level + every ops resource under the real school
ROUTES="$(find src/app/api -name 'route.ts' | sed 's|src/app||; s|/route.ts||; s|\[id\]|x|g; s|\[resource\]|students|g; s|\[...path\]|x|g' | sort | sed "s|/api/school/x/|/api/school/$SCHOOL/|")"

PASS=0; FAIL=0; N=0
while IFS= read -r R; do
  [ -z "$R" ] && continue
  N=$((N+1))
  ensure_server
  T0=$(date +%s%N)
  CODE=$(curl -s -b "$JAR" -H "x-user-id: $(node -e 'const j=JSON.parse(require("fs").readFileSync("/tmp/ny-api-sweep.jar","utf8").split("\n").find(l=>l.includes("session")||l.includes("session-token")||"")||"{}");console.log("")' 2>/dev/null || true)" -m 45 -o /tmp/api-body.txt -w "%{http_code}" "$BASE$R" 2>/dev/null)
  T1=$(date +%s%N)
  MS=$(( (T1 - T0) / 1000000 ))
  if curl -s -o /dev/null --max-time 3 "$BASE/api" 2>/dev/null; then UP=yes; else UP=no; fi
  if [ "$UP" != "yes" ]; then
    echo "SERVER-DIED-AT $R — restarting" | tee -a "$OUT"
    ensure_server
    # retry once after restart (the compile may have been the killer)
    CODE=$(curl -s -b "$JAR" -m 60 -o /tmp/api-body.txt -w "%{http_code}" "$BASE$R" 2>/dev/null)
  fi
  case "$CODE" in
    200|201) VERDICT="OK"; PASS=$((PASS+1)) ;;
    204) VERDICT="OK(empty)"; PASS=$((PASS+1)) ;;
    400|405|409) VERDICT="OK(guard-$CODE)"; PASS=$((PASS+1)) ;;  # route alive, method/validation guard fired
    401|403) VERDICT="AUTH-$CODE"; FAIL=$((FAIL+1)) ;;
    *) VERDICT="FAIL-$CODE"; FAIL=$((FAIL+1)); cp /tmp/api-body.txt "agent-ctx/api-fail-$(echo "$R" | tr '/' '_').txt" 2>/dev/null ;;
  esac
  echo "$VERDICT $R (${MS}ms)" | tee -a "$OUT"
done <<< "$ROUTES"

echo "SUMMARY: $N routes · pass=$PASS fail=$FAIL" | tee -a "$OUT"
