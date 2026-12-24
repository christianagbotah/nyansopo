#!/bin/bash
# Seed the platform demo school (GEA + head@nyansapo.gh) into the main DB.
# VPS-adapted copy of scripts/reseed-chain.sh (URL + paths fixed for prod box).
set -u
cd /home/lightworld/webapps/nyansapo
export DATABASE_URL="__MAIN_DB_URL__"
export PATH=/usr/local/bin:$PATH

echo "Force-resetting platform demo DB (schema recreated clean)..."
bunx prisma db push --force-reset --skip-generate 2>&1 | tail -1

SCRIPTS=(
  prisma/seed.ts
  prisma/seed-rbac.ts
  prisma/seed-classes.ts
  prisma/seed-ops.ts
  prisma/seed-ops-extra.ts
  prisma/seed-credits.ts
  prisma/seed-curriculum.ts
  prisma/seed-framework.ts
  prisma/seed-attendance-extra.ts
  prisma/seed-creche.ts
  prisma/seed-daily-ext.ts
  prisma/seed-discount-profiles.ts
  prisma/seed-exams.ts
  prisma/seed-fare-parity.ts
  prisma/seed-parity2.ts
  scripts/seed-parity-extras.ts
  scripts/seed-jhs3-bece.ts
  prisma/seed-results.ts
  prisma/seed-discipline.ts
  prisma/seed-health.ts
  prisma/seed-clubs.ts
  prisma/seed-staff-daily.ts
  prisma/seed-frontoffice.ts
  prisma/seed-certificates.ts
  prisma/seed-audit.ts
  scripts/seed-pos-sales.ts
  prisma/seed-momo.ts
  prisma/seed-bill-items.ts
  prisma/seed-accounts.ts
  prisma/seed-budgets.ts
  prisma/seed-marksheet.ts
  prisma/seed-beneficiaries.ts
  prisma/seed-biometric.ts
  prisma/seed-cctv.ts
  prisma/seed-appraisal.ts
  prisma/seed-sync.ts
)
fail=0
for s in "${SCRIPTS[@]}"; do
  echo "-- $s"
  if ! bun "$s" >/tmp/seed-out.log 2>&1; then
    echo "FAILED: $s"
    tail -4 /tmp/seed-out.log
    fail=1
  fi
done
[ "$fail" = "0" ] && echo "DEMO-SEED-OK (all ${#SCRIPTS[@]} scripts)" || echo "DEMO-SEED-PARTIAL"
exit $fail
