#!/bin/bash
# Wave-3 follow-up: the identities the 429 rate-limit cut off, paced to respect
# the 10-logins/5-min/IP limiter (auth hardening — by design). Also corrects
# the association endpoints (overview + schools, not students).
set -u
cd /home/z/my-project
BASE="http://localhost:3000"
JAR="/tmp/role-matrix-b.jar"
OUT="agent-ctx/role-matrix-wave3.txt"
SCHOOL="cmxyu1kt9000zsumiw2srtnp0"
mkdir -p agent-ctx
: > "$OUT"

auth() {
  curl -s -c "$JAR" -m 60 -X POST "$BASE/api/auth" -H "content-type: application/json" \
    -d "{\"email\":\"$1\",\"password\":\"nyansapo\"}" -o /dev/null -w "%{http_code}"
}
get() {
  curl -s -b "$JAR" -m 45 -o /tmp/rm-body.txt -w "%{http_code}" "$BASE$1"
}
check() {
  local ROLE="$1" EMAIL="$2"; shift 2
  local A=$(auth "$EMAIL")
  echo "== $ROLE ($EMAIL) auth=$A" | tee -a "$OUT"
  [ "$A" != "200" ] && { echo "   AUTH-FAILED" | tee -a "$OUT"; return; }
  for EP in "$@"; do
    local R=$(get "$EP")
    local B=$(wc -c < /tmp/rm-body.txt 2>/dev/null || echo 0)
    case "$R" in
      200|201) V="OK ${B}B" ;;
      400|405) V="OK(guard-$R)" ;;
      401|403) V="DENIED-$R" ;;
      *) V="FAIL-$R" ;;
    esac
    echo "   $V $EP" | tee -a "$OUT"
  done
  sleep 35   # stay under the login rate limit
}

check "district-rep" "district.gaeast@nyansapo.gh" \
  "/api/context" "/api/association/overview" "/api/association/schools"

check "regional-rep" "regional.gar@nyansapo.gh" \
  "/api/context" "/api/association/overview" "/api/association/schools"

check "national" "national@nyansapo.gh" \
  "/api/context" "/api/association/overview" "/api/association/schools"

check "super-admin" "super@nyansapo.gh" \
  "/api/context" "/api/platform/tenants" "/api/admin/providers" \
  "/api/registry" "/api/saas/billing"

check "bursar-accountant" "bursar@nyansapo.gh" \
  "/api/context" "/api/school/$SCHOOL/ops/finance" "/api/school/$SCHOOL/ops/payroll" \
  "/api/school/$SCHOOL/students?status=ACTIVE"

check "conductor-denied" "conductor@nyansapo.gh" \
  "/api/school/$SCHOOL/ops/finance" "/api/school/$SCHOOL/ops/library"

check "librarian-denied" "librarian@nyansapo.gh" \
  "/api/school/$SCHOOL/ops/finance" "/api/school/$SCHOOL/ops/transport"

check "student-denied" "student@nyansapo.gh" \
  "/api/school/$SCHOOL/ops/finance" "/api/school/$SCHOOL/students?status=ACTIVE" "/api/school/$SCHOOL/ops/payroll"

check "parent-denied" "parent@nyansapo.gh" \
  "/api/school/$SCHOOL/ops/payroll" "/api/school/$SCHOOL/ops/finance"

check "association-denied" "national@nyansapo.gh" \
  "/api/school/$SCHOOL/ops/finance" "/api/school/$SCHOOL/students?status=ACTIVE"

check "bursar-denied" "bursar@nyansapo.gh" \
  "/api/school/$SCHOOL/ops/academic-control"

echo "WAVE-3 MATRIX DONE" | tee -a "$OUT"
