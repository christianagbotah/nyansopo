# Wave 79 — Strict legacy CI3 print templates

## What shipped
The school's three mission-critical end-of-term prints now use their OLD
CI3 (iEduPro) templates VERBATIM — same CSS, same layout, same wording:

1. **Exam end-of-term sheet** ← `views/backend/admin/terminal_report_print.php`
   `LegacyTerminalReportSheet` (src/components/legacy-prints.tsx): Times New
   Roman, double-rule header, TERMINAL REPORT CARD, bordered student-info
   block with dotted values, 30/70 two-tier scores table, hardcoded WAEC
   A1–F9 grade bands + colour chips, subject remarks (Excellent ≥75 …),
   TOTAL/AVERAGE row, SUMMARY grid (position / attendance / conduct /
   attitude), class-teacher + headmaster remark boxes, signature section,
   grading-system footer. Default sheet style in reports.tsx ("Legacy CI3"
   button first) for both single + bulk class printing.

2. **Receipts** ← `views/backend/admin/receipt.php`
   `LegacyReceiptDocument`: Courier New monospace, 80mm bordered counter
   receipt, OFFICIAL RECEIPT black badge, info rows (Receipt No / Invoice
   No / Student / Class / Year|Term / Paid On / Discount Applied),
   S/N·ITEM·AMOUNT table, AMOUNT PAID shaded total, Balance Due vs Credit
   Balance rows, CREDIT CREATED block, Payment Method + Cashier + dotted
   signature line, motto + THANK YOU! + "computer generated" footer,
   ARREARS / MULTI-INVOICE watermarks, 80mm thermal + 130mm A4 print
   media queries. "LEGACY" is the new default receipt style (server
   preferredStyle fallback, settings dropdown, fees ReceiptDialog) — all
   four receipt types (invoice / daily / POS / transport) inherit it.
   Also fixed a pre-existing bug: the style buttons never switched
   because the server style always won (now an explicit pick overrides).

3. **End-of-term bills** ← `creche_bill.php` + `creche_bill_landscape.php`
   `LegacyBillsPortrait` (A5 148×210mm, 3 bills per screen) and
   `LegacyBillsLandscape` (A5 landscape, two-column arrears/next-term
   grid, "No Outstanding Arrears" green row, 2 per screen): gradient
   section titles, red Terminal Bills badge, school letterhead
   (location|phone, box|digital address), gradient student-info block,
   Outstanding Arrears (past-term invoice rows "[Term X | YYYY]" +
   Feeding/Classes/Transport daily arrears), Next Term Bills (gross
   items, Subtotal Before Discount, Discount, Total), credit-aware
   TOTAL AMOUNT DUE (yellow subtotal + green LESS: Prepaid Credit
   Applied), 60%-settlement footer note with first phone number,
   prev/next pagination + arrow-key nav, full B&W print conversion
   (@page A5 portrait/landscape margin 0). Finance ▸ Terminal bills now
   renders these exclusively; portrait/landscape toggle preserved.

## API reshape (`terminal-bills` action, ops/finance)
Legacy data model mirroring the CI3 controller's $students_data:
- ALL invoices per scope (past terms → arrears rows; current term →
  next-term items at gross; fully-settled invoices excluded, CI3 skips
  due ≤ 0; learners with nothing to bill get no page)
- daily arrears split by service category: MEAL|DRINK|CARE → feeding,
  CLASS → classes, TRANSPORT → transport (CI3 feeding_owe etc.)
- studentCredit from StudentCredit sums; school letterhead from School
  + system.boxNumber / system.digitalAddress settings with fallbacks
- feeCategory ALL|INVOICE|DAILY filtering preserved

## Verification (browser, live)
- Portrait: 98 pages, 3 visible per screen, exactly 148.0×210.0mm;
  header/sections/60%-note verbatim; Next/Prev buttons + page-info work
- Landscape: 210×148mm, 2-col grid, "No Outstanding Arrears" row,
  Next Term Bills with 7 items → Total 3,360.00 + grand total
- Terminal report: Times New Roman, 12 subjects, "Career Technology
  0.0 0.0 68.0 B3 Very Good", summary (801.0 / 72.8% / 1 of 13),
  both remark boxes; Legacy CI3 default style button
- Receipt: Courier New 80mm (302px), OFFICIAL RECEIPT, items table,
  AMOUNT PAID 2,460.00, "Cash + MTN MoMo" method, cashier, motto
  footer; style switch Legacy → A5 → Legacy works
- bun run lint clean; dev.log no new errors

## Gotchas found during porting
- CSS ORDER MATTERS: the PHP defines `page {…}` first and
  `@media screen { page { display:none } }` after — reversing the order
  lets the base `display:flex` defeat the hide rule (all 98 pages joined
  one flex line and shrank to 75px). The per-orientation page rule is
  injected BEFORE the shared block.
- The PHP's fixed-position print/pagination chrome (bottom-center
  overlay) covers the app sidebar when embedded — kept the look but
  made them in-flow at the foot of the bills.
- flex-shrink: 0 on `page` preserves 148mm width inside the app shell
  (the PHP relied on wide standalone popup windows).
- 4 GB sandbox OOM-kills next-server while Chrome + 98-page bill DOM
  are both live — verify with a single class, close the browser while
  the watchdog revives the server.

## Files
- NEW src/components/legacy-prints.tsx (the four strict ports)
- finance.tsx (TerminalBillsTab → LegacyBills*; old TerminalBill removed)
- reports.tsx (SheetStyle + "legacy" default + render branches)
- receipts.tsx (LEGACY style + branch + default first in RECEIPT_STYLES)
- receipt-payload.ts (LEGACY in type + preferredStyle fallback default)
- [resource]/route.ts (LEGACY allowed in receipts.style save + default)
- settings.tsx (LEGACY option in both receipt-style selects + defaults)
- fees.tsx (ReceiptDialog override fix, dead receiptStyle state removed)
- ops/finance/route.ts (terminal-bills reshape)

Screenshots: agent-ctx/w79-{bill-portrait,bill-landscape,terminal-report,
receipt-legacy}.png
