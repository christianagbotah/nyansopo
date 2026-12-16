# Wave 138 — the Head's Command Center

**Date:** 2026-12-16 · **Branch:** main · **Status:** shipped

## What shipped

- **ops/command API** — ONE mobile-first roundtrip aggregating today:
  learners present (any class register taken today), staff on post
  (PRESENT+LATE, with a count of biometric clock-ins), fees collected
  today (payments + count), devices online (biometric terminals +
  cameras), buses (trips + riders), library (out + overdue), visitors
  on site, pending leave requests, actionable alerts (unmapped biometric
  IDs, offline terminals, overdue books, pending leaves — each deep-links
  to its fix), and a merged live-activity feed (punches, payments,
  visitors, buses, library issues, security events — newest 20).
- **CommandCenter module** — first item in the sidebar Overview section,
  DASHBOARD_ROLES-gated (head/admin/accountant/teacher-backoffice per
  canModule), CORE plan tier (every package). Greeting hero, 2×2→4 KPI
  cards (tap → deep link), second-tier counter chips, amber alert panel,
  live feed with auto-refresh every 60s, quick actions (attendance, fee
  reminders, camera wall, broadcast). Big touch targets, 44px+ buttons.
- Start-search entry (pg-command).

## Verified live (head session)

- "Good afternoon, Mensah" hero; 85% learners present (22/26); 19/19
  staff on post with the "5 auto" biometric badge; ₵4,039 today · 256
  payments; 6/6 devices online; buses 3 trips · 75 aboard; library 9
  out · 3 overdue; visitors 2; pending leave 1; alerts panel with 2
  actionable items (overdue books, leave decision); live feed with
  payments + names + methods.
- VLM mobile check (380px): "clean two-column grid, no horizontal
  clipping".
- Cosmetic pass from review: MoMo method labels ("momo at" → "MoMo AT").

## Ops note — the sandbox OOM dance

The 4GB sandbox with Chrome + bridge + Turbopack cold compiles hit the
kernel OOM killer repeatedly during verification. Working procedure:
warm routes with curl (no browser) → open browser → verify → close
browser → kill lingering chrome processes. The watchdog (ONE instance —
typecheck.sh revivals can stack a second one; dedupe with pgrep) keeps
the server alive; the memory ceiling is environmental, not a regression.
