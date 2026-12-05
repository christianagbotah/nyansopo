# Wave 95 — The Posting Spine (auto-posting double-entry accounting)

## The gap
The double-entry ledger (wave: ChartAccount / JournalEntry / BankTxn / Reconciliation)
was a **manual island** — receipts, expenditures, payroll, shop sales never touched
it. A bursar had to re-key every operation to get a trial balance.

## What was built
`src/lib/accounting.ts` — the posting service. Every cedi that moves lands in the
ledger automatically as a balanced POSTED entry.

### Design contracts
1. **Never block the money** — posting failures swallow + console.error with the
   reference; a receipt never fails because the ledger hiccuped.
2. **Idempotent by reference** — `PAYMENT:{receiptNo}` | `EXPENSE:{id}` |
   `PAYROLL:{runId}`; retries/sync replays skip, never double-post.
3. **Balanced or refused** — Σdebit=Σcredit enforced pre-write.
4. **Cash-basis with advances** — revenue at receipt (GH practice); wallet
   top-ups/overpayment credits → Advances liability (2200) until consumed;
   wallet spends post Dr Advances / Cr revenue (no phantom Dr Cash);
   refunds post clean reversals; CREDIT rows skipped.
5. **Semantic chart resolution** — schools bring their own charts (GEA's 1010 is
   "Main Bank Account", not MoMo). Posting speaks in ROLES
   (FUNDING_MOMO_MTN, REVENUE_FEES, PAYABLE_PAYE…) resolved per school by
   name-pattern + account-type match; missing accounts are created under the
   standard code, nudged +10 past collisions. Zero-account schools get the full
   26-account Ghana-standard skeleton seeded on first post.

### Wired sites (every money movement)
- `[resource]/route.ts` record-payment (invoice collections, split tender,
  overpayment → credits)
- `daily-billing.ts` collectDailyItems (canteen/transport/care + wallet spend)
  & voidPaymentCore (entry voids with the receipt)
- `payment-requests.ts` ×4 (Hubtel/Paystack/Flutterwave MoMo completions:
  invoice, daily items, item balance, wallet, shop orders)
- `daily/route.ts` counter collection (wallet spend aware)
- `finance/route.ts` save/delete-expense
- `payroll/route.ts` pay-run (Dr Salaries + Dr Employer SSNIT, Cr PAYE/SSNIT
  payables, Cr Bank for net)
- `shop`, `inventory` (POS), `admissions`, `transport` counters
- `sync/route.ts` offline flush (both daily + invoice replay paths)

### UI
Journal tab badges system posts: "Fees · auto", "Daily · auto", "Expenditure ·
auto", "Payroll · auto", etc. `JournalEntry.source` column (schema push).

## Verified live (GEA, head@nyansapo.gh)
- ₵500 MoMo fee receipt → JE-2026-0015: Dr 1020 MTN MoMo Wallet / Cr 4000
  School Fees Income, source FEES, "Fees · auto" badge in UI
- ₵150 ECG utilities expense via MoMo → JE-2026-0016: Dr 5200 Utilities
  (Electricity & Water) / Cr 1020 MTN MoMo Wallet, "Expenditure · auto"
- Receipt void → JE-2026-0014 auto-VOIDED via voidForReference
- Trial balance: balanced=True (ΣDr = ΣCr)
- Semantic resolution respected GEA's own 31-account chart (v1 code-based
  mapping posted MoMo to "Main Bank Account" — caught in verification,
  redesigned to roles)

## Ops notes
- Sandbox gremlin recycled .git + node_modules + pg cluster + .env during this
  wave: recovered via fetch + reset to origin/main (working tree preserved),
  pg-start + restore-cluster, bun install, .env DATABASE_URL restored from
  safety-net.sh. Display pipeline eats `[h`/`[m`-style sequences — verify
  bracket patterns byte-wise, never by eye.
- OOM-killed dev server (3.1GB next-server) — restart + warm routes before
  browser tests.
