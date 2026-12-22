/* Wave 95 — THE POSTING SPINE.
 *
 * A proper accounting system is not a manual journal sitting beside the
 * operations; it is the operations. Every cedi that moves through Nyansapo —
 * a fee receipt at the cashier console, a MoMo completion from the Hubtel
 * webhook, a morning porridge collection, a store sale, an expenditure, a
 * payroll run — lands here as a balanced, POSTED double-entry with a stable
 * reference so the bursar's trial balance is never a reconstruction exercise.
 *
 * DESIGN CONTRACTS
 *  1. NEVER BLOCK THE MONEY. postPayment / postExpense / postPayrollRun
 *     swallow their own failures and report { ok: false, error } — a receipt
 *     must never fail because the ledger hiccuped. Failures console.error
 *     with the reference so they can be re-posted.
 *  2. IDEMPOTENT BY REFERENCE. Every system entry carries
 *     PAYMENT:{receiptNo} | EXPENSE:{id} | PAYROLL:{runId}. A retry (sync
 *     re-flush, double-tap, offline queue replay) finds the existing entry
 *     and reports { ok: true, skipped: true } — never a double post.
 *  3. BALANCED OR REFUSED. Σdebit === Σcredit is enforced before any write;
 *     the journal cannot drift, only ever be incomplete.
 *  4. CASH-BASIS WITH ADVANCES. Revenue is recognised when cash is received
 *     (Ghanaian private-school practice), EXCEPT money banked into wallets /
 *     overpayment credits which is unearned and sits in the Advances account
 *     until consumed. Refunds post clean reversals. Wallet spends consume
 *     the advance (Dr Advances / Cr revenue) — never a phantom second Dr Cash.
 *  5. SEMANTIC CHART RESOLUTION (the hard-won rule). Schools bring their own
 *     charts — GEA's 1010 is "Main Bank Account", another school's is "MTN
 *     MoMo Wallet". Posting by fixed CODE into a foreign chart corrupts
 *     semantics, so every posting speaks in ROLES (FUNDING_MOMO_MTN,
 *     REVENUE_FEES, PAYABLE_PAYE…) resolved per school:
 *       a. name-pattern match against the school's existing accounts,
 *          filtered by the role's account type (a "SSNIT Payable" LIABILITY
 *          can never satisfy the EMPLOYER_SSNIT EXPENSE role);
 *       b. if nothing matches, the standard account is created — under its
 *          standard code when free, nudged +10 past any collision so a
 *          school's own numbering is never hijacked.
 *     A school with ZERO accounts gets the full Ghana-standard skeleton
 *     seeded on first post (fresh installs start rich; existing charts are
 *     never renamed, duplicated or deleted by the spine).
 */

import { db } from "@/lib/db";
import type { Payment, Expense, PayrollRun, Payslip } from "@prisma/client";

/* ── the Ghana standard chart (fresh-school skeleton + creation fallback) ── */

