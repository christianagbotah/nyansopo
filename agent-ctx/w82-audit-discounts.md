# Wave 82 follow-up — discount/scholarship module audit (2026-12-01)

User asked: "check if the discount/scholarship module is fully and correctly implemented".
Full trace: schema → engine lib → API routes → UI → money path, plus a 22-assertion
live E2E against the real API (kept as `scripts/e2e-discounts.ts`, restores pre-test state).

## Verdict: fully implemented, one real gap found and fixed live

### Surface (complete)
- **Schema**: `Discount` (catalog, INVOICE|DAILY_SERVICE scope, autoApply), `DiscountProfile`
  (PERCENT|FIXED, per-class `DiscountRule` overrides, serviceIds scope for daily), 
  `DiscountApplication` (approval workflow PENDING→ACTIVE, valueOverride, validity windows).
  Wave-37 CI3 parity also present: `BenefitCategory` + `Beneficiary` (welfare register with
  frozen per-class charge matrices).
- **Engine** (`src/lib/discounts.ts`): `recalcDailySubsidies` (most-generous-rate-wins,
  base = class rate ?? catalog — CI3 daily_fee_rates parity), `recalcProfileApplications`,
  `resolveDailyDiscounts` (display metadata incl. full-discount hero + badges + transport fare).
- **API** (`ops/discounts`): catalog/profile/rule CRUD, apply (approveNow default),
  approve/reject (PENDING→ACTIVE→recalc), revoke (→recalc), apply-to-invoice with
  overpaid-credit guard; beneficiaries actions. Billing integration in `[resource]`
  fees case: auto-apply catalog + approved INVOICE profiles at generate + mass-invoice,
  prepaid-credit auto-apply, stacked percents capped at 100%.
- **UI** (Fees ▸ Discounts tab): catalog cards ("auto-apply" badges), Profiles (stats +
  rules editor), Approvals (pending + all), apply dialogs; Beneficiaries register tab.
  Receipts (both styles), parent portal (net of discount), students (per-invoice
  "Discount applied"), fee-collection portal + attendance badges all consume it.
- **RBAC**: `discounts.manage` permission (Fees & Finance group), dependency on fees.view.

### Status lifecycle note
Schema comment said `APPROVED` but code writes `ACTIVE` (apply with approveNow default,
approve action) and the engine filters `ACTIVE`; GET counts tolerate both.
**Fixed the stale comment.**

### Gap found + fixed (verified live, 22/22 assertions)
`mass-invoice-create` append path (CI3 "update the existing bill") added items at full
price even when the learner held an ACTIVE auto-apply discount/profile — a fresh invoice
would have discounted the same learner. **Fix**: the append branch now re-applies the
learner's ACTIVE auto-apply discounts against the new gross (manual discounts untouched,
status recomputed vs the new balance). E2E asserts the re-application (20% profile →
₵598 discount on ₵2,990 gross after append).

### Confirmed-correct by live test (scripts/e2e-discounts.ts)
- duplicate profile name / percent>100 rejected; apply → ACTIVE; GET counts.
- apply-to-invoice: percent on gross, FIXED clamped to gross, overpayment banked as
  prepaid credit with status staying PAID.
- daily recalc: 50% profile wrote overrides on 4/4 priced non-transport services at
  the correct per-class base; revoke reverted overrides to standard rate (CI3 parity:
  enrolment persists, subsidy stops — legacy unassign only drops the discount row).
- teardown restored invoice/credit/enrolment/audit state exactly.

### Known dormant capability (not a bug, documented)
`feeItemName` scoping (profile/rules) is stored + displayed but has no form input and
is not honored at billing (discounts apply to the invoice total). UI never exposes it,
so nothing promises it today — flag for a future wave if item-scoped tuition discounts
become a requirement.

### Legacy parity ledger
Legacy `Discount.php` (create/approve/reject/pending/unassign/profiles/assign) → covered.
Legacy `Discount_modification.php` (formal value-change requests with approval) → NOT
ported; `valueOverride` at apply time + revoke/re-apply covers the practical need.
Legacy benefit categories/beneficiaries → covered (wave 37).
