#!/usr/bin/env python3
# Deep-test wave 3 (QA follow-on) results tracker — session of 2026-12-23.
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

OUT = "/home/z/my-project/download/Nyansapo-Deep-Test-Tracker-Wave3-2026-12-23.xlsx"

HDR = PatternFill("solid", fgColor="1B4332")
HDR_F = Font(color="FFFFFF", bold=True, size=11)
PASS_F = PatternFill("solid", fgColor="D8F3DC")
FIND_F = PatternFill("solid", fgColor="FFF3BF")
FIX_F = PatternFill("solid", fgColor="FFE5B4")
OPS_F = PatternFill("solid", fgColor="DDE5F0")
THIN = Border(bottom=Side(style="thin", color="CCCCCC"))
WRAP = Alignment(wrap_text=True, vertical="top")

wb = Workbook()

# Sheet 1 — wave 3 results
ws = wb.active
ws.title = "Wave 3 Results"
ws.append(["#", "Dimension", "Steps exercised", "Result", "Notes / evidence"])
rows = [
    ("1", "F1 audit-trail gap (fix + verify)",
     "audit() wired into ops/daily pos-collect per-item path and fees record-payment before both returns; live collections RCP-2026-00501 (₵8.00, 2 items, mixed) and RCP-2026-00502 (₵5.00 on INV-2026-0006, balance in summary) — PAYMENT auditLog rows 61→63; Audit Trail UI register shows the per-item row (search 'items' → exactly 1 match)",
     "PASS (after fix)", "commit aa6c9f7"),
    ("2", "RBAC matrix completion (16 identities)",
     "wave-2 roles re-confirmed + the missing ones: bursar accountant scope (finance/payroll/students 200, academic-control 403); association ladder zonal/district/regional/national (auth 200, overview 4.9→8.9KB scoped growth, schools 2.0→4.7KB); platform operator (SYSTEM_ADMIN) — platform endpoints 200 (plans=3, tenants=1); negative probes: conductor/librarian/student/parent denied finance+library/transport/payroll/students; super@ correctly 403 on SYSTEM_ADMIN-only endpoints",
     "PASS", "commits 37b64c1 (auto) — verify-role-matrix.sh + new wave3 runner"),
    ("3", "RBAC by-design clarifications",
     "ops GET grants association officers read-only nodeView oversight (documented GNACOPS design, writes stay canOperate-gated); cashier sees no attendance/finance; non-teaching staff see staffhub-self only; proprietor (GROUP_OWNER) is saas-endpoints-only; auth rate limiter 10/5min/IP verified live (429s) — wave-3 runner paces logins 35s apart",
     "PASS", "no code change needed — all intended"),
    ("4", "Admissions wizard parity",
     "GET payload + father/mother split + medical block + nationality/religion + portrait→media-asset + boarding bed allocation at intake (AGA-001 ASSIGNED) + bed race 409 (no orphan student row) + junk photo ignored + cleanup restored counts",
     "PASS", "14/14"),
    ("5", "Transport fare engine (boarding)",
     "BOTH=2×resolved fare (1200), wallet auto-deduct path, daily-charge sync, OUT=1× (600), IN-after-OUT merges to BOTH without double-bill, fare preview matches rider's RESOLVED stop fare, reconciliation payload, class-rate matrix 11 rows + round-trip save (325), generate-day skips transport riders",
     "PASS (after test fix)", "14/14 — script was stale: riders resolve stop fares (600) not route base (350); engine was right, expectations fixed"),
    ("6", "Transport manager + money",
     "RBAC (teacher 403 GET, conductor conduct-only), compliance ageing EXPIRED/OK/DUE_SOON, priced stops route (800), assignment fare resolution, trip recording, cash boarding→fare report, bill-term with dedupe, collect-fare numbered receipt + double-collect 400, revenue, full cleanup",
     "PASS", "wave-75 suite ALL CHECKS PASSED"),
    ("7", "Payroll run chain (new functional test)",
     "create-run 2027-02 (19 salaried staff, payslip math exact vs school rates T1 5.5%/13.5% from OpsSetting), duplicate period 400, pay-before-approve 400, approve→APPROVED, re-approve 400, delete-approved 400, pay-run PAID+audit note, all 19 slips PAID, ledger entry PAYROLL:<id> posted and balanced Dr 3,123,315 = Cr 3,123,315, re-pay 400, idempotent cleanup",
     "PASS (after fix)", "26/26 — F5 fixed during run"),
    ("8", "SMS gateway",
     "phone normalisation (GH formats, foreign rejection), provider credits debit-on-success only, ARKESEL fail→FAILED no debit, invalid phone never calls gateway, TERMII happy path + ref, missing API key→FAILED setup hint (after cache invalidation fix), SIMULATED regression, zero-credit guard, settings round-trip",
     "PASS (after test fix)", "39/39"),
    ("9", "Module read-sweep (64 endpoints)",
     "headteacher full ops sweep re-run on current seed: 64 OK, 0 FAIL — every module page serves real data (fees, attendance, finance, payroll, library, transport, discipline, health, boarding, clubs, alumni, emis, audit, website, cctv, timetable, exams, graduation, waec, curriculum, certificates, shop, staffduty, cpd, appraisal, biometric, academic-control, early-warning, receivables, discounts, payment-plans, messages, sms, email, exam-studio/hall/timetable, accounts, budget, sessions, classes, parents, admissions, office, command, theme, siren, sync, ai-collections/remark, …)",
     "PASS", "agent-ctx/role-matrix.txt"),
    ("10", "Browser E2E (head session)",
     "landing loads; login via demo picker → app shell; dashboard live data (126 learners, ₵221k collected of ₵350k, 63% rate, arrears ₵129k, 91% attendance, 103 payments today); help panel opens at exactly half screen (640px on 1280vw) and conductor-guide screenshot renders (naturalWidth>0); Audit Trail UI shows F1 row; Ask Nyansapo copilot panel opens (morning-brief prompt); console 0 errors; mobile 375px no horizontal overflow (F3 hold)",
     "PASS", "qa3-*.png evidence set"),
]
for r in rows:
    ws.append(list(r))