export const STD_CHART: { code: string; name: string; type: string }[] = [
  // assets
  { code: "1000", name: "Cash in Hand", type: "ASSET" },
  { code: "1010", name: "MTN MoMo Wallet", type: "ASSET" },
  { code: "1020", name: "Telecel Cash Wallet", type: "ASSET" },
  { code: "1030", name: "AT Money Wallet", type: "ASSET" },
  { code: "1100", name: "Bank Accounts", type: "ASSET" },
  { code: "1200", name: "Accounts Receivable (Fee Debtors)", type: "ASSET" },
  { code: "1400", name: "Store Inventory", type: "ASSET" },
  // liabilities
  { code: "2000", name: "Accounts Payable (Suppliers)", type: "LIABILITY" },
  { code: "2100", name: "PAYE Tax Payable", type: "LIABILITY" },
  { code: "2110", name: "SSNIT Payable", type: "LIABILITY" },
  { code: "2200", name: "Advances from Parents (Wallet & Credits)", type: "LIABILITY" },
  // equity
  { code: "3000", name: "Proprietor's Equity", type: "EQUITY" },
  { code: "3100", name: "Retained Surplus", type: "EQUITY" },
  // revenue
  { code: "4000", name: "School Fees", type: "REVENUE" },
  { code: "4010", name: "Daily Services (Meals & Care)", type: "REVENUE" },
  { code: "4020", name: "Store & Uniform Sales", type: "REVENUE" },
  { code: "4030", name: "Admissions & Other Income", type: "REVENUE" },
  { code: "4100", name: "Transport Revenue", type: "REVENUE" },
  // expenses
  { code: "5000", name: "Salaries & Wages", type: "EXPENSE" },
  { code: "5010", name: "Employer SSNIT Cost", type: "EXPENSE" },
  { code: "5100", name: "Utilities", type: "EXPENSE" },
  { code: "5110", name: "Maintenance & Repairs", type: "EXPENSE" },
  { code: "5120", name: "Transport & Fuel", type: "EXPENSE" },
  { code: "5130", name: "Teaching Materials", type: "EXPENSE" },
  { code: "5140", name: "Events & Ceremonies", type: "EXPENSE" },
  { code: "5150", name: "Administrative Costs", type: "EXPENSE" },
  { code: "5190", name: "Other Operating Expenses", type: "EXPENSE" },
];

/* ── roles: what the spine needs, matched semantically per school ────────── */

export type Role =
  | "FUNDING_CASH" | "FUNDING_MOMO_MTN" | "FUNDING_MOMO_TELECEL" | "FUNDING_MOMO_AT"
  | "FUNDING_BANK" | "ADVANCES"
  | "REVENUE_FEES" | "REVENUE_DAILY" | "REVENUE_SHOP" | "REVENUE_ADMISSION" | "REVENUE_TRANSPORT" | "REVENUE_OTHER"
  | "PAYABLE_PAYE" | "PAYABLE_SSNIT"
  | "EXPENSE_SALARIES" | "EXPENSE_EMPLOYER_SSNIT"
  | "EXPENSE_UTILITIES" | "EXPENSE_MAINTENANCE" | "EXPENSE_TRANSPORT_FUEL"
  | "EXPENSE_TEACHING_MATERIALS" | "EXPENSE_EVENTS" | "EXPENSE_ADMIN" | "EXPENSE_OTHER";

/** Ordered patterns: the first pattern that matches any same-type account
 *  wins — specific wording before generic. Type filters keep payables and
 *  costs apart even when names overlap ("SSNIT Payable" vs "SSNIT Employer
 *  Contribution"). */
