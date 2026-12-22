#!/usr/bin/env python3
# Deep-test wave (batch 2) results tracker — session of 2026-12-22.
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

OUT = "/home/z/my-project/download/Nyansapo-Deep-Test-Tracker-2026-12-22.xlsx"

HDR = PatternFill("solid", fgColor="1B4332")
HDR_F = Font(color="FFFFFF", bold=True, size=11)
PASS_F = PatternFill("solid", fgColor="D8F3DC")
FIND_F = PatternFill("solid", fgColor="FFF3BF")
FIX_F = PatternFill("solid", fgColor="FFE5B4")
THIN = Border(bottom=Side(style="thin", color="CCCCCC"))
WRAP = Alignment(wrap_text=True, vertical="top")

wb = Workbook()

# Sheet 1 — deep-test results
ws = wb.active
ws.title = "Deep Test Results"
ws.append(["#", "Dimension", "Steps exercised", "Result", "Notes / evidence"])
rows = [
    ("1", "Fee chain (daily)", "pos-collect per-item → settlement FIFO → receipt payload → reprint; arrears 8.30→7.50; journal Dr/Cr balanced (DAILY); void → charges re-armed + JE VOIDED + audit VOID", "PASS", "RCP-2026-00499 live-tested end-to-end"),
    ("1b", "Fee chain (invoice)", "record-payment MoMo ₵1,000 → invoice UNPAID→PARTIAL; INVOICE_PAYMENT receipt; FEES journal balanced", "PASS", "INV-2026-0006"),
    ("2", "Attendance", "save-register 8 marks mixed statuses; CI3 absence charge rule (OWED→WAIVED, PAID→prepaid credit); partial re-save; validation guards (EXCUSED reason, bad status); analytics summary correct", "PASS", "reinstatement respects opt-in gate by design — money held as item prepaid"),
    ("3", "Gradebook → publish", "create-assessment → save-marks (6) → compute (6 results, A1 band, rank 1) → governance (draft publish 423) → submit → approve → publish (6 results + 11 cards published)", "PASS", "full CI3 state machine verified"),
    ("4", "RBAC gating", "teacher 200/403 payroll; cashier 200/403 register; parent 200/403 ops; proprietor saas 200/403 ops; super tenants 200 (after control-DB restore)/403 school ops", "PASS", "F2 fixed during run"),
    ("5", "Multi-tenant isolation", "GKA head: own dashboard 200; GEA students 403; GEA register write 403 'you cannot operate this school'", "PASS", "cross-tenant read AND write blocked"),
    ("6", "Print suite", "receipt reprint (INVOICE_PAYMENT/LEGACY) 200; report-cards payload 11 cards 200; timetable payload (slots/clashes/covers) 200", "PASS", "PDF generation is client-side print view"),
    ("7", "Public surface", "/site/GEA 200 correct title; /appoint/GEA 200; /invoice/{id} 200 shows INV-2026-0006; /statement/{bogus} graceful 404; /pay/{bogus} 'invalid'", "PASS", ""),
    ("8", "Mobile viewport", "375px: landing no overflow; app-shell top bar overflowed 400>375 (avatar chip pushed) — F3 FIXED (AI quick-open hidden below sm, wave-63 precedent); desktop 1280 unchanged; 0 console errors", "PASS (after fix)", "commit bd1cf8b pushed + verified"),
]
for r in rows:
    ws.append(list(r))
for c in range(1, 6):
    ws.cell(1, c).fill = HDR; ws.cell(1, c).font = HDR_F
for i, r in enumerate(rows, start=2):
    tag = r[3]
    fill = FIX_F if "after fix" in tag else PASS_F
    ws.cell(i, 4).fill = fill
    for c in range(1, 6):
        ws.cell(i, c).alignment = WRAP; ws.cell(i, c).border = THIN
widths = [5, 22, 55, 14, 40]
for i, w in enumerate(widths, 1):
    ws.column_dimensions[get_column_letter(i)].width = w
ws.freeze_panes = "A2"

