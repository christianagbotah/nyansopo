#!/usr/bin/env python3
# Build the Nyansapo production-readiness test tracker (xlsx).
# Sheet 1: Test Tracker — every module smoke-tested in session 1 (2026-12-20)
# Sheet 2: Deep Test Plan — batch-2 dimensions still to run
# Sheet 3: Session Log — environment + run history
import sys, os
XLSX_SKILL_DIR = "/home/z/my-project/skills/xlsx"
for sub in [XLSX_SKILL_DIR, os.path.join(XLSX_SKILL_DIR, "templates")]:
    if sub not in sys.path:
        sys.path.insert(0, sub)
from base import *  # design tokens, style factories
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter

OUT = "/home/z/my-project/download/Nyansapo-Production-Readiness-Test-Tracker.xlsx"

# ────────────────────────────────────────────────────────────
# Session-1 results (2026-12-20, CI production bundle run 50514218862)
# ────────────────────────────────────────────────────────────
SECTIONS = [
    ("Overview", ["Command Center", "Dashboard"]),
    ("Cashier", ["Cashier Console — Fee collection portal", "Cashier Console — My collections",
                 "Cashier Console — Daily summary", "Cashier Console — Print receipts"]),
    ("Portals", ["Conductor Portal", "My Staff Portal"]),
    ("People", ["Students", "Admissions & Transfers", "Staff Attendance & Duty", "Attendance Devices",
                "NTC Licences & CPD", "Staff Appraisals", "Front Office"]),
    ("Student billing", ["Fees & Billing", "MoMo & Payment Links", "Daily Services & Tuck",
                         "Transportation", "Boarding Houses", "School Shop"]),
    ("Academics", ["Attendance", "Discipline & Conduct", "Health & Sick Bay", "Guidance & Counselling",
                   "Clubs & Societies", "Classes & Timetable", "Timetable Intelligence", "Gradebook",
                   "Homework & Assignments", "Results & Report Cards", "Early-Warning Radar",
                   "Certificates & Documents", "Graduation Center", "Curriculum & Notes",
                   "Exams & Reports", "Online Exams", "WAEC Candidacy", "Library"]),
    ("Finance & comms", ["Finance & Analytics", "Accounts & Ledger", "Budgets & Fiscal Years",
                         "HR & Payroll", "Inventory & Stores", "SMS Centre", "Messages", "AI Assistant"]),
    ("System & admin", ["Website", "Siren & Bells", "Office Suite", "Settings", "Audit Trail",
                        "EMIS Returns", "Sync Center", "Setup & Import"]),
    ("Public surface", ["Landing page (/)", "Login (head@nyansapo.gh)", "Public site (/site/GEA)",
                        "Booking (/appoint/GEA)", "Invoice share (/invoice/{id})",
                        "Pay link (/pay/{ref} + API)", "Statement share (/statement/{token})"]),
]