const ROLE_MATCHERS: Record<Role, { patterns: RegExp[]; type: string; std: { code: string; name: string } }> = {
  FUNDING_CASH: { type: "ASSET", patterns: [/cash in hand/i, /^cash$/i, /petty cash/i, /cash/i], std: { code: "1000", name: "Cash in Hand" } },
  FUNDING_MOMO_MTN: { type: "ASSET", patterns: [/mtn/i, /mo[\s-]?mo/i], std: { code: "1010", name: "MTN MoMo Wallet" } },
  FUNDING_MOMO_TELECEL: { type: "ASSET", patterns: [/telecel/i, /vodafone/i], std: { code: "1020", name: "Telecel Cash Wallet" } },
  FUNDING_MOMO_AT: { type: "ASSET", patterns: [/at[\s-]?money/i, /airtel/i], std: { code: "1030", name: "AT Money Wallet" } },
  FUNDING_BANK: { type: "ASSET", patterns: [/bank/i], std: { code: "1100", name: "Bank Accounts" } },
  ADVANCES: { type: "LIABILITY", patterns: [/advance/i, /received in advance/i, /prepaid fees|fees prepaid/i, /deferred/i], std: { code: "2200", name: "Advances from Parents (Wallet & Credits)" } },
  REVENUE_FEES: { type: "REVENUE", patterns: [/school fees/i, /fees? income/i, /tuition/i], std: { code: "4000", name: "School Fees" } },
  REVENUE_DAILY: { type: "REVENUE", patterns: [/daily/i, /canteen|meals?|porridge|feeding/i, /care/i], std: { code: "4010", name: "Daily Services (Meals & Care)" } },
  REVENUE_SHOP: { type: "REVENUE", patterns: [/tuck|shop/i, /uniform|books? sales/i, /store sales/i], std: { code: "4020", name: "Store & Uniform Sales" } },
  REVENUE_ADMISSION: { type: "REVENUE", patterns: [/admission/i, /registration/i], std: { code: "4030", name: "Admissions & Other Income" } },
  REVENUE_TRANSPORT: { type: "REVENUE", patterns: [/transport (revenue|income|fee)/i, /fare/i, /bus/i], std: { code: "4100", name: "Transport Revenue" } },
  REVENUE_OTHER: { type: "REVENUE", patterns: [/other income/i, /misc/i, /income/i], std: { code: "4030", name: "Admissions & Other Income" } },
  PAYABLE_PAYE: { type: "LIABILITY", patterns: [/paye/i, /tax payable/i], std: { code: "2100", name: "PAYE Tax Payable" } },
  PAYABLE_SSNIT: { type: "LIABILITY", patterns: [/ssnit/i, /pension payable/i], std: { code: "2110", name: "SSNIT Payable" } },
  EXPENSE_SALARIES: { type: "EXPENSE", patterns: [/salaries|wages/i, /staff cost|payroll/i], std: { code: "5000", name: "Salaries & Wages" } },
  EXPENSE_EMPLOYER_SSNIT: { type: "EXPENSE", patterns: [/ssnit.*employer|employer.*ssnit/i, /employer.*pension|pension.*employer/i, /ssnit/i], std: { code: "5010", name: "Employer SSNIT Cost" } },
  EXPENSE_UTILITIES: { type: "EXPENSE", patterns: [/utilities|electricity|water/i, /utility/i], std: { code: "5100", name: "Utilities" } },
  EXPENSE_MAINTENANCE: { type: "EXPENSE", patterns: [/^repairs?/i, /maintenance/i], std: { code: "5110", name: "Maintenance & Repairs" } },
  EXPENSE_TRANSPORT_FUEL: { type: "EXPENSE", patterns: [/transport|fuel/i, /vehicle/i], std: { code: "5120", name: "Transport & Fuel" } },
  EXPENSE_TEACHING_MATERIALS: { type: "EXPENSE", patterns: [/teaching|learning/i, /books?|stationery|materials/i], std: { code: "5130", name: "Teaching Materials" } },
  EXPENSE_EVENTS: { type: "EXPENSE", patterns: [/events?/i, /ceremon|prize|graduation/i], std: { code: "5140", name: "Events & Ceremonies" } },
  EXPENSE_ADMIN: { type: "EXPENSE", patterns: [/administrat/i, /office|stationery/i], std: { code: "5150", name: "Administrative Costs" } },
  EXPENSE_OTHER: { type: "EXPENSE", patterns: [/miscellaneous/i, /other/i], std: { code: "5190", name: "Other Operating Expenses" } },
};

/** Payment method (or split part) → the funding ROLE the money lands in.
 *  WALLET / TRANSPORT_WALLET spends are NOT new money — the cash arrived at
 *  top-up time (banked in Advances). Their "funding" debit consumes the
 *  advance liability, so a wallet porridge payment posts Dr Advances /
 *  Cr Daily Services — never a phantom second Dr Cash. */
const METHOD_ROLE: Record<string, Role> = {
  CASH: "FUNDING_CASH",
  MOMO_MTN: "FUNDING_MOMO_MTN",
  MOMO_TELECEL: "FUNDING_MOMO_TELECEL",
  MOMO_VODAFONE: "FUNDING_MOMO_TELECEL", // legacy name — Telecel rebrand kept both
  MOMO_AT: "FUNDING_MOMO_AT",
  BANK: "FUNDING_BANK",
  CHEQUE: "FUNDING_BANK",
  CARD: "FUNDING_BANK",
  WALLET: "ADVANCES",
  TRANSPORT_WALLET: "ADVANCES",
};

