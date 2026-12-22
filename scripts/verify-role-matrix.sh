#!/bin/bash
# Role×endpoint matrix via curl — verifies every portal's BACKEND through its
# real role identity. Chrome-free: zero OOM exposure.
# Each role: auth → its landing endpoints (from the role's portal module).
set -u
cd /home/z/my-project
BASE="http://localhost:3000"
JAR="/tmp/role-matrix.jar"
OUT="agent-ctx/role-matrix.txt"
SCHOOL="cmxyu1kt9000zsumiw2srtnp0"
mkdir -p agent-ctx
: > "$OUT"

auth() { # $1=email → sets cookie jar; echoes http code
  curl -s -c "$JAR" -m 60 -X POST "$BASE/api/auth" -H "content-type: application/json" \
    -d "{\"email\":\"$1\",\"password\":\"nyansapo\"}" -o /dev/null -w "%{http_code}"
}

get() { # $1=path → echoes "code bytes"
  local R=$(curl -s -b "$JAR" -m 45 -o /tmp/rm-body.txt -w "%{http_code}" "$BASE$1")
  echo "$R $(wc -c < /tmp/rm-body.txt 2>/dev/null || echo 0)"
}

check() { # $1=role $2=email $3...=endpoint list
  local ROLE="$1" EMAIL="$2"; shift 2
  local A=$(auth "$EMAIL")
  echo "== $ROLE ($EMAIL) auth=$A" | tee -a "$OUT"
  [ "$A" != "200" ] && { echo "   AUTH-FAILED" | tee -a "$OUT"; return; }
  for EP in "$@"; do
    read -r CODE BYTES <<< "$(get "$EP")"
    case "$CODE" in
      200|201) V="OK ${BYTES}B" ;;
      400|405) V="OK(guard-$CODE)" ;;
      401|403) V="DENIED-$CODE" ;;
      *) V="FAIL-$CODE" ;;
    esac
    echo "   $V $EP" | tee -a "$OUT"
  done
}

check "headteacher" "head@nyansapo.gh" \
  "/api/context" "/api/notifications" "/api/school/$SCHOOL/dashboard" \
  "/api/school/$SCHOOL/students?status=ACTIVE" "/api/school/$SCHOOL/ops/overview" \
  "/api/school/$SCHOOL/ops/attendance?action=register&date=2026-12-19" \
  "/api/school/$SCHOOL/ops/finance" "/api/school/$SCHOOL/ops/payroll" \
  "/api/school/$SCHOOL/ops/reports" "/api/school/$SCHOOL/ops/inventory" \
  "/api/school/$SCHOOL/ops/library" "/api/school/$SCHOOL/ops/transport" \
  "/api/school/$SCHOOL/ops/discipline" "/api/school/$SCHOOL/ops/frontoffice" \
  "/api/school/$SCHOOL/ops/homework" "/api/school/$SCHOOL/ops/counsel" \
  "/api/school/$SCHOOL/ops/health" "/api/school/$SCHOOL/ops/boarding" \
  "/api/school/$SCHOOL/ops/clubs" "/api/school/$SCHOOL/ops/alumni" \
  "/api/school/$SCHOOL/ops/emis" "/api/school/$SCHOOL/ops/audit" \
  "/api/school/$SCHOOL/ops/website" "/api/school/$SCHOOL/ops/cctv" \
  "/api/school/$SCHOOL/ops/timetable" "/api/school/$SCHOOL/ops/exams" \
  "/api/school/$SCHOOL/ops/graduation" "/api/school/$SCHOOL/ops/waec" \
  "/api/school/$SCHOOL/ops/curriculum" "/api/school/$SCHOOL/ops/certificates" \
  "/api/school/$SCHOOL/ops/shop" "/api/school/$SCHOOL/ops/staffduty" \
  "/api/school/$SCHOOL/ops/staffcpd" "/api/school/$SCHOOL/ops/appraisal" \
  "/api/school/$SCHOOL/ops/biometric" "/api/school/$SCHOOL/ops/academic-control" \
  "/api/school/$SCHOOL/ops/early-warning" "/api/school/$SCHOOL/ops/receivables" \
  "/api/school/$SCHOOL/ops/discounts" "/api/school/$SCHOOL/ops/payment-plans" \
  "/api/school/$SCHOOL/ops/messages" "/api/school/$SCHOOL/ops/sms" \
  "/api/school/$SCHOOL/ops/email" "/api/school/$SCHOOL/ops/exam-studio" \
  "/api/school/$SCHOOL/ops/exam-timetable" "/api/school/$SCHOOL/ops/exam-hall" \
  "/api/school/$SCHOOL/ops/accounts" "/api/school/$SCHOOL/ops/budget" \
  "/api/school/$SCHOOL/ops/sessions" "/api/school/$SCHOOL/ops/classes" \
  "/api/school/$SCHOOL/ops/parents" "/api/school/$SCHOOL/ops/admissions" \
  "/api/school/$SCHOOL/ops/office" "/api/school/$SCHOOL/ops/command" \
  "/api/school/$SCHOOL/ops/theme" "/api/school/$SCHOOL/ops/siren" \
  "/api/school/$SCHOOL/ops/sync" "/api/school/$SCHOOL/ops/subdomain" \
  "/api/school/$SCHOOL/ops/term-close" "/api/school/$SCHOOL/ops/drivelist" \
  "/api/school/$SCHOOL/ops/ai-collections" "/api/school/$SCHOOL/ops/ai-remark" \
  "/api/school/$SCHOOL/ops/curriculum-framework" "/api/saas/state?schoolId=$SCHOOL"

check "cashier" "cashier@nyansapo.gh" \
  "/api/context" "/api/school/$SCHOOL/ops/attendance?action=register&date=2026-12-19" \
  "/api/school/$SCHOOL/ops/cashier" "/api/school/$SCHOOL/ops/daily" \
  "/api/school/$SCHOOL/students?status=ACTIVE" "/api/school/$SCHOOL/ops/finance"

check "teacher" "teacher@nyansapo.gh" \
  "/api/context" "/api/school/$SCHOOL/ops/attendance?action=register&date=2026-12-19" \
  "/api/school/$SCHOOL/ops/homework" "/api/school/$SCHOOL/students?status=ACTIVE"

check "conductor" "conductor@nyansapo.gh" \
  "/api/context" "/api/school/$SCHOOL/ops/transport" "/api/school/$SCHOOL/ops/scanner"

check "librarian" "librarian@nyansapo.gh" \
  "/api/context" "/api/school/$SCHOOL/ops/library"

check "staff" "staff@nyansapo.gh" \
  "/api/context" "/api/school/$SCHOOL/ops/staffduty" "/api/school/$SCHOOL/ops/staffcpd"

check "parent" "parent@nyansapo.gh" \
  "/api/context" "/api/notifications"

check "student" "student@nyansapo.gh" \
  "/api/context" "/api/notifications"

check "proprietor" "proprietor@nyansapo.gh" \
  "/api/context" "/api/saas/state?schoolId=$SCHOOL" "/api/school/$SCHOOL/ops/overview" \
  "/api/school/$SCHOOL/ops/rbac" "/api/school/$SCHOOL/ops/backup"

check "zonal-rep" "zone.adenta@nyansapo.gh" \
  "/api/context" "/api/association/overview" "/api/association/schools"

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

# ── negative probes (wave 3): a role must NOT reach other portals' money/ops pages ──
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

echo "ROLE MATRIX DONE" | tee -a "$OUT"