# (module label, rendered-as h1, evidence screenshot or note)
RENDERED = {
    "Command Center": ("Good evening, Mensah", "w143-prod-landing.png"),
    "Dashboard": ("Golden Excellence Academy", ""),
    "Cashier Console — Fee collection portal": ("Cashier Console · portal tab", ""),
    "Cashier Console — My collections": ("Cashier Console · collections tab", ""),
    "Cashier Console — Daily summary": ("Cashier Console · summary tab", ""),
    "Cashier Console — Print receipts": ("Cashier Console · receipts tab", ""),
    "Conductor Portal": ("Conductor Portal (riders + taps)", ""),
    "My Staff Portal": ("My Staff Portal — Madam Grace Mensah", ""),
    "Students": ("Students", ""),
    "Admissions & Transfers": ("Admissions & Transfers", "w143-mod-admissions.png"),
    "Staff Attendance & Duty": ("Staff Attendance & Duty", ""),
    "Attendance Devices": ("Attendance Devices", ""),
    "NTC Licences & CPD": ("NTC Licences & CPD", ""),
    "Staff Appraisals": ("Staff Appraisals", ""),
    "Front Office": ("Front Office", "w143-frontoffice-ok.png"),
    "Fees & Billing": ("Fees & Billing", ""),
    "MoMo & Payment Links": ("MoMo & Payment Links", ""),
    "Daily Services & Tuck": ("Daily Services & Tuck", ""),
    "Transportation": ("Transportation", ""),
    "Boarding Houses": ("Boarding Management", "w143-mod-boarding.png"),
    "School Shop": ("School Shop", "w143-mod-shop.png"),
    "Attendance": ("Attendance Register", "w143-mod-attendance.png"),
    "Discipline & Conduct": ("Discipline & Conduct", ""),
    "Health & Sick Bay": ("Health & Wellness Clinic", ""),
    "Guidance & Counselling": ("Guidance & Counselling", ""),
    "Clubs & Societies": ("Clubs & Societies", "w143-mod-clubs.png"),
    "Classes & Timetable": ("Classes & Timetable", ""),
    "Timetable Intelligence": ("Timetable Intelligence", ""),
    "Gradebook": ("Gradebook", "w143-mod-gradebook.png"),
    "Homework & Assignments": ("Homework & Assignments", ""),
    "Results & Report Cards": ("Results & Report Cards", "w143-mod-results.png"),
    "Early-Warning Radar": ("Early-Warning Radar", ""),
    "Certificates & Documents": ("Certificates & Documents", ""),
    "Graduation Center": ("Graduation Center", "w143-mod-graduation.png"),
    "Curriculum & Notes": ("Curriculum & Lesson Notes", ""),
    "Exams & Reports": ("Exams & Terminal Reports", "w143-mod-exams-reports.png"),
    "Online Exams": ("Online Exams", ""),
    "WAEC Candidacy": ("WAEC Candidacy", ""),
    "Library": ("Library", "w143-mod-library.png"),
    "Finance & Analytics": ("Finance & Analytics", ""),
    "Accounts & Ledger": ("Accounts & Ledger", ""),
    "Budgets & Fiscal Years": ("Budgets & Fiscal Years", "w143-mod-budgets.png"),
    "HR & Payroll": ("HR & Payroll", "w143-mod-payroll.png"),
    "Inventory & Stores": ("Inventory & Stores", ""),
    "SMS Centre": ("SMS Centre", ""),
    "Messages": ("Messages", ""),
    "AI Assistant": ("AI Assistant", "w143-mod-ai-center.png"),
    "Website": ("Public Website", "w143-mod-website.png"),
    "Siren & Bells": ("Siren & Bells", ""),
    "Office Suite": ("Nyansapo Office", "w143-mod-office.png"),
    "Settings": ("School Settings", ""),
    "Audit Trail": ("Audit Trail", "w143-mod-audit.png"),
    "EMIS Returns": ("EMIS Returns", ""),
    "Sync Center": ("Sync Center", "w143-mod-sync-center.png"),
    "Setup & Import": ("Setup & Data Import", ""),
    "Landing page (/)": ("Nyansapo — School Management Cloud for Ghana", "w143-prod-landing.png"),
    "Login (head@nyansapo.gh)": ("Signed-in console, 0 errors", ""),
    "Public site (/site/GEA)": ("HTTP 200", ""),
    "Booking (/appoint/GEA)": ("HTTP 200", ""),
    "Invoice share (/invoice/{id})": ("HTTP 200", ""),
    "Pay link (/pay/{ref} + API)": ("HTTP 200 page + API 200", ""),
    "Statement share (/statement/{token})": ("HTTP 404 invalid token (graceful)", ""),
}

wb = Workbook()

# ════════════════════ Sheet 1: Test Tracker ════════════════════
ws = wb.active
ws.title = "Test Tracker"
headers = ["#", "Section", "Module / Surface", "Rendered As", "Smoke Render", "Console Errors",
           "Evidence Screenshot", "Status"]
last_col = len(headers) + 1
setup_sheet(ws, title="Nyansapo v1.0.0 — Production-Readiness Test Tracker", last_col=last_col)

for col_idx, header in enumerate(headers, start=2):
    ws.cell(row=4, column=col_idx, value=header)
style_header_row(ws, row_num=4, col_start=2, col_end=last_col)