/** Payment category → the revenue ROLE (cash-basis recognition). */
const CATEGORY_ROLE: Record<string, Role> = {
  INVOICE: "REVENUE_FEES",
  DAILY: "REVENUE_DAILY",
  POS: "REVENUE_SHOP",
  SHOP: "REVENUE_SHOP",
  ADMISSION: "REVENUE_ADMISSION",
  TRANSPORT: "REVENUE_TRANSPORT",
};

/** Expenditure category → the expense ROLE (custom categories → OTHER). */
export const EXPENSE_ROLE: Record<string, Role> = {
  UTILITIES: "EXPENSE_UTILITIES",
  SALARIES: "EXPENSE_SALARIES",
  MAINTENANCE: "EXPENSE_MAINTENANCE",
  TRANSPORT_FUEL: "EXPENSE_TRANSPORT_FUEL",
  TEACHING_MATERIALS: "EXPENSE_TEACHING_MATERIALS",
  EVENTS: "EXPENSE_EVENTS",
  ADMIN: "EXPENSE_ADMIN",
  OTHER: "EXPENSE_OTHER",
};

/* ── role resolution ──────────────────────────────────────────────────── */

/** Resolve a ROLE to an account id on THIS school's chart:
 *  name-pattern match (type-filtered) → else create the standard account
 *  under a non-colliding code. */
async function resolveRole(schoolId: string, role: Role): Promise<string> {
  const m = ROLE_MATCHERS[role];
  const accounts = await db.chartAccount.findMany({
    where: { schoolId, isActive: true },
    select: { id: true, code: true, name: true, type: true },
    orderBy: { code: "asc" },
  });
  for (const pat of m.patterns) {
    const hit = accounts.find((a) => a.type === m.type && pat.test(a.name));
    if (hit) return hit.id;
  }
  // create: standard code when free, else nudge +10 past collisions so the
  // school's own numbering is never hijacked
  const taken = new Set(accounts.map((a) => a.code));
  let code = m.std.code;
  while (taken.has(code)) code = String(Number(code) + 10).padStart(4, "0");
  const created = await db.chartAccount.create({ data: { schoolId, code, name: m.std.name, type: m.type } });
  return created.id;
}

/** Seed the full Ghana-standard skeleton for a school with ZERO accounts
 *  (fresh install). Schools with any existing chart are left untouched. */
async function ensureChartIfEmpty(schoolId: string): Promise<void> {
  const n = await db.chartAccount.count({ where: { schoolId } });
  if (n > 0) return;
  await db.chartAccount.createMany({ data: STD_CHART.map((a) => ({ ...a, schoolId })) }).catch(() => {
    /* a concurrent bootstrap (two receipts racing) — the loser's rows are
     * duplicates the winner already created; safe to ignore */
  });
}

/* ── the entry writer ─────────────────────────────────────────────────── */

export type PostLine = { role: Role; debitCents?: number; creditCents?: number; memo?: string };

export type PostResult = { ok: boolean; entryNumber?: string; skipped?: boolean; error?: string };

/** Next sequential JE number for the school + year (JE-2026-0001). */
async function nextEntryNumber(schoolId: string, year: number): Promise<string> {
  const rows = await db.journalEntry.findMany({
    where: { schoolId, entryNumber: { startsWith: `JE-${year}-` } },
    select: { entryNumber: true },
  });
  const max = rows.reduce((m, r) => Math.max(m, parseInt(r.entryNumber.split("-").pop() ?? "0", 10) || 0), 0);
  return `JE-${year}-${String(max + 1).padStart(4, "0")}`;
}

