# Wave 92 — iEduPro student_dashboard + fee_collection_portal parity

User ask: *"have you seen the student_dashboard, fee_collection_portal and each
menu item in the admin and cashier and teacher navigation.php in the legacy
ci3 project? you need to implement everything in the student_dashboard.php and
fee_collection_portal.php including the view attendance of the student and all
the details on the student_dashboard view."*

Two full audits (admin/cashier/teacher navigation parity, fee-collection
portal parity) confirmed ~85–90 % coverage already; this wave closed every
remaining gap in the two named views plus the menu-parity residuals.

## 1. Learner portal — every legacy student sidebar page (student-portal.tsx)

New tabs, all fed by the extended `GET /ops/portal?view=student`:

| Legacy page (CI3) | New tab | What it does |
|---|---|---|
| `student_dashboard.php` "General Information" | Overview strip | Active students / Teachers / Active parents / Present today (school-wide counters) |
| `student_dashboard.php` fullCalendar | Overview "Event schedule" | Month grid with notice events + every student & teacher birthday, day-click dialog, legend |
| `teacher_list.php` | Teachers | Class teacher + subject-teacher cards with the subjects each teaches |
| `subject.php` | Subjects | Subject cards (code, core badge, teachers) from the class timetable |
| `invoice.php` + `pay_invoice.php` | Fees & receipts | Invoices with line items, discount/paid/balance, receipts (RCP no, method, received-by), online pay (MoMo prompt / payment link with live status polling), wallet top-up |
| `attendance_report_view.php` | Attendance month view | Month calendar grid colour-coded P/L/A/S/E with letters, legend, month stats (present/late/absent/days/rate), navigation, all-time summary |
| `study_material.php` | Study material | Notes/resources per class with body, description, external links |
| `academic_syllabus.php` | Syllabus | GES scheme-of-learning topics grouped by subject (week, strand › sub-strand, content standard, completed strike-through) |
| `transport.php` | Transport | Route, vehicle, driver + phone, pickup/drop stops, trip fare, wallet balance, recent boardings |
| `noticeboard.php` | Noticeboard | Full announcement list (was top-6 in overview only) |
| `manage_profile.php` | Account | Profile details table (index, class, DOB, admitted, guardian, hometown, blood group, allergies) + self-service password change |

Backend additions in `ops/portal/route.ts` (student view): `stats`,
`calendar` (notices + birthday mm-dd lists), `subjects`, `teachers`,
`studyMaterials`, `syllabus`, `examTimetable`, `transport` (+boardings),
`invoices` (items + non-voided receipts), `profile`, 400-record attendance
history, `paymentsProviders`. `ownStudent()` now accepts the signed-in
learner for `fees.pay-online` / `wallet.topup` / `payment.check` (learner
self-pay parity). New `account.change-password` action (verify current,
scrypt-hash new, rate-limited 5/10min, audit-trailed) for every portal role.

Sidebar + Start-search: `STUDENT_MENU` grown from 8 → 16 entries (Home /
Academics / School life / Me), `page-index.ts` deep-links for every tab.

## 2. Fee collection portal (fee-collection-portal.tsx + ops/daily) — P0 gaps

1. **Today's collections** panel (legacy L1119–1127): school-wide feed for
   the day (up to 200 rows: time, learner, classroom, per-item breakdown,
   method, amount, receipt no), text filter (name/class/receipt), per-row
   **Print** (receipt-payload → receipt dialog) and **Edit**
   (void-&-re-take, cross-learner). Hidden when nothing collected yet.
2. **30-second auto-refresh** of the KPI strip + today feed (in-flight
   guarded, offline-skipped).
3. **In-portal wallet top-up** (legacy L1113–1115): prepaid/transport credit
   dialog — cash at counter, banks instantly, wallet cards reload.
4. **Auto-check suppression** when today's charge is already `PAID` — a
   wallet-settled item can never be auto-ticked into an unwanted advance.
5. **Weekly expected/unpaid report** (legacy water_weekly_report): WKLY KPI
   cards open a dialog with expected/paid/unpaid/waived counts, expected
   total, collected total, unpaid roster (rate + arrears) and print.
6. **Server-side future-date guard** on `pos-collect` / `record-presence`
   (400 "Payment date cannot be in the future"; backdating still allowed).