rows = []
for section, modules in SECTIONS:
    for m in modules:
        rendered, shot = RENDERED.get(m, ("", ""))
        rows.append([section, m, rendered, "PASS", 0, shot or "—", "PASS"])

data_start = 5
for i, row_data in enumerate(rows):
    r = data_start + i
    values = [i + 1] + row_data
    for col_idx, value in enumerate(values, start=2):
        ws.cell(row=r, column=col_idx, value=value)
    style_data_row(ws, row_num=r, col_start=2, col_end=last_col, row_index=i)
    # status cell styling: green accent
    sc = ws.cell(row=r, column=2 + 7)  # Status col (H)
    sc.font = Font(name=FONT_NAME, size=11, color=ACCENT_POSITIVE)
    sc.alignment = Alignment(horizontal="center", vertical="center")
    err_cell = ws.cell(row=r, column=2 + 5)
    err_cell.alignment = Alignment(horizontal="center", vertical="center")

data_end = data_start + len(rows) - 1

# Summary block (live COUNTIF formulas — workbook is opened in Excel)
total_row = data_end + 1
ws.cell(row=total_row, column=2, value="Totals")
ws.cell(row=total_row, column=5, value="=COUNTIF(G5:G%d,\"PASS\")&\" / \"&COUNTA(G5:G%d)" % (data_end, data_end))
ws.cell(row=total_row, column=6, value="=SUM(G5:G%d)" % data_end)
ws.cell(row=total_row, column=8, value="=COUNTIF(I5:I%d,\"PASS\")&\" / \"&COUNTA(I5:I%d)" % (data_end, data_end))
style_total_row(ws, row_num=total_row, col_start=2, col_end=last_col)
# header labels for summary cells
ws.cell(row=total_row + 1, column=5, value="smoke-rendered / checked")
ws.cell(row=total_row + 1, column=6, value="total console errors")
ws.cell(row=total_row + 1, column=8, value="statuses PASS")
for c in (5, 6, 8):
    ws.cell(row=total_row + 1, column=c).font = font_caption()

# note row
note_row = total_row + 3
ws.cell(row=note_row, column=2,
        value="Session 1 (2026-12-20): production bundle built by CI (run 50514218862), served locally, "
              "swept end-to-end via headless Chromium as head@nyansapo.gh (Golden Excellence Academy). "
              "Smoke = module loads, renders its primary view, zero console errors during visit.")
ws.cell(row=note_row, column=2).font = font_caption()
ws.merge_cells(start_row=note_row, start_column=2, end_row=note_row, end_column=last_col)
ws.cell(row=note_row, column=2).alignment = Alignment(horizontal="left", vertical="top", wrap_text=True)
ws.row_dimensions[note_row].height = 40

auto_fit_columns(ws, min_width=8, max_width=40, header_row=4, data_start_row=5)
ws.freeze_panes = "D5"

# ════════════════════ Sheet 2: Deep Test Plan ════════════════════
ws2 = wb.create_sheet("Deep Test Plan")
headers2 = ["#", "Area", "Deep Test (batch 2+)", "What to Verify", "Status", "Findings"]
last_col2 = len(headers2) + 1
setup_sheet(ws2, title="Batch 2+ — Deep Functional Tests (pending)", last_col=last_col2)
for col_idx, header in enumerate(headers2, start=2):
    ws2.cell(row=4, column=col_idx, value=header)
style_header_row(ws2, row_num=4, col_start=2, col_end=last_col2)