/** Write one POSTED, balanced entry. Reference-idempotent, never throws. */
export async function postEntry(opts: {
  schoolId: string;
  entryDate: Date;
  description: string;
  reference?: string | null;
  source?: string;
  createdByName: string;
  lines: PostLine[];
}): Promise<PostResult> {
  const { schoolId } = opts;
  try {
    // idempotency: an entry with this reference already exists → skip
    if (opts.reference) {
      const prior = await db.journalEntry.findFirst({
        where: { schoolId, reference: opts.reference },
        select: { entryNumber: true, status: true },
      });
      if (prior) return { ok: true, entryNumber: prior.entryNumber, skipped: prior.status === "POSTED" };
    }

    // normalise: drop zero-zero lines, then enforce Σdebit === Σcredit
    const lines = opts.lines.filter((l) => (l.debitCents ?? 0) > 0 || (l.creditCents ?? 0) > 0);
    if (!lines.length) return { ok: false, error: "no non-zero lines" };
    const dr = lines.reduce((s, l) => s + Math.max(0, l.debitCents ?? 0), 0);
    const cr = lines.reduce((s, l) => s + Math.max(0, l.creditCents ?? 0), 0);
    if (dr !== cr) return { ok: false, error: `unbalanced: debit ${dr} ≠ credit ${cr}` };
    if (dr === 0) return { ok: false, error: "zero-value entry" };

    // fresh school → seed the standard skeleton so Accounts & Ledger opens rich
    await ensureChartIfEmpty(schoolId);

    // resolve roles → account ids (per-school semantic resolution)
    const ids = new Map<Role, string>();
    for (const l of lines) {
      if (!ids.has(l.role)) ids.set(l.role, await resolveRole(schoolId, l.role));
    }

    const year = opts.entryDate.getUTCFullYear();
    let entryNumber = await nextEntryNumber(schoolId, year);
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const entry = await db.journalEntry.create({
          data: {
            schoolId,
            entryNumber,
            entryDate: opts.entryDate,
            description: opts.description.slice(0, 300),
            reference: opts.reference ?? null,
            status: "POSTED",
            source: opts.source ?? "MANUAL",
            createdByName: opts.createdByName,
            postedAt: new Date(),
            postedByName: opts.createdByName,
            lines: {
              create: lines.map((l) => ({
                accountId: ids.get(l.role)!,
                debitCents: Math.max(0, l.debitCents ?? 0),
                creditCents: Math.max(0, l.creditCents ?? 0),
                memo: l.memo?.slice(0, 160) ?? null,
              })),
            },
          },
        });
        return { ok: true, entryNumber: entry.entryNumber };
      } catch (e) {
        const msg = String((e as { message?: string })?.message ?? "");
        // two postings racing the number sequence — remint and retry
        if (msg.includes("entryNumber") || msg.includes("Unique constraint")) {
          entryNumber = await nextEntryNumber(schoolId, year);
          continue;
        }
        throw e;
      }
    }
    return { ok: false, error: "entry-number contention" };
  } catch (e) {
    const error = String((e as { message?: string })?.message ?? "unknown");
    console.error(`[accounting] post failed ref=${opts.reference ?? "-"}: ${error}`);
    return { ok: false, error };
  }
}

/** Void every POSTED entry carrying this reference (receipt void, expense
 *  delete, payroll reversal). Idempotent, never throws. */
export async function voidForReference(schoolId: string, reference: string): Promise<{ ok: boolean; voided?: number }> {
  try {
    const r = await db.journalEntry.updateMany({
      where: { schoolId, reference, status: "POSTED" },
      data: { status: "VOIDED" },
    });
    return { ok: true, voided: r.count };
  } catch (e) {
    console.error(`[accounting] void failed ref=${reference}: ${String((e as { message?: string })?.message)}`);
    return { ok: false };
  }
}

/* ── money in: payments ───────────────────────────────────────────────── */

type SplitPart = { method: string; amountCents: number; reference?: string | null };

/** Funding lines for a Payment: SPLIT expands per part via splitJson, single
 *  methods map straight to their funding role. */
function fundingLines(payment: Payment): PostLine[] {
  if (payment.method === "SPLIT" && Array.isArray(payment.splitJson)) {
    const parts = (payment.splitJson as unknown as SplitPart[]) ?? [];
    const merged = new Map<Role, number>();
    for (const p of parts) {
      if (!p?.method || !p.amountCents) continue;
      const role = METHOD_ROLE[p.method] ?? "FUNDING_CASH";
      merged.set(role, (merged.get(role) ?? 0) + Math.round(p.amountCents));
    }
    return [...merged].map(([role, cents]) => ({ role, debitCents: cents, memo: `Received (${payment.receiptNo})` }));
  }
  const role = METHOD_ROLE[payment.method] ?? "FUNDING_CASH";
  return [{ role, debitCents: payment.amountCents, memo: `Received (${payment.receiptNo})` }];
}

