# Task 3 — Fee Collection Portal P0 parity gaps (work record)

Task ID: 3 (fee collection portal parity). Implements all 9 audit gaps found
against the legacy CI3 `fee_collection_portal.php`. Files touched:

- `src/app/api/school/[id]/ops/daily/route.ts` (backend)
- `src/components/modules/fee-collection-portal.tsx` (POS frontend)

No schema changes (Prisma untouched — `Payment` has no appliedJson; the
per-item breakdown is derived from the settled `DailyCharge` rows via the
`dailyCharges` relation).

## 1. Today's collections panel (legacy L1119–1127, L2327–2452)

Backend (daily GET): `posPayments` is now TODAY-scoped for the requested date
(`paidAt` within dayStart..dayEnd), `take: 200`, `voided: false`, and each row
carries `studentId`, `classroom` (from the student's ACTIVE enrollment) and
`items[]` (applied per-item breakdown from the settled DailyCharge rows +
service name). One request now serves the KPI strip AND the school-wide feed,
so the 30s poll refreshes both.

Frontend: new module-level `TodayCollections` component (React.memo) rendered
under the search toolbar — collapsible (default open), count + day total in the
header, text filter (name / classroom / receipt no, useMemo-filtered), max-h-96
scroll list. Each row: time, student · classroom, per-item breakdown, method
label, amount, receiptNo, and Print (reuses `printRecent` →
`ops/cashier receipt-payload` → ReceiptDialog) + Edit (reuses `askVoid("edit")`
→ void & re-take). Because the filter state lives INSIDE the memoised panel,
typing there never re-renders the POS form; parent callbacks
(`printRecent`, `todayRowEdit`) are stable useCallbacks.

`doVoid` was extended: `voidConfirm.payment` now carries an optional
`studentId`, so editing/voiding a DIFFERENT learner's receipt from the
school-wide feed loads THAT learner into edit mode (previously it always used
the currently-open learner and bailed when none was loaded).

Side effect to know: daily-services.tsx "Recent counter receipts" card reads
the same `posPayments` payload — it now shows the selected date's receipts
(up to 200, scrollable) instead of the last 10 regardless of date. Its inline
type still compiles (extra response fields are additive).

## 2. 30-second auto-refresh (legacy L2065–2066)

`loadKpi` guarded by a `kpiInFlight` ref (a slow request can't stack); a
`setInterval(loadKpi, 30_000)` effect cleans up on unmount and is skipped
while offline. A failed poll keeps the last snapshot (only the initial load
failure leaves the LoadingBlock; the interval retries).

## 3. Wallet top-up from the portal (legacy L1113–1115)

"Top up wallet — prepaid / transport" button under the PREPAID/ARREARS wallet
cards. Dialog follows the TopUpDialog pattern, simplified: wallet kind Select
(PREPAID / TRANSPORT) with current-balance hint, amount (GHS), static "Cash at
counter" method display (the `wallet-topup` action takes no payment method —
it credits the wallet directly), optional note. On success: toast + reload
student info (`loadInfo`) + `onDone()`.

## 4. Auto-check suppression when today is PAID (legacy L1906–1937)

In the `loadInfo` prefill loop, cards whose `c.today?.status === "PAID"` are
skipped (after the existing opt-out / weekly / optional skips) — a card
already settled by wallet auto-deduct is never auto-checked, so the excess
can't bank as unwanted advance. The cashier can still tick Collect manually.

## 5. Weekly expected/unpaid report (legacy water_weekly_report, L2454–2501)

Backend: daily GET `?tab=weekly-report&service=<id>&date=<iso>` (also accepts
`serviceId=`). WEEKLY services only (400 otherwise). Returns the ISO week
(Mon–Sun containing `date`): expectedLearners (active service enrollees),
paidCount / unpaidCount / waivedCount (excused), expectedTotal = Σ each
enrollee's effective weekly rate (override → class rate → standard — the
"enrollee count × rate" semantics with per-learner rates), collectedTotal,
and the unpaid roster (student, classroom, rateCents, arrearsCents from the
service's OWED charges).

Frontend: WKLY-chip KPI cards now route to `openWeeklyReport` instead of
`openReport` (title tooltip updated too). Dialog: Expected/Paid/Unpaid stat
tiles, unpaid roster (class, weekly rate, arrears badge), and a Print button
that opens a print window (same window.open + document.write pattern as
printCoupon).

## 6. Server-side future-date guard (legacy controller L831–834)

Module-scope `isFutureDate(v)` in the daily route (calendar-day comparison,
UTC, same convention as todayStr()). `pos-collect` rejects when `paidAt` OR
`body.date` is beyond today; `record-presence` rejects when `date` is beyond
today. Error: 400 "Payment date cannot be in the future". The UI DateField
already caps at today; this is the server-side enforcement (backdating stays
allowed).

## 7. "No rates configured" alert + deep link (legacy F10)

When the learner has zero fee cards, no transport and no open invoices
(`noFeeCards`) AND the school has active non-transport services but NONE has
a class-rate row for the learner's classroom (`classRateMissing`, from the
KPI payload's per-service `classRates`), the plain "No fee modules" empty
state is replaced by an amber alert: "Daily fee rates are not set up for this
class" + "Open fee rates" button → `setModule("daily", { tab: "rates" })`
(the verified deep-link mechanism; daily-services honours
`navTarget.tab === "rates"`).

## 8. "Already processed today" warning (legacy L1896–1904)

When `info.attendance` is set (register already marked for the selected
date), an amber banner renders at the top of the main column: "Already
processed today — attendance is already marked as PRESENT/LATE/… (taken by
…). Check before charging again." (`role="status"`.)

## 9. Keyboard accelerators (legacy L1411–1427, L2047–2050)

- Global keydown: Ctrl+F / Cmd+F / F3 → preventDefault + focus (and select)
  the learner search input; skipped while a Radix dialog is open. Esc clearing
  on the input is unchanged.
- Search input auto-focused on mount.
- After a learner loads, focus jumps to the amount-tendered input
  (`tenderedRef`), stamped per student id so same-learner reloads (post-submit
  refresh) don't steal focus; the stamp is cleared in `pickStudent` and
  `resetForm` so re-picking the same learner re-focuses.
- Browser accesskeys (F/B/C/W/T/H/S) intentionally NOT implemented per the
  audit (they conflict with browser shortcuts).

## Verification

- `bun run lint` (eslint .): clean, zero errors/warnings project-wide.
- `tsc --noEmit`: zero errors in the two touched files (pre-existing errors in
  unrelated files — saas/billing, [resource], waec, portal, app-shell etc. —
  were not introduced by this task and were left alone).
- Postgres + dev server are not up in this session, so no live smoke test;
  logic verified by full-file read-through + diff review.

## Notes for future agents

- `posPayments` semantics changed (today-scoped, 200 rows, extra fields) — any
  new consumer should use the `TodayPayment` shape in
  fee-collection-portal.tsx as reference.
- `askVoid`/`printRecent` are now useCallbacks — keep them stable if you add
  more row-action consumers of the memoised TodayCollections panel.
- The daily-services.tsx `DailyData.posPayments` inline type is stale (missing
  the new fields) but harmless; update it if you start using classroom/items
  there.

## Wave 101 — LIVE verification (the missing smoke test) + one real defect fixed

The 9 parity gaps above were implemented and pushed without a live smoke test
(no Postgres/server in that session). Wave 101 browser-verified every gap on
the restored GEA data (bursar@nyansapo.gh) and fixed one real defect the live
pass surfaced:

### Defect fixed — weekly "billed" was treated as weekly "settled"

`weeklyBilledThisWeek` means "the week's charge exists (billed)", but the POS
treated it as DONE: the Sachet Water card hid its Collect control and painted
a green **PAID THIS WEEK** pill while the week's charge was still OWED — the
counter had no way to take the money the register had billed (Kwabena
Tetteh-Addo carried ₵10.00 water arrears with no collectible card; the KPI
chip even said "8 owing"). Fix: a single module-level predicate
`weeklySettled(c) = weekly && weeklyBilledThisWeek && arrearsCents === 0`
replaces the three raw `weekly && weeklyBilledThisWeek` checks (prefill skip,
`cardPayable`, card render `waterDone`). With arrears outstanding the card
stays collectible (auto-checked with the arrears amount, FIFO settle); the
pill only ever shows on a genuinely settled week. daily-services.tsx already
labelled this correctly ("billed this week — no further charge") and was left
alone.

### Live results (GEA, bursar session, agent-browser)

1. **Today's collections panel** — collected Breakfast ₵5 for Abena Gyamfi
   (RCP-2026-00500): panel appeared (count badge, ₵5.00 header), then a second
   collection for Kwabena Tetteh-Addo — Sachet Water ₵10 (RCP-2026-00501) with
   the per-item breakdown "Sachet Water 5.00 + Sachet Water 5.00" (two OWED
   ₵5 charges settled FIFO) — school-wide feed, text filter narrows rows,
   Print re-opens the full receipt (s/ITEM ×2 · 10.00), Edit → confirm dialog
   → void with audit reason → toast "RCP-2026-00500 voided — edit mode" and
   the CORRECT (cross-)learner Abena loaded into the form while Kwabena was
   the previously-loaded learner; re-take minted RCP-2026-00502 and the panel
   re-counted. Voided receipt drops out of takings (2 · ₵15.00 after).
2. **30-second auto-refresh** — Sachet Water chip updated on its own mid-session
   (₵328.75 → ₵333.75, 8 → 7 owing) without any user action.
3. **Wallet top-up** — Top-up dialog (Prepaid hint "Current prepaid balance:
   ₵0.00", static Cash at counter, note) → +₵20.00 → toast "Prepaid wallet
   topped up … day charges auto-deduct from it", PREPAID card ₵0 → ₵20 live.
4. **Auto-check suppression (PAID)** — backdated view (3 Dec, a register day):
   Breakfast card chip "₵5.00 · paid" with Collect* checkbox UNCHECKED.
5. **Weekly report** — WKLY chip opens the weekly report: Week 30 Nov–6 Dec ·
   79 expected (₵414.00 — per-learner mixed rates ₵3.75/₵5.00 live) · 69 paid
   (₵333.75) · 7 unpaid (₵80.25) · 3 excused + unpaid roster with class/rate/
   arrears badges + Print report button. Arithmetic self-consistent; Kwabena
   left the roster after his payment.
6. **Future-date guard** — page-context fetch POST pos-collect with
   paidAt=2026-12-10 → `400 {"error":"Payment date cannot be in the future"}`.
7. **No-rates alert** — code-verified only: every Basic 1/2/3 learner (the
   classes without DailyServiceRate rows) carries service enrolments and/or
   transport/open invoices, so the amber alert's data contract (zero fee
   cards + zero transport + zero open invoices + unrated class) is
   unreachable in live demo data without distorting the school.
8. **"Already processed today" banner** — backdated 3 Dec view for Abena
   (register day): amber banner "attendance is already marked as PRESENT
   (taken by Madam Abena Osei). Check before charging again."
9. **Keyboard accelerators** — Ctrl+F focuses (and selects) the learner search
   input; Esc resets.

Ripple check: daily-services "Recent counter receipts" (same posPayments
payload) lists the day's receipts date-scoped (00501 + 00502, 6 Dec 2026).

Note: KPI chips are charges-basis (billed/settled today; weekly chips
week-scoped) while the Today panel is cash-basis (receipts taken today) —
TOTAL TODAY "₵0.00 · 0 charges" on a day where cash moved against OLDER
charges is the intended semantics, consistent with the daily-services module.
