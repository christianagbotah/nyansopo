# Wave 140 — Staff Performance Appraisals (the GES cycle)

**Date:** 2026-12-17 · **Branch:** main · **Status:** shipped

The last gap in the staff side: payroll, biometric attendance, leave,
duty, cover and CPD existed — but no appraisal cycle. Wave 140 completes
the people story with the annual/termly performance appraisal every
Ghanaian head runs.

## What shipped

- `StaffAppraisal` model — lifecycle DRAFT → SUBMITTED → REVIEWED →
  ACKNOWLEDGED, self + head scores (JSON, seven criteria), narrative
  (achievements / challenges / goals), weighted rating + band,
  evidence snapshot (attendance/punctuality/CPD at review time).
- `src/lib/appraisal-core.ts` — one shared criteria/weights/band
  definition used by the API, the console UI, the staff hub and the
  smoke test.
- `ops/appraisal` API — the head's console: board with live term
  signals, startCycle (idempotent bulk create), saveSelf (on behalf),
  submitSelf, saveReview (computes rating + band + snapshots evidence),
  acknowledge, reopen, delete. audit-trailed.
- Staff-hub portal: `My appraisal` tab (read the cycle, fill/submit
  self-assessment, acknowledge) — ownership-checked on user.staffId;
  portal POST actions `appraisal.save-self / submit-self / acknowledge`.
- Console UI (`appraisal.tsx`) — period picker, KPI cards, cycle table
  (signals, status chips, bands), review dialog with criteria grid
  (self | head columns) + **sticky action footer** (the exam-modal
  pattern), analytics tab (band distribution, rating by unit,
  punctuality watch-list), A4 print form with signature rows.
- RBAC `appraisal.view` / `appraisal.manage` (Staff Operations);
  module gate, page-index deep links (console + staff-hub My
  Appraisal), Growth + Association packages (56 / 60 modules).
- Help guide `staff-appraisals` + screenshot `public/help/appraisal.png`
  (VLM-verified), seed (19 records across all lifecycle states),
  smoke script (17 checks, all green), CHANGELOG staff-development era.

## Verification

- Browser E2E as head: board renders 19 records with signals/bands;
  completed a review live (scores 4/4/3/4/5/5/4 → "Very good · 4.10",
  status → Reviewed — awaiting sign-off); print form renders with
  signature rows; analytics tab renders all three panels.
- Browser E2E as teacher: My appraisal tab, read-only criteria after
  review, acknowledge → "Signed off" toast.
- `bun scripts/smoke-appraisal.ts` — 17/17: RBAC gates, idempotent
  startCycle, incomplete-score gating, review math (4.10/VERY_GOOD
  exact), evidence snapshot, ownership hijack → 404, cleanup.
- TSC ok, lint clean (after fixing uncontrolled→controlled Select
  warnings with value="").

## Ops notes — the OOM dance again (wave 137/138 procedure confirmed)

Cold-compile of the appraisal module chunk with Chrome resident OOMs
the 4GB sandbox repeatedly (next-server at ~3GB anon-rss). Working
procedure held: **pkill -9 chrome** (agent-browser close leaves the
daemon's chrome alive — check `ps aux`), curl-warm "/" until 200, then
open the browser against the warm cache. Turbopack's persistent cache
makes the second compile cheap. The watchdog revived the server
through every kill.