/** Post a Payment row to the ledger.
 *
 *  split?.earnedCents is the portion that settles billed consumption (revenue
 *  now); split?.advanceCents is unearned money banked into wallets/credits
 *  (liability Advances until consumed). Omit the split for plain full-revenue
 *  payments (shop, admission, transport, per-item, offline sync flushes).
 *  REFUND rows post a clean reversal; CREDIT rows are wallet bookkeeping,
 *  not money movement — skipped. */
export async function postPayment(
  payment: Payment,
  split?: { earnedCents?: number; advanceCents?: number },
): Promise<PostResult> {
  try {
    if (payment.voided) return { ok: true, skipped: true };
    if (payment.paymentType === "CREDIT") return { ok: true, skipped: true };
    const reference = `PAYMENT:${payment.receiptNo}`;
    const source =
      payment.category === "DAILY" ? "DAILY"
      : payment.category === "POS" || payment.category === "SHOP" ? "SHOP"
      : payment.category === "ADMISSION" ? "ADMISSION"
      : payment.category === "TRANSPORT" ? "TRANSPORT"
      : payment.category === "INVOICE" ? "FEES"
      : payment.offlineQueued ? "SYNC"
      : "MANUAL";

    // refunds reverse the original revenue/funding pair
    if (payment.paymentType === "REFUND") {
      const revRole = CATEGORY_ROLE[payment.category] ?? "REVENUE_OTHER";
      const lines: PostLine[] = [];
      for (const fl of fundingLines(payment)) {
        lines.push({ role: fl.role, creditCents: fl.debitCents, memo: `Refund (${payment.receiptNo})` });
        lines.push({ role: revRole, debitCents: fl.debitCents, memo: `Refund — revenue reversal (${payment.receiptNo})` });
      }
      return postEntry({
        schoolId: payment.schoolId,
        entryDate: payment.paidAt,
        description: `Refund ${payment.receiptNo} — ${payment.category.toLowerCase()} reversal`,
        reference,
        source,
        createdByName: payment.receivedByName ?? "System",
        lines,
      });
    }

    // the standard receipt: Dr funding, Cr revenue (+ Cr advances for the unearned part)
    const earned = Math.max(0, Math.round(split?.earnedCents ?? payment.amountCents));
    const advance = Math.max(0, Math.round(split?.advanceCents ?? 0));
    if (earned + advance !== payment.amountCents) {
      return { ok: false, error: `split ${earned}+${advance} ≠ amount ${payment.amountCents}` };
    }
    const lines: PostLine[] = [...fundingLines(payment)];
    if (earned > 0) {
      const revRole = CATEGORY_ROLE[payment.category] ?? "REVENUE_OTHER";
      lines.push({ role: revRole, creditCents: earned, memo: `Earned (${payment.receiptNo})` });
    }
    if (advance > 0) {
      lines.push({ role: "ADVANCES", creditCents: advance, memo: `Wallet / credit advance (${payment.receiptNo})` });
    }
    return postEntry({
      schoolId: payment.schoolId,
      entryDate: payment.paidAt,
      description: `Receipt ${payment.receiptNo} — ${payment.category === "INVOICE" ? "school fees" : payment.category.toLowerCase()} collection`,
      reference,
      source,
      createdByName: payment.receivedByName ?? "System",
      lines,
    });
  } catch (e) {
    console.error(`[accounting] postPayment ${payment.receiptNo} failed: ${String((e as { message?: string })?.message)}`);
    return { ok: false, error: String((e as { message?: string })?.message) };
  }
}

/* ── money out: expenditures ──────────────────────────────────────────── */

/** Post an Expense row: Dr the category's expense role, Cr the funding
 *  role it was paid from. */