7. **"No rates configured" amber alert** with deep link to Daily Services →
   rates (distinguished from "no fee modules for this learner").
8. **"Already processed today" banner** when the learner's attendance is
   already marked (status + who took it).
9. **Keyboard accelerators**: Ctrl+F/F3 focuses learner search (browser find
   suppressed), search auto-focused on mount, tendered auto-focused after a
   learner loads.

## 3. Navigation parity residuals (audits' §3)

- **RBAC defaults** (rbac.ts): CASHIER + `daily.manage` (fee rates),
  `discounts.manage` (assignments), `transport.manage` (assign students),
  `staffhub.self` (my profile) — the legacy level-4 cashier sidebar parity;
  TEACHER + `staff.view`, `library.view` (teacher list + library catalogue).
- **⌘K palette student search** (legacy sidebar search box): debounced
  server search by name/index/guardian for staff with `students.view`;
  picking a learner opens their profile (`NavTarget.studentId` render-phase
  deep link in students.tsx).

## 4. Fixes found during verification

- `payment-requests.ts`: missing `hubtelPaymentsReady` import (rollback
  gremlin artifact) — broke every portal GET that lists payment providers.
- `[resource]/route.ts` POST: duplicate `const gate` (wave-91 trial gate vs
  RBAC gate) — broke ALL writes through that route; RBAC one renamed to
  `requiredPerms`.
- Parent-view pre-existing type bugs: staff `id` missing from the
  subject-teacher select (teachers overwrote each other in the map),
  `r.provider` missing from the paymentRequests select, discount
  method/type union access.
- app-shell dynamic imports for prop-carrying components retyped
  (`dynamic<{ target?: NavTarget }>` etc.) — kills the last tsc noise there.

## 5. Verified live (browser + API)

- Student GET: stats 126/9/1/0, calendar (3 notices, 126 birthdays), 8
  subjects + teachers, invoice INV-2026-0113 with 2 receipts, 10 attendance
  records, 22 syllabus topics, 2 study materials.
- Attendance month grid: October 2026 renders 9 green "P" days + 1 blue "S",
  90 % month rate; December empty-month state clean.
- Fees tab: items sum ₵2,460 = receipts ₵1,476 + ₵984.
- Account: change-password 401 (wrong current) → 200 (good) → 200 (revert).
- Learner self-pay: wallet.topup 200 → payment.check 200 (then cleaned).
- Cashier POS: future-date 400; collect ₵3 cash (RCP-2026-00498, change
  shown, auto-receipt); today's panel with row + filter + print/edit; wallet
  top-up +₵10 live; weekly report dialog (expected ₵414, 68 paid / 8 unpaid
  / 3 excused + roster + print). Test rows voided, wallet reversed.
- Teacher/cashier logins carry the new permissions.
- Mobile 390 px: 2-col tiles, wrapped tabs, collapsed sidebar, no horizontal
  overflow; landing footer pinned (`mt-auto` in min-h-screen flex column).
- `bun run lint` clean project-wide; tsc clean on every touched file.

## Files touched

`src/components/modules/student-portal.tsx` (953 → 1 869 lines),
`src/components/modules/fee-collection-portal.tsx`, `src/app/api/school/[id]/ops/portal/route.ts`,
`src/app/api/school/[id]/ops/daily/route.ts`, `src/app/api/school/[id]/[resource]/route.ts`,
`src/components/app-shell.tsx`, `src/components/command-palette.tsx`,
`src/components/modules/students.tsx`, `src/lib/rbac.ts`, `src/lib/page-index.ts`,
`src/lib/store.ts`, `src/lib/payment-requests.ts`.

## Remaining open items (low priority, from the audits)

- Admin small screens: Parents directory CRUD, Muted-students + special-diet
  rosters (dietNote exists on Student — needs a list view), discount
  analytics reports, monthly-payment-by-item, dedicated AP report, Tier-2
  provider registry, credit statistics, inventory categories, sales-history
  tab, expenditure-category CRUD.
- Legacy payment-methods admin table (modern PAYMENT_LABELS are fixed);
  breakfast/water persistent subscription preference at the counter
  (redesigned as daily opt-in + exceptions); live clock in POS header.