deep_tests = [
    ("Students", "Admit → edit → transfer → graduate lifecycle", "Full CRUD + status transitions + audit entries appear"),
    ("Students", "QR scanner + student profile deep-links", "Scanner opens, profile tabs render, guardian info"),
    ("Fees & Billing", "Bill item → structure → invoice → receipt chain", "Create invoice for a class, post payment, receipt PDF prints"),
    ("Fees & Billing", "Bulk invoice actions + arrears chase", "Bulk SMS/print, discount application, aging buckets correct"),
    ("Fees & Billing", "Drive list + credits", "Drive-list route print, credit ledger posts to invoices"),
    ("Cashier Console", "End-of-day reconciliation", "Collections vs receipts vs summary match; day close"),
    ("MoMo & Payment Links", "Create link → simulated pay → auto-apply", "Link lands in PaymentRequest, pay page 200, auto-applies to invoice"),
    ("Daily Services", "Counter POS charge + wallet deduction", "POS posts charge, wallet balance decrements, ledger consistent"),
    ("Attendance", "Register marking → monthly register → analytics", "Marks persist, monthly % correct, trend reflects marks"),
    ("Attendance Devices", "Biometric terminal sync simulation", "Terminal pulse, staff map, event ingest"),
    ("Gradebook", "Marks entry → validation → publish", "Out-of-range rejected, class average, publish locks sheet"),
    ("Results & Report Cards", "Terminal report build + print", "Report card PDF renders GES format with grading bands"),
    ("Exams & Reports", "Exam creation → scores → terminal reports", "Exam workflow end-to-end, class teacher remarks"),
    ("Online Exams", "Student exam sitting + auto-marking", "Timer, submission, objective auto-score"),
    ("Admissions", "Wizard admit → student created", "Wizard completes, student appears in directory with index"),
    ("HR & Payroll", "Payroll run → payslip", "Run computes gross/net, payslip prints, audit logged"),
    ("Staff Appraisals", "Appraisal cycle scoring", "Rate staff, aggregate score, period lock"),
    ("Payroll / RBAC", "Role permission matrix", "Teacher login sees only gated modules; RBAC edits persist"),
    ("Multi-role", "Login as teacher / cashier / parent / student", "Portal views + module gating per role (seeded accounts)"),
    ("SMS Centre", "Compose → queue → send (sandbox)", "Message queues, credit ledger, delivery states"),
    ("Messages", "Broadcast + thread reply", "Threads render, unread counts, attachments"),
    ("Transportation", "Run sheet + conductor taps", "Run sheet print, boarding taps persist, rider counts"),
    ("Boarding", "Room allocation + roll call", "Allocate student to room, roll call marks, capacity guard"),
    ("Inventory", "Stock item → issue → reorder alert", "Issue decrements stock, low-stock alert triggers"),
    ("School Shop", "Order → payment → fulfilment", "Shop order flow against wallet/cash"),
    ("Accounts & Ledger", "Journal posting → trial balance", "Double-entry balances, TB debits = credits"),
    ("Budgets", "Budget line vs actual variance", "Variance % matches ledger actuals; year close blocks edits"),
    ("Finance & Analytics", "Charts reflect posted data", "Figures agree with ledger + fees modules"),
    ("Website", "Edit hero/news → publish to /site/GEA", "Public site reflects edits; contact inbox receives test message"),
    ("Siren & Bells", "Trigger bell schedule", "Event fires on schedule, history logs"),
    ("Office Suite", "Doc edit + export", "Editor loads, export/download works"),
    ("Settings", "Term/fee-day/gating changes propagate", "Change term → dashboards + invoices respect it"),
    ("Audit Trail", "Action attribution", "Actions from today appear with correct actor + timestamps"),
    ("EMIS Returns", "Generate census return", "Return compiles from live data, export opens"),
    ("Sync Center", "Offline queue + conflict resolution", "Go offline, queue action, flush, resolve seeded conflicts"),
    ("Setup & Import", "CSV import students", "Import 5 students, validation errors reported"),
    ("AI Assistant", "Copilot Q&A on live data", "Answers cite school data, guardrails on unrelated topics"),
    ("Early-Warning Radar", "Risk flags update", "Flags from attendance+grades, drill-down opens student"),
    ("Certificates", "Generate + print certificate", "Certificate renders with student data, print preview"),
    ("Library", "Catalogue → issue → return", "Issue decrements copies, overdue flags, return restores"),
    ("WAEC", "Candidacy registration export", "Registered candidates export in WAEC format"),
    ("Help Center", "F1 help per module", "Help panel opens with module-specific guides"),
    ("Mobile/PWA", "Phone viewport + install prompt", "Key modules usable at 390px, PWA installs"),
    ("Offline PWA", "Offline register + queue", "Offline marking queues, flush on reconnect"),
    ("Print suite", "All legacy prints (report sheets, receipts, lists)", "Print portal renders each legacy document type"),
    ("Multi-tenant", "Switch school GEA → GKA", "Data isolation: no cross-school leakage in lists"),
    ("Load", "Large class (60 learners) module render", "Registers/grids render < 3s, no timeout"),
]