for c in range(1, 6):
    ws.cell(1, c).fill = HDR; ws.cell(1, c).font = HDR_F
for i, r in enumerate(rows, start=2):
    fill = FIX_F if "after fix" in r[3] else PASS_F
    ws.cell(i, 4).fill = fill
    for c in range(1, 6):
        ws.cell(i, c).alignment = WRAP; ws.cell(i, c).border = THIN
widths = [5, 26, 58, 16, 34]
for i, w in enumerate(widths, 1):
    ws.column_dimensions[get_column_letter(i)].width = w
ws.freeze_panes = "A2"

# Sheet 2 — findings ledger (wave 3)
ws2 = wb.create_sheet("Findings Wave 3")
ws2.append(["ID", "Severity", "Finding", "Root cause", "Status"])
frows = [
    ("F5", "HIGH",
     "postPayrollRun debited EXPENSE_SALARIES + EXPENSE_EMPLOYER_SSNIT but credited only PAYE + employee SSNIT + bank net — Σcredit = gross < Σdebit = gross + employer, so postEntry refused every payroll posting as unbalanced and postPayrollRun swallowed the error: NO paid payroll run ever posted to the ledger",
     "the employer SSNIT credit line was never written; the posting spine's own balance check refused the entry, silently",
     "FIXED — credit PAYABLE_SSNIT for the employer portion too (same SSNIT trustee); verified Dr 3,123,315 = Cr 3,123,315"),
    ("F6", "Ops (sandbox)",
     "Corrupted turbopack fs cache after repeated OOM mid-write kills → boot-die loop: every restart recompiled everything and tripped the 2048MB turbopackMemoryLimit self-termination before Ready, even with 3GB RAM free",
     "watchdog restarts raced compiles; cache corruption compounded; browser+watchdog together exceeded headroom",
     "RECOVERED — browser closed, watchdog paused, .next cleared, clean cold compile with nothing else resident; watchdog loop restored"),
    ("T1", "Test debt",
     "test-fare-engine.sh expected route-base fares but riders resolve per-stop fares (reseeded data) — 6 false failures; smoke-sms-gateway.ts deleted the env key without invalidating the wave-90 provider-key cache — 2 false failures",
     "stale assumptions vs reseed + wave-90 caching",
     "FIXED — both harnesses updated; all suites now 14/14 and 39/39"),
]
for r in frows:
    ws2.append(list(r))
for c in range(1, 6):
    ws2.cell(1, c).fill = HDR; ws2.cell(1, c).font = HDR_F
for i, r in enumerate(frows, start=2):
    fill = FIX_F if r[4].startswith(("FIXED", "RECOVERED")) else OPS_F
    ws2.cell(i, 5).fill = fill
    for c in range(1, 6):
        ws2.cell(i, c).alignment = WRAP; ws2.cell(i, c).border = THIN
for i, w in enumerate([6, 12, 55, 45, 42], 1):
    ws2.column_dimensions[get_column_letter(i)].width = w
ws2.freeze_panes = "A2"

# Sheet 3 — session log
ws3 = wb.create_sheet("Session Log")
ws3.append(["When (UTC)", "Event"])
log = [
    ("2026-12-23 ~15:3x", "Wave 3 opens: state verified (login, control DB plans=3/tenants=1, seeds); F1 fix written (audit() in both modern fee paths) + live-verified (auditLog 61→63)"),
    ("2026-12-23 ~15:4x", "Role matrix run: 10 identities green, then auth rate-limiter 429s (by design) + OOM churn; watchdog loop daemon started"),
    ("2026-12-23 ~16:0x", "Safety-net cron ran on schedule: PAT reseeded, auto-commit 37b64c1 pushed (matrix artifacts); wave-3 paced matrix completed all remaining identities + negative probes"),
    ("2026-12-23 ~16:1x", "Module smokes: admissions 14/14; fare-engine 6 false failures → data-driven (stop fares) → harness fixed → 14/14; transport wave-75 all pass"),
    ("2026-12-23 ~16:2x", "SMS 37/39 → cache-invalidation test bug fixed → 39/39; payroll functional test written — exposed F5 (unbalanced payroll posting, silently refused) → F5 FIXED → 26/26"),
    ("2026-12-23 ~16:2x-16:3x", "Browser E2E blocked by boot-die loop (corrupted turbopack cache + 2048MB self-limit) → F6 recovery: clean cold compile; then full browser pass green (dashboard, help half-screen, guide screenshot, Audit Trail F1 row, copilot, console clean, 375px no overflow)"),
    ("2026-12-23 ~16:4x", "Tracker rebuilt (this workbook); commits + push; session report"),
]
for r in log:
    ws3.append(list(r))
for c in range(1, 3):
    ws3.cell(1, c).fill = HDR; ws3.cell(1, c).font = HDR_F
for i, w in enumerate([22, 100], 1):
    ws3.column_dimensions[get_column_letter(i)].width = w
for i in range(2, len(log) + 2):
    ws3.cell(i, 2).alignment = WRAP; ws3.cell(i, 1).border = THIN; ws3.cell(i, 2).border = THIN
ws3.freeze_panes = "A2"

wb.save(OUT)
print("SAVED", OUT)