export async function postExpense(expense: Expense): Promise<PostResult> {
  try {
    const expRole = EXPENSE_ROLE[expense.category] ?? "EXPENSE_OTHER";
    const fundRole = METHOD_ROLE[expense.method] ?? "FUNDING_CASH";
    return postEntry({
      schoolId: expense.schoolId,
      entryDate: expense.expenseDate,
      description: `Expenditure — ${expense.description}`.slice(0, 300),
      reference: `EXPENSE:${expense.id}`,
      source: "EXPENSE",
      createdByName: expense.recordedByName ?? "System",
      lines: [
        { role: expRole, debitCents: expense.amountCents, memo: expense.category },
        { role: fundRole, creditCents: expense.amountCents, memo: `Paid by ${expense.method.toLowerCase()}` },
      ],
    });
  } catch (e) {
    console.error(`[accounting] postExpense failed: ${String((e as { message?: string })?.message)}`);
    return { ok: false, error: String((e as { message?: string })?.message) };
  }
}

/* ── money out: payroll ───────────────────────────────────────────────── */

/** Post an APPROVED→PAID payroll run:
 *    Dr EXPENSE_SALARIES        (gross)
 *    Dr EXPENSE_EMPLOYER_SSNIT  (the employer's own cost)
 *    Cr PAYABLE_PAYE            (withheld, owed to GRA)
 *    Cr PAYABLE_SSNIT           (employee 5%, owed to SSNIT)
 *    Cr FUNDING_BANK            (net actually paid out)
 *  Employee "other deductions" reduce net and ride the net line (they were
 *  never the school's money) — memo carries the aggregate. */
export async function postPayrollRun(
  run: PayrollRun,
  payslips: Payslip[],
): Promise<PostResult> {
  try {
    const sum = (f: (p: Payslip) => number) => payslips.reduce((s, p) => s + Math.max(0, f(p)), 0);
    const gross = sum((p) => p.grossCents);
    const employerSsnit = sum((p) => p.ssnitEmployerCents);
    const paye = sum((p) => p.payeCents);
    const ssnitEmployee = sum((p) => p.ssnitEmployeeCents);
    const net = sum((p) => p.netCents);
    if (!payslips.length || net <= 0) return { ok: false, error: "empty run" };

    const lines: PostLine[] = [
      { role: "EXPENSE_SALARIES", debitCents: gross, memo: `Gross — ${payslips.length} payslips` },
      { role: "EXPENSE_EMPLOYER_SSNIT", debitCents: employerSsnit, memo: "Employer SSNIT (13% T1 + 5% T2)" },
      { role: "PAYABLE_PAYE", creditCents: paye, memo: "PAYE withheld" },
      { role: "PAYABLE_SSNIT", creditCents: ssnitEmployee, memo: "Employee SSNIT 5%" },
      // F5 (deep-test wave 3): the employer SSNIT debit had no matching credit —
      // Σdebit (gross + employer) ≠ Σcredit (PAYE + employee SSNIT + net = gross)
      // so postEntry refused every payroll posting as unbalanced, silently
      // (postPayrollRun swallows the error). The employer cost is owed to the
      // same SSNIT trustee → credit PAYABLE_SSNIT for it too. Now balanced:
      // gross + employer = PAYE + employeeSSNIT + employerSSNIT + net.
      { role: "PAYABLE_SSNIT", creditCents: employerSsnit, memo: "Employer SSNIT — owed to the same trustee" },
      { role: "FUNDING_BANK", creditCents: net, memo: `Net salaries paid${run.paidAt ? ` (${run.paidAt.toISOString().slice(0, 10)})` : ""}` },
    ];
    return postEntry({
      schoolId: run.schoolId,
      entryDate: run.paidAt ?? new Date(),
      description: `Payroll ${run.period} — ${payslips.length} staff, net ₵${(net / 100).toFixed(2)}`,
      reference: `PAYROLL:${run.id}`,
      source: "PAYROLL",
      createdByName: run.approvedByName ?? "System",
      lines,
    });
  } catch (e) {
    console.error(`[accounting] postPayrollRun failed: ${String((e as { message?: string })?.message)}`);
    return { ok: false, error: String((e as { message?: string })?.message) };
  }
}