for col_idx, header in enumerate(headers2, start=2):
    pass
data2_start = 5
for i, row_data in enumerate(deep_tests):
    r = data2_start + i
    values = [i + 1] + list(row_data) + ["", ""]
    values[4] = "PENDING"  # col F = Status (B=#, C=Area, D=Test, E=Verify, F=Status, G=Findings)
    for col_idx, value in enumerate(values, start=2):
        ws2.cell(row=r, column=col_idx, value=value)
    style_data_row(ws2, row_num=r, col_start=2, col_end=last_col2, row_index=i)
    sc = ws2.cell(row=r, column=2 + 4)
    sc.font = Font(name=FONT_NAME, size=11, color=ACCENT_WARNING)
    sc.alignment = Alignment(horizontal="center", vertical="center")

note2 = data2_start + len(deep_tests) + 2
ws2.cell(row=note2, column=2,
         value="Deep tests run module-by-module in follow-up sessions; the smoke sweep (Sheet 1) is the "
               "gate before each deep pass. Update Status to PASS/FAIL and log findings as we go.")
ws2.cell(row=note2, column=2).font = font_caption()
ws2.merge_cells(start_row=note2, start_column=2, end_row=note2, end_column=last_col2)
auto_fit_columns(ws2, min_width=8, max_width=46, header_row=4, data_start_row=5)
ws2.freeze_panes = "D5"

# ════════════════════ Sheet 3: Session Log ════════════════════
ws3 = wb.create_sheet("Session Log")
headers3 = ["Session", "Date (UTC+8)", "Build Under Test", "Environment", "Scope", "Result"]
last_col3 = len(headers3) + 1
setup_sheet(ws3, title="Testing Session Log", last_col=last_col3)
for col_idx, header in enumerate(headers3, start=2):
    ws3.cell(row=4, column=col_idx, value=header)
style_header_row(ws3, row_num=4, col_start=2, col_end=last_col3)

sessions = [
    ["S1", "2026-12-20 00:30–01:30", "CI run 50514218862 (wave 142, 6205216)",
     "Production standalone server (bun server.js, PG 5433) + headless Chromium",
     "Landing, login, all 53 nav modules, 4 cashier tabs, 5 public routes — smoke sweep",
     "ALL PASS — 0 console errors across ~60 navigations"],
]
for i, row_data in enumerate(sessions):
    r = 5 + i
    for col_idx, value in enumerate(row_data, start=2):
        ws3.cell(row=r, column=col_idx, value=value)
    style_data_row(ws3, row_num=r, col_start=2, col_end=last_col3, row_index=i)

env_note = 5 + len(sessions) + 2
ws3.cell(row=env_note, column=2,
         value="Environment notes: 4GB sandbox cannot finish `next build` (Turbopack OOM) — production "
               "bundle is built by CI (ci.yml artifact `nyansapo-standalone`, 7-day retention) and "
               "downloaded via scripts/prod-server-from-ci.sh. Dev-mode testing is the fallback.")
ws3.cell(row=env_note, column=2).font = font_caption()
ws3.merge_cells(start_row=env_note, start_column=2, end_row=env_note, end_column=last_col3)
auto_fit_columns(ws3, min_width=10, max_width=44, header_row=4, data_start_row=5)

wb.properties.creator = "Z.ai"

# print setup: landscape, fit to width (wide tracker paginates cleanly)
for sheet in (ws, ws2, ws3):
    sheet.page_setup.orientation = "landscape"
    sheet.page_setup.fitToWidth = 1
    sheet.page_setup.fitToHeight = 0

os.makedirs(os.path.dirname(OUT), exist_ok=True)
wb.save(OUT)
print("saved", OUT, "| tracker rows:", len(rows), "| deep tests:", len(deep_tests))