# Sheet 2 — findings ledger
ws2 = wb.create_sheet("Findings")
ws2.append(["ID", "Severity", "Finding", "Root cause", "Status"])
frows = [
    ("F1", "Low-Med", "Fee collections through the portal per-item path (pos-collect with items) and the invoice record-payment path write dailyFeeAudit + journal but NOT the general auditLog — Audit Trail module shows nothing for them", "legacy single-amount daily path calls audit(); the two modern paths never did", "OPEN — suggest audit() call in both branches"),
    ("F2", "Ops", "GET /api/platform/tenants 500 — control-plane DB nyansapo_control missing after recycle+reseed", "reseed-chain.sh restores the main DB only; init-control.sh is a separate step", "FIXED during run (init-control.sh; CONTROL: ok, plans=3 tenants=1)"),
    ("F3", "Medium", "App-shell top bar horizontal overflow 25px at 375px viewport (mobile dashboard)", "standalone AI Assistant button missing the wave-63 'hidden below sm' treatment its sibling copilot button already had", "FIXED — commit bd1cf8b, pushed"),
    ("F4", "Ops", "Sandbox recycles keep wiping ~/.git-credentials + gh-token.log mid-session (2nd wipe today at ~15:5x UTC)", "cron metadata survives, home-dir files do not", "RE-STORED from cron message; cron 583275 already handles reseed"),
]
for r in frows:
    ws2.append(list(r))
for c in range(1, 6):
    ws2.cell(1, c).fill = HDR; ws2.cell(1, c).font = HDR_F
for i, r in enumerate(frows, start=2):
    fill = FIX_F if r[4].startswith(("FIXED", "RE-STORED")) else FIND_F
    ws2.cell(i, 5).fill = fill
    for c in range(1, 6):
        ws2.cell(i, c).alignment = WRAP; ws2.cell(i, c).border = THIN
for i, w in enumerate([6, 10, 52, 45, 34], 1):
    ws2.column_dimensions[get_column_letter(i)].width = w
ws2.freeze_panes = "A2"

# Sheet 3 — session log
ws3 = wb.create_sheet("Session Log")
ws3.append(["When (UTC)", "Event"])
log = [
    ("2026-12-22 ~14:20", "Phase 0: login OK (head@nyansapo.gh); new school id cmxyu1kt9000zsumiw2srtnp0; DB found wiped again by morning recycle → reseed-chain ALL SEEDS OK (10 schools)"),
    ("2026-12-22 14:20–15:30", "Deep tests 1–3 run via API (fee chain, attendance, gradebook→publish) — all pass; F1 recorded"),
    ("2026-12-22 15:3x", "Dev server OOM-killed 1st time (documented 4GB ceiling); restarted"),
    ("2026-12-22 15:5x", "RBAC matrix: 5 roles checked; /api/platform/tenants 500 → F2 control-DB missing → init-control.sh fixed it"),
    ("2026-12-22 16:1x", "Multi-tenant isolation (GKA vs GEA) — blocked correctly both ways; print suite + public surface pass"),
    ("2026-12-22 16:3x", "Mobile burst: app-shell OOM-killed server twice during compile bursts (sandbox ceiling, not app defect); F3 found via eval probes"),
    ("2026-12-22 16:4x", "F3 fixed (app-shell AI button hidden below sm); verified 375px no-overflow + desktop unchanged; lint clean; commit bd1cf8b pushed+verified"),
    ("2026-12-22 17:0x", "Tracker rebuilt (this workbook); session report delivered"),
]
for r in log:
    ws3.append(list(r))
for c in range(1, 3):
    ws3.cell(1, c).fill = HDR; ws3.cell(1, c).font = HDR_F
for i, w in enumerate([22, 95], 1):
    ws3.column_dimensions[get_column_letter(i)].width = w
for i in range(2, len(log) + 2):
    ws3.cell(i, 2).alignment = WRAP; ws3.cell(i, 1).border = THIN; ws3.cell(i, 2).border = THIN
ws3.freeze_panes = "A2"

wb.save(OUT)
print("SAVED", OUT)
