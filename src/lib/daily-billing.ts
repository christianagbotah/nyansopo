import { PrismaClient, Prisma } from "@prisma/client";
import type { DailyCharge, Payment } from "@prisma/client";
import { nextReceiptNo } from "./codes";
import { PAYMENT_LABELS } from "./format";
import { postPayment, voidForReference } from "./accounting";

// ── Daily-service billing helpers (shared by API + offline sync) ──
//  iEduPro CI3 parity (Daily_fee_model):
//   • route fare is ONE-WAY — 'in'/'out' charge 1×, 'both' 2×, 'none' 0
//     (e.g. route fare ₵8 → morning only ₵8, both ways ₵16)
//   • transport day-charges materialise lazily — only when a direction is
//     picked at the counter or the conductor marks boarding (never auto-billed)
//   • WEEKLY services (water) bill once per ISO week, on the first school day
//   • rates resolve per learner: enrolment override → classroom rate → standard

/** Apply a POS payment to a learner's daily ledger: oldest OWED charges first (FIFO).
 *  `onlyCategory` restricts settlement to one service category — used when paying
 *  from the transport wallet, which may only clear transport-fare charges.
 *  `serviceId` restricts settlement to ONE fee item — the per-item payment entry
 *  (iEduPro §apply_payment: each item's amount clears that item's arrears FIFO,
 *  any excess is returned to the caller to hold as item advance). */
export async function settleDailyCharges(db: PrismaClient, paymentId: string, studentId: string, amountCents: number, onlyCategory?: string, serviceId?: string) {
  let remaining = amountCents;
  let owed: DailyCharge[];
  if (serviceId) {
    owed = await db.dailyCharge.findMany({
      where: { studentId, status: "OWED", serviceId },
      orderBy: { date: "asc" },
    });
  } else if (onlyCategory) {
    const catCharges = await db.dailyCharge.findMany({
      where: { studentId, status: "OWED", service: { category: onlyCategory } },
      orderBy: { date: "asc" },
    });
    owed = catCharges;
  } else {
    owed = await db.dailyCharge.findMany({
      where: { studentId, status: "OWED" },
      orderBy: { date: "asc" },
    });
  }
  for (const c of owed) {
    if (remaining <= 0) break;
    if (remaining >= c.amountCents) {
      await db.dailyCharge.update({ where: { id: c.id }, data: { status: "PAID", paymentId } });
      remaining -= c.amountCents;
    } else {
      // partial: split the charge into a paid part and keep the remainder owed
      const paidPart = remaining;
      await db.dailyCharge.update({ where: { id: c.id }, data: { status: "PAID", paymentId, amountCents: paidPart } });
      await db.dailyCharge.create({
        data: { serviceId: c.serviceId, studentId, schoolId: c.schoolId, date: c.date, amountCents: c.amountCents - paidPart, status: "OWED", usage: c.usage },
      });
      remaining = 0;
    }
  }
  return amountCents - remaining; // actually applied
}

// ── Per-item prepaid balances (iEduPro daily_fee_wallet parity) ──
//  Each fee item carries its own prepaid credit. Charges AUTO-DEDUCT from it
//  at generation time (CI3 apply_charge: balance → 0, remainder to arrears);
//  excess counter payments land back on it as advance (CI3 apply_payment).
export async function itemBalanceCents(db: PrismaClient, studentId: string, serviceId: string): Promise<number> {
  const b = await db.serviceBalance.findUnique({ where: { studentId_serviceId: { studentId, serviceId } } });
  return b?.prepaidCents ?? 0;
}

/** Credit a learner's per-item balance (top-up or payment advance). Writes the
 *  WalletTxn trail. Returns the new balance. */
export async function creditItemBalance(db: PrismaClient, opts: {
  schoolId: string; studentId: string; serviceId: string; amountCents: number;
  kind?: "TOPUP" | "ADJUST"; note?: string | null; byName?: string;
}): Promise<number> {
  const b = await db.serviceBalance.upsert({
    where: { studentId_serviceId: { studentId: opts.studentId, serviceId: opts.serviceId } },
    update: { prepaidCents: { increment: opts.amountCents } },
    create: { schoolId: opts.schoolId, studentId: opts.studentId, serviceId: opts.serviceId, prepaidCents: opts.amountCents },
  });
  await db.walletTxn.create({
    data: {
      schoolId: opts.schoolId, studentId: opts.studentId, wallet: "ITEM", kind: opts.kind ?? "TOPUP",
      amountCents: opts.amountCents, balanceAfter: b.prepaidCents, note: opts.note ?? null,
      byName: opts.byName ?? null, serviceId: opts.serviceId,
    },
  });
  return b.prepaidCents;
}

// ── Per-item collection core (shared by the online POS and offline sync) ──
//  iEduPro §apply_payment: each fee item carries the amount being paid for it;
//  the item's arrears settle FIFO and any EXCESS lands on that item's prepaid
//  balance as advance (payment_type: arrears | current | advance | mixed).
//  Extracted so the online counter and the offline queue flush can never drift.

const fmtGH = (cents: number) => `₵${(cents / 100).toFixed(2)}`;

export type CollectItemEntry = { serviceId: string; amountCents: number };
export type CollectBreakdownRow = { name: string; paid: number; advance: number };
export type DailyPaymentType = "arrears" | "current" | "advance" | "mixed";
/** One payment method inside a split collection (e.g. part cash + part MoMo). */
export type CollectMethodPart = { method: string; amountCents: number; reference?: string | null };

const SPLIT_METHOD_KEYS = new Set(Object.keys(PAYMENT_LABELS).filter((k) => k !== "WALLET" && k !== "TRANSPORT_WALLET"));

/** Sanitise a raw methods[] payload (POS split collection). Returns the clean
 *  parts or an error — every part must be a known counter method with a
 *  positive amount, and the parts must add up to the collection total. */
export function sanitizeMethodParts(raw: unknown, totalCents: number): { error?: string; parts?: CollectMethodPart[] } {
  if (!Array.isArray(raw) || raw.length === 0) return { error: "methods[] required" };
  const parts: CollectMethodPart[] = (raw as any[]).map((m) => ({
    method: String(m?.method ?? ""),
    amountCents: Math.max(0, Math.round(Number(m?.amountCents) || 0)),
    reference: m?.reference ? String(m.reference).slice(0, 120) : null,
  }));
  if (parts.some((p) => !SPLIT_METHOD_KEYS.has(p.method))) return { error: "Unknown payment method in split" };
  if (parts.some((p) => p.amountCents <= 0)) return { error: "Every split part needs an amount above zero" };
  const sum = parts.reduce((s, p) => s + p.amountCents, 0);
  if (sum !== totalCents) return { error: `Split parts add up to ₵${(sum / 100).toFixed(2)} — the items total ₵${(totalCents / 100).toFixed(2)}` };
  return { parts };
}

/** Display label for a Payment — expands SPLIT rows into "Cash + MTN MoMo". */
export function paymentMethodLabel(p: { method: string; splitJson?: unknown }): string {
  if (p.method === "SPLIT" && Array.isArray(p.splitJson)) {
    const parts = p.splitJson as CollectMethodPart[];
    const labels = parts.map((m) => PAYMENT_LABELS[m.method] ?? m.method);
    return [...new Set(labels)].join(" + ");
  }
  return PAYMENT_LABELS[p.method] ?? p.method;
}

/** Sanitise a raw `items[]` payload (POS dialog / offline queue entry) into
 *  validated per-item entries. Returns `{ error }` when nothing is payable. */
export function sanitizeCollectItems(raw: unknown): { error?: string; items?: CollectItemEntry[] } {
  if (!Array.isArray(raw) || raw.length === 0) return { error: "items[] required" };
  const items = (raw as { serviceId?: unknown; amountCents?: unknown }[])
    .map((i) => ({ serviceId: String(i?.serviceId ?? ""), amountCents: Math.max(0, Math.round(Number(i?.amountCents) || 0)) }))
    .filter((i) => i.serviceId && i.amountCents > 0);
  if (!items.length) return { error: "Enter an amount for at least one fee item" };
  return { items };
}

/** Run one per-item daily collection: mints the receipt, settles each item's
 *  arrears FIFO, banks the excess on that item's balance as advance, and writes
 *  the daily_fee_audit_log row. Callers validate the serviceIds belong to the
 *  school and pass display names via `services`. */
export async function collectDailyItems(db: PrismaClient, opts: {
  schoolId: string;
  studentId: string;
  items: CollectItemEntry[]; // sanitized (sanitizeCollectItems)
  services: { id: string; name: string }[]; // the school's rows for those items
  method?: string | null;
  reference?: string | null;
  receivedByName: string;
  performedByRole?: string | null;
  paidAt?: Date;
  offlineQueued?: boolean;
  syncedAt?: Date;
  /** offline-flush durability (wave 41): the queue clientId lands on the row as
   *  a unique syncClientId so a re-flush can never double-charge, and a
   *  preassigned receiptNo from the device's offline code reserve is adopted
   *  here (validated by the flush against the device's CodeLease block). */
  syncClientId?: string | null;
  receiptNo?: string | null;
  /** multi-method collection: parts must sum to the items total (see sanitizeMethodParts) */
  methods?: CollectMethodPart[];
}): Promise<{
  payment: Payment;
  breakdown: CollectBreakdownRow[];
  settledTotal: number;
  advanceTotal: number;
  paymentType: DailyPaymentType;
  arrearsBefore: number;
  arrearsAfter: number;
}> {
  const owedBefore = await arrearsTotalCents(db, opts.studentId);
  const total = opts.items.reduce((s, i) => s + i.amountCents, 0);
  // multi-method split: one Payment row carries every part (receipt + method-mix
  // reports expand splitJson); a single method stays on the legacy column
  const parts: CollectMethodPart[] = opts.methods?.length ? opts.methods : [{ method: opts.method ?? "CASH", amountCents: total, reference: opts.reference ?? null }];
  const multi = parts.length > 1;
  const payMethod = multi ? "SPLIT" : parts[0].method;
  const splitRef = parts.find((p) => p.reference)?.reference ?? null;
  // wave 41: preassigned receipt code (offline reserve) or server mint. A
  // P2002 on receiptNo (two tabs racing one reserve block — pathological)
  // falls back to a fresh server mint: the row still commits, the code the
  // paper carries is corrected at sync, and uniqueness is never violated.
  let receiptNo = opts.receiptNo ?? null;
  if (!receiptNo) receiptNo = await nextReceiptNo();
  let payment: Payment;
  try {
    payment = await db.payment.create({
      data: {
        receiptNo, studentId: opts.studentId, category: "DAILY", schoolId: opts.schoolId,
        amountCents: total, method: payMethod, reference: splitRef ?? opts.reference ?? null,
        ...(multi ? { splitJson: parts.map((p) => ({ method: p.method, amountCents: p.amountCents, reference: p.reference })) } : {}),
        receivedByName: opts.receivedByName,
        paidAt: opts.paidAt ?? new Date(),
        offlineQueued: opts.offlineQueued ?? false,
        syncedAt: opts.syncedAt ?? null,
        ...(opts.syncClientId ? { syncClientId: opts.syncClientId } : {}),
      },
    });
  } catch (e) {
    const target = JSON.stringify((e as { meta?: { target?: unknown } })?.meta?.target ?? "");
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002" && target.includes("receiptNo")) {
      payment = await db.payment.create({
        data: {
          receiptNo: await nextReceiptNo(), studentId: opts.studentId, category: "DAILY", schoolId: opts.schoolId,
          amountCents: total, method: payMethod, reference: splitRef ?? opts.reference ?? null,
          ...(multi ? { splitJson: parts.map((p) => ({ method: p.method, amountCents: p.amountCents, reference: p.reference })) } : {}),
          receivedByName: opts.receivedByName,
          paidAt: opts.paidAt ?? new Date(),
          offlineQueued: opts.offlineQueued ?? false,
          syncedAt: opts.syncedAt ?? null,
          ...(opts.syncClientId ? { syncClientId: opts.syncClientId } : {}),
        },
      });
    } else throw e;
  }

  const breakdown: CollectBreakdownRow[] = [];
  let settledTotal = 0;
  let advanceTotal = 0;
  for (const it of opts.items) {
    const applied = await settleDailyCharges(db, payment.id, opts.studentId, it.amountCents, undefined, it.serviceId);
    const excess = it.amountCents - applied;
    if (excess > 0) {
      await creditItemBalance(db, {
        schoolId: opts.schoolId, studentId: opts.studentId, serviceId: it.serviceId,
        amountCents: excess, kind: "TOPUP", note: `advance — ${payment.receiptNo}`, byName: opts.receivedByName,
      });
    }
    settledTotal += applied;
    advanceTotal += excess;
    breakdown.push({ name: opts.services.find((s) => s.id === it.serviceId)?.name ?? it.serviceId, paid: applied, advance: excess });
  }
  const paymentType: DailyPaymentType = advanceTotal === 0 ? "arrears" : settledTotal === 0 ? "advance" : "mixed";

  const arrearsAfter = await arrearsTotalCents(db, opts.studentId);
  const methodNote = multi
    ? parts.map((p) => `${PAYMENT_LABELS[p.method] ?? p.method} ${fmtGH(p.amountCents)}${p.reference ? ` (${p.reference})` : ""}`).join(" + ")
    : PAYMENT_LABELS[payMethod] ?? payMethod;
  // wave 95 — the posting spine: porridge/transport/care money lands in the
  // ledger (Dr funding per tender, Cr Daily Services for the settled part,
  // Cr Advances for wallet/advance floats). Idempotent, never throws.
  await postPayment(payment, { earnedCents: settledTotal, advanceCents: advanceTotal });

  await logDailyFeeAudit(db, {
    schoolId: opts.schoolId, studentId: opts.studentId, actionType: "PAYMENT",
    serviceCode: breakdown.length === 1 ? breakdown[0].name : "MULTIPLE",
    amountCents: total,
    arrearsBeforeCents: owedBefore, arrearsAfterCents: arrearsAfter,
    performedByName: opts.receivedByName, performedByRole: opts.performedByRole ?? "SYSTEM",
    reference: payment.receiptNo,
    notes: `${methodNote} · ${paymentType} · ${breakdown.map((b) => `${b.name} ${fmtGH(b.paid)}${b.advance ? ` (+${fmtGH(b.advance)} advance)` : ""}`).join(", ")}`,
  });

  return { payment, breakdown, settledTotal, advanceTotal, paymentType, arrearsBefore: owedBefore, arrearsAfter };
}

/* ── Payment reversal (CI3 delete_transaction / update_payment parity) ──
   Voiding a counter payment must restore the ledger EXACTLY as if the money
   never arrived:
     • settled DailyCharge rows (paymentId = payment) go back to OWED — the
       day's charge re-arms as arrears (CI3 keeps charges when the learner was
       present/late; our charges only exist for chargeable days, so re-arming
       is always the correct semantic)
     • per-item ADVANCES banked by the collection (WalletTxn ITEM · TOPUP with
       note "advance — <receipt>") are clawed back off the item balance with a
       signed ADJUST txn (floored at zero — a later spend may have consumed it)
     • wallet-funded payments (method WALLET / TRANSPORT_WALLET) credit the
       wallet back
     • invoice payments decrement the invoice's paidCents by the settled part
       (amount − overpayment credits) and reverse the overpayment credits with
       signed ADJUST rows so the credit ledger stays auditable
   The Payment row is NEVER deleted — `voided: true` keeps the receipt
   discoverable for the audit trail, and every reversal writes its own
   DailyFeeAudit PAYMENT_REVERSAL row. */
export type VoidOutcome = {
  chargesReArmed: number;      // pesewas of charges returned to OWED
  advancesReversed: number;    // pesewas of per-item advance credit clawed back
  walletRestored: number;      // pesewas credited back to a wallet-funded payment
  invoiceReversed: number;     // pesewas removed from the invoice's paidCents
  creditsReversed: number;     // pesewas of overpayment credit reversed
};

export async function voidPaymentCore(
  db: PrismaClient,
  payment: {
    id: string; receiptNo: string; schoolId: string; studentId: string | null;
    invoiceId: string | null; category: string; method: string; amountCents: number;
  },
  opts: { byName: string; byRole?: string | null; reason?: string | null },
): Promise<VoidOutcome> {
  if (!payment.studentId) throw new Error("Payment has no linked learner");
  const out: VoidOutcome = { chargesReArmed: 0, advancesReversed: 0, walletRestored: 0, invoiceReversed: 0, creditsReversed: 0 };
  const studentId = payment.studentId;

  /* 1 · settled charges → back to OWED */
  const settled = await db.dailyCharge.findMany({ where: { paymentId: payment.id } });
  for (const c of settled) {
    await db.dailyCharge.update({ where: { id: c.id }, data: { status: "OWED", paymentId: null } });
    out.chargesReArmed += c.amountCents;
  }

  /* 2 · per-item advances banked by this receipt → claw back */
  const advanceTxns = await db.walletTxn.findMany({
    where: { studentId, wallet: "ITEM", kind: "TOPUP", amountCents: { gt: 0 }, note: { contains: payment.receiptNo } },
  });
  for (const t of advanceTxns) {
    if (!t.serviceId) continue;
    const bal = await db.serviceBalance.findUnique({ where: { studentId_serviceId: { studentId, serviceId: t.serviceId } } });
    const claw = Math.min(bal?.prepaidCents ?? 0, t.amountCents);
    if (claw > 0) {
      await db.serviceBalance.update({ where: { studentId_serviceId: { studentId, serviceId: t.serviceId } }, data: { prepaidCents: { decrement: claw } } });
      await db.walletTxn.create({
        data: {
          schoolId: payment.schoolId, studentId, wallet: "ITEM", kind: "ADJUST",
          amountCents: -claw, balanceAfter: (bal?.prepaidCents ?? 0) - claw,
          note: `reversal — ${payment.receiptNo}`, byName: opts.byName, serviceId: t.serviceId,
        },
      });
      out.advancesReversed += claw;
    }
  }

  /* 3 · wallet-funded payment → credit the wallet back */
  if (payment.method === "WALLET" || payment.method === "TRANSPORT_WALLET") {
    const w = await db.studentWallet.findUnique({ where: { studentId } });
    const walletKind = payment.method === "WALLET" ? "PREPAID" : "TRANSPORT";
    const before = walletKind === "PREPAID" ? (w?.prepaidCents ?? 0) : (w?.transportCents ?? 0);
    await db.studentWallet.update({
      where: { studentId },
      data: walletKind === "PREPAID" ? { prepaidCents: { increment: payment.amountCents } } : { transportCents: { increment: payment.amountCents } },
    });
    await db.walletTxn.create({
      data: {
        schoolId: payment.schoolId, studentId, wallet: walletKind, kind: "ADJUST",
        amountCents: payment.amountCents, balanceAfter: before + payment.amountCents,
        note: `reversal — ${payment.receiptNo}`, byName: opts.byName,
      },
    });
    out.walletRestored = payment.amountCents;
  }

  /* 4 · invoice payment → decrement paidCents + reverse overpayment credits */
  if (payment.invoiceId) {
    const inv = await db.invoice.findUnique({ where: { id: payment.invoiceId } });
    if (inv) {
      const credits = await db.studentCredit.findMany({ where: { sourcePaymentId: payment.id, kind: "CREDIT", amountCents: { gt: 0 } } });
      const creditsTotal = credits.reduce((s, c) => s + c.amountCents, 0);
      const settledPart = Math.max(0, payment.amountCents - creditsTotal);
      const dec = Math.min(settledPart, inv.paidCents);
      if (dec > 0) {
        await db.invoice.update({ where: { id: inv.id }, data: { paidCents: { decrement: dec } } });
        out.invoiceReversed = dec;
      }
      for (const c of credits) {
        const cur = await db.studentCredit.aggregate({ where: { studentId, kind: { in: ["CREDIT", "ADJUST", "DAILY_WALLET", "TRANSFER_IN", "TRANSFER_OUT", "APPLY"] } }, _sum: { amountCents: true } });
        const balAfter = (cur._sum.amountCents ?? 0) - c.amountCents;
        await db.studentCredit.create({
          data: {
            schoolId: payment.schoolId, studentId, kind: "ADJUST", amountCents: -c.amountCents,
            balanceAfter: balAfter, sourcePaymentId: payment.id,
            note: `reversal of overpayment credit — ${payment.receiptNo}`, byName: opts.byName,
          },
        });
        out.creditsReversed += c.amountCents;
      }
      // recompute the invoice status from the new paid figure
      const after = await db.invoice.findUnique({ where: { id: inv.id } });
      if (after) {
        const net = after.totalCents - after.discountCents;
        const status = after.writtenOff ? "WRITTEN_OFF" : after.paidCents >= net && net > 0 ? "PAID" : after.paidCents > 0 ? "PARTIAL" : after.dueDate && after.dueDate < new Date() ? "OVERDUE" : "UNPAID";
        await db.invoice.update({ where: { id: after.id }, data: { status } });
      }
    }
  }

  /* 5 · flag the row voided (never deleted — audit parity) */
  await db.payment.update({ where: { id: payment.id }, data: { voided: true } });
  /* 5b · wave 95 — void the ledger entry the receipt posted, so the journal
     reflects the reversal the same second the counter money goes back */
  await voidForReference(payment.schoolId, `PAYMENT:${payment.receiptNo}`);


  await logDailyFeeAudit(db, {
    schoolId: payment.schoolId, studentId,
    actionType: "PAYMENT_REVERSAL",
    serviceCode: payment.category === "INVOICE" ? "TERMLY_FEES" : "MULTIPLE",
    amountCents: payment.amountCents,
    performedByName: opts.byName, performedByRole: opts.byRole ?? "SYSTEM",
    reference: payment.receiptNo,
    notes: [
      `voided by ${opts.byName}${opts.reason ? ` — ${opts.reason}` : ""}`,
      out.chargesReArmed ? `charges re-armed ${fmtGH(out.chargesReArmed)}` : null,
      out.advancesReversed ? `advances clawed back ${fmtGH(out.advancesReversed)}` : null,
      out.walletRestored ? `wallet restored ${fmtGH(out.walletRestored)}` : null,
      out.invoiceReversed ? `invoice paid reversed ${fmtGH(out.invoiceReversed)}` : null,
      out.creditsReversed ? `overpayment credits reversed ${fmtGH(out.creditsReversed)}` : null,
    ].filter(Boolean).join(" · "),
  });
  return out;
}

/** Mark a learner present on the register for the given day (the POS "mark
 *  present" checkbox). Shared by the online counter and the offline flush. */
export async function markPresentForDate(
  db: PrismaClient,
  opts: { schoolId: string; studentId: string; date: Date },
): Promise<"no-class" | "no-session" | "marked" | "updated" | "already"> {
  const d = new Date(opts.date);
  const dStart = new Date(d); dStart.setHours(0, 0, 0, 0);
  const dEnd = new Date(d); dEnd.setHours(23, 59, 59, 999);
  const en = await db.enrollment.findFirst({ where: { studentId: opts.studentId, status: "ACTIVE", schoolId: opts.schoolId } });
  if (!en) return "no-class";
  const session = await db.attendanceSession.findFirst({
    where: { classroomId: en.classroomId, date: { gte: dStart, lte: dEnd } },
    include: { records: { where: { studentId: opts.studentId } } },
  });
  if (!session) return "no-session";
  if (session.records.length) {
    if (session.records[0].status !== "PRESENT") {
      await db.attendanceRecord.update({ where: { id: session.records[0].id }, data: { status: "PRESENT" } });
      return "updated";
    }
    return "already";
  }
  await db.attendanceRecord.create({ data: { sessionId: session.id, studentId: opts.studentId, status: "PRESENT" } });
  return "marked";
}

/** Auto-deduct a fresh charge from the learner's per-item prepaid balance
 *  (CI3 apply_charge parity): settles the charge fully or partially from the
 *  item balance, leaving the remainder owed. Writes the WalletTxn PAY trail.
 *  Returns the amount covered by the balance. */
export async function autoDeductFromItemBalance(db: PrismaClient, charge: { id: string; serviceId: string; studentId: string; schoolId: string; amountCents: number; date: Date }, opts?: { byName?: string }): Promise<number> {
  const bal = await itemBalanceCents(db, charge.studentId, charge.serviceId);
  if (bal <= 0) return 0;
  const covered = Math.min(bal, charge.amountCents);
  if (covered >= charge.amountCents) {
    await db.dailyCharge.update({ where: { id: charge.id }, data: { status: "PAID" } });
  } else {
    // partial: paid part keeps the charge row, the remainder re-arms as OWED
    await db.dailyCharge.update({ where: { id: charge.id }, data: { status: "PAID", amountCents: covered } });
    await db.dailyCharge.create({
      data: { serviceId: charge.serviceId, studentId: charge.studentId, schoolId: charge.schoolId, date: charge.date, amountCents: charge.amountCents - covered, status: "OWED", usage: null },
    });
  }
  await db.serviceBalance.update({ where: { studentId_serviceId: { studentId: charge.studentId, serviceId: charge.serviceId } }, data: { prepaidCents: { decrement: covered } } });
  await db.walletTxn.create({
    data: {
      schoolId: charge.schoolId, studentId: charge.studentId, wallet: "ITEM", kind: "PAY",
      amountCents: -covered, balanceAfter: bal - covered, note: "auto-deduct from item balance",
      byName: opts?.byName ?? null, serviceId: charge.serviceId,
    },
  });
  return covered;
}

/** Effective price for a learner on a service: enrolment override → classroom
 *  rate (iedupro per-class rate matrix) → standard price. */
export function effectivePrice(
  svc: { priceCents: number },
  enrollment?: { priceCentsOverride: number | null } | null,
  classRateCents?: number | null,
) {
  return enrollment?.priceCentsOverride ?? classRateCents ?? svc.priceCents;
}

// ── CI3 save_attendance_and_fees charge rule (model 158–300 parity) ──
//  Marking a learner out of the chargeable set (PRESENT/LATE → ABSENT / SICK /
//  SICK_HOME / SICK_CLINIC / EXCUSED / BUSY) reverses the day's non-transport
//  charges: OWED rows are WAIVED, PAID rows are WAIVED with the settled money
//  held on that item as prepaid credit (iEduPro: "payments are kept forever as
//  wallet prepaid"). Marking back INTO the chargeable set re-instates them
//  (WAIVED → OWED, or the row is created when the day was never charged).
const CHARGEABLE_STATUSES = new Set(["PRESENT", "LATE"]);

export type AttendanceChargeOutcome = { waived: number; credited: number; reinstated: number; created: number };

/** Waive the day's non-transport charges for one learner (status → non-chargeable). */
export async function waiveDayChargesForStudent(
  db: PrismaClient,
  opts: { schoolId: string; studentId: string; date: Date; byName?: string; byRole?: string },
): Promise<{ waived: number; credited: number }> {
  const day = new Date(opts.date); day.setHours(0, 0, 0, 0);
  const dayEnd = new Date(day); dayEnd.setHours(23, 59, 59, 999);
  const rows = await db.dailyCharge.findMany({
    where: { studentId: opts.studentId, date: { gte: day, lte: dayEnd }, status: { in: ["OWED", "PAID"] }, service: { category: { not: "TRANSPORT" } } },
    include: { service: true },
  });
  let waived = 0;
  let credited = 0;
  for (const c of rows) {
    if (c.status === "OWED") {
      await db.dailyCharge.update({ where: { id: c.id }, data: { status: "WAIVED" } });
      waived += c.amountCents;
      await logDailyFeeAudit(db, {
        schoolId: opts.schoolId, studentId: opts.studentId, actionType: "CHARGE_REVERSAL", serviceCode: c.service.name, amountCents: c.amountCents,
        performedByName: opts.byName, performedByRole: opts.byRole, reference: c.id,
        notes: `attendance reversal — learner marked out; unpaid charge waived · ${day.toISOString().slice(0, 10)}`,
      });
    } else {
      // PAID: the money stays with the school as that item's prepaid credit
      // (iEduPro: the payment row is never deleted — it becomes wallet balance)
      await db.dailyCharge.update({ where: { id: c.id }, data: { status: "WAIVED" } });
      credited += c.amountCents;
      if (c.amountCents > 0) {
        await creditItemBalance(db, {
          schoolId: opts.schoolId, studentId: opts.studentId, serviceId: c.serviceId,
          amountCents: c.amountCents, kind: "ADJUST",
          note: `attendance reversal — payment held as prepaid · ${day.toISOString().slice(0, 10)}`,
          byName: opts.byName,
        });
      }
      await logDailyFeeAudit(db, {
        schoolId: opts.schoolId, studentId: opts.studentId, actionType: "CHARGE_REVERSAL", serviceCode: c.service.name, amountCents: c.amountCents,
        performedByName: opts.byName, performedByRole: opts.byRole, reference: c.id,
        notes: `attendance reversal — settled charge waived; ₵${(c.amountCents / 100).toFixed(2)} held as item prepaid · ${day.toISOString().slice(0, 10)}`,
      });
    }
  }
  return { waived, credited };
}

/** Ensure the day's non-transport charges exist for one learner (status → chargeable):
 *  creates missing rows (weekday + opt-out + opt-in + weekly-dedup aware) and
 *  re-instates rows waived by an earlier absence. */
export async function ensureDayChargesForStudent(
  db: PrismaClient,
  opts: { schoolId: string; studentId: string; date: Date; byName?: string; byRole?: string },
): Promise<{ reinstated: number; created: number }> {
  const day = new Date(opts.date); day.setHours(0, 0, 0, 0);
  const dayEnd = new Date(day); dayEnd.setHours(23, 59, 59, 999);
  const weekday = day.getDay();
  const enrollRows = await db.dailyServiceEnrollment.findMany({
    where: { studentId: opts.studentId, active: true, service: { schoolId: opts.schoolId, active: true, category: { not: "TRANSPORT" } } },
    include: { service: { include: { classRates: true } } },
  });
  const enrollment = await db.enrollment.findFirst({ where: { studentId: opts.studentId, status: "ACTIVE", schoolId: opts.schoolId } });
  const exceptions = await db.dailyMealException.findMany({
    where: { studentId: opts.studentId, date: { gte: day, lte: dayEnd }, status: "APPROVED" },
  });
  const optedOut = new Set(exceptions.filter((e) => e.kind === "OPT_OUT").map((e) => e.serviceId));
  const optedIn = new Set(exceptions.filter((e) => e.kind === "OPT_IN").map((e) => e.serviceId));
  // weekly dedup: any charge this ISO week means the weekly item is settled
  const weekStart = new Date(day); weekStart.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  const weekEnd = new Date(weekStart); weekEnd.setDate(weekStart.getDate() + 7); weekEnd.setMilliseconds(-1);
  const weekCharges = await db.dailyCharge.findMany({ where: { studentId: opts.studentId, date: { gte: weekStart, lte: weekEnd } }, include: { service: true } });

  let reinstated = 0;
  let created = 0;
  for (const en of enrollRows) {
    const svc = en.service;
    const days = svc.weekdays.split(",").map(Number);
    if (!days.includes(weekday)) continue;
    if (optedOut.has(svc.id)) continue; // admin approved the skip — stays waived
    if (svc.optInDaily && !optedIn.has(svc.id)) continue; // optional item not opted in today
    if (svc.chargeMode === "WEEKLY" && weekCharges.some((c) => c.service.chargeMode === "WEEKLY" && c.serviceId === svc.id && c.date <= dayEnd)) continue;
    const existing = weekCharges.find((c) => c.serviceId === svc.id && c.date >= day && c.date <= dayEnd)
      ?? (await db.dailyCharge.findFirst({ where: { serviceId: svc.id, studentId: opts.studentId, date: { gte: day, lte: dayEnd } } }));
    if (existing) {
      if (existing.status === "WAIVED") {
        // re-instating a charge waived by the earlier absence mark
        await db.dailyCharge.update({ where: { id: existing.id }, data: { status: "OWED" } });
        const covered = await autoDeductFromItemBalance(db, existing, { byName: opts.byName });
        reinstated += existing.amountCents;
        await logDailyFeeAudit(db, {
          schoolId: opts.schoolId, studentId: opts.studentId, actionType: "CHARGE", serviceCode: svc.name, amountCents: existing.amountCents,
          performedByName: opts.byName, performedByRole: opts.byRole, reference: existing.id,
          notes: `attendance re-marked chargeable — waived charge reinstated${covered > 0 ? ` · ₵${(covered / 100).toFixed(2)} auto-deducted from item balance` : ""} · ${day.toISOString().slice(0, 10)}`,
        });
      }
      continue;
    }
    const classRate = enrollment ? svc.classRates.find((r) => r.classroomId === enrollment.classroomId)?.priceCents ?? null : null;
    const amount = effectivePrice(svc, en, classRate);
    if (amount <= 0) continue;
    const charge = await db.dailyCharge.create({ data: { serviceId: svc.id, studentId: opts.studentId, schoolId: opts.schoolId, date: day, amountCents: amount } });
    created++;
    const covered = await autoDeductFromItemBalance(db, charge, { byName: opts.byName });
    await logDailyFeeAudit(db, {
      schoolId: opts.schoolId, studentId: opts.studentId, actionType: "CHARGE", serviceCode: svc.name, amountCents: amount,
      performedByName: opts.byName, performedByRole: opts.byRole, reference: charge.id,
      notes: `attendance charge (register) · ${svc.name} · ${day.toISOString().slice(0, 10)}${covered > 0 ? ` · ₵${(covered / 100).toFixed(2)} auto-deducted from item balance` : ""}`,
    });
  }
  return { reinstated, created };
}

/** The full CI3 status-change rule for ONE learner on ONE date.
 *  `from` = the persisted status before this save (null = not yet marked). */
export async function applyAttendanceChargeRule(
  db: PrismaClient,
  opts: { schoolId: string; studentId: string; date: Date; from: string | null; to: string; byName?: string; byRole?: string },
): Promise<AttendanceChargeOutcome> {
  const toChargeable = CHARGEABLE_STATUSES.has(opts.to);
  const fromChargeable = opts.from ? CHARGEABLE_STATUSES.has(opts.from) : null;
  if (toChargeable && (fromChargeable === null || fromChargeable === false)) {
    // → PRESENT/LATE (first mark, or back from absent/sick/excused)
    const { reinstated, created } = await ensureDayChargesForStudent(db, opts);
    return { waived: 0, credited: 0, reinstated, created };
  }
  if (!toChargeable && (fromChargeable === null || fromChargeable === true)) {
    // PRESENT/LATE → ABSENT/SICK/EXCUSED (or first mark straight to non-chargeable)
    const { waived, credited } = await waiveDayChargesForStudent(db, opts);
    return { waived, credited, reinstated: 0, created: 0 };
  }
  return { waived: 0, credited: 0, reinstated: 0, created: 0 };
}

// ── Daily-fee audit log (iEduPro daily_fee_audit_log parity) ──
//  Every wallet/charge event writes an immutable audit row: action type, the
//  service it relates to, amount, wallet balance before/after, arrears
//  before/after, who performed it, reference and notes. Writes are
//  best-effort — an audit failure must never break a payment or charge.
export type DailyFeeAuditAction =
  | "CHARGE" | "CHARGE_REVERSAL" | "PAYMENT" | "PAYMENT_REVERSAL"
  | "TOPUP" | "ADJUSTMENT" | "RECONCILIATION" | "SUBSCRIPTION_SET";

export type DailyFeeAuditInput = {
  schoolId: string;
  studentId: string;
  actionType: DailyFeeAuditAction;
  /** the service the event relates to (service name, wallet name, or MULTIPLE) */
  serviceCode: string;
  amountCents: number;
  /** wallet balance (prepaid + transport) before/after — derived from current state when omitted */
  balanceBeforeCents?: number;
  balanceAfterCents?: number;
  /** arrears (sum of OWED daily charges) before/after — derived from current state when omitted */
  arrearsBeforeCents?: number;
  arrearsAfterCents?: number;
  /** the acting user; falls back to "System" when the lib doesn't know the actor */
  performedByName?: string;
  performedByRole?: string;
  reference?: string | null;
  notes?: string | null;
};

/** Write one DailyFeeAudit row (iEduPro daily_fee_audit_log). Any before/after
 *  figure not supplied is derived from the current ledger state. Never throws. */
export async function logDailyFeeAudit(db: PrismaClient, input: DailyFeeAuditInput): Promise<void> {
  try {
    let balB = input.balanceBeforeCents;
    let balA = input.balanceAfterCents;
    let arrB = input.arrearsBeforeCents;
    let arrA = input.arrearsAfterCents;
    if (balB == null || balA == null) {
      const w = await db.studentWallet.findUnique({ where: { studentId: input.studentId } });
      const total = (w?.prepaidCents ?? 0) + (w?.transportCents ?? 0);
      if (balB == null) balB = total;
      if (balA == null) balA = total;
    }
    if (arrB == null || arrA == null) {
      const owed = await db.dailyCharge.aggregate({ where: { studentId: input.studentId, status: "OWED" }, _sum: { amountCents: true } });
      const total = owed._sum.amountCents ?? 0;
      if (arrB == null) arrB = total;
      if (arrA == null) arrA = total;
    }
    await db.dailyFeeAudit.create({
      data: {
        schoolId: input.schoolId,
        studentId: input.studentId,
        actionType: input.actionType,
        serviceCode: input.serviceCode,
        amountCents: Math.round(input.amountCents || 0),
        balanceBeforeCents: balB ?? 0,
        balanceAfterCents: balA ?? 0,
        arrearsBeforeCents: arrB ?? 0,
        arrearsAfterCents: arrA ?? 0,
        performedByName: input.performedByName?.trim() || "System",
        performedByRole: input.performedByRole?.trim() || "SYSTEM",
        reference: input.reference ?? null,
        notes: input.notes ?? null,
      },
    });
  } catch {
    // best-effort: an audit failure must never break the billing flow
  }
}

/** Total wallet credit for a learner (prepaid + transport), 0 when no wallet. */
export async function walletTotalCents(db: PrismaClient, studentId: string): Promise<number> {
  const w = await db.studentWallet.findUnique({ where: { studentId } });
  return (w?.prepaidCents ?? 0) + (w?.transportCents ?? 0);
}

/** Current daily-fee arrears for a learner (sum of OWED charges). */
export async function arrearsTotalCents(db: PrismaClient, studentId: string): Promise<number> {
  const owed = await db.dailyCharge.aggregate({ where: { studentId, status: "OWED" }, _sum: { amountCents: true } });
  return owed._sum.amountCents ?? 0;
}

// ── Transport fare resolution (CI3 §record_transport_decision / mark_boarding) ──
// one-way fare for a learner = stop-level override (pickup/drop stop) → route per-trip fare
export type TransportFareInfo = {
  onewayCents: number;
  routeId: string;
  routeName: string;
  stopName: string | null; // the stop that set the fare (when a per-stop override applies)
};

export async function resolveTransportFare(db: PrismaClient, studentId: string): Promise<TransportFareInfo | null> {
  const assignment = await db.transportAssignment.findFirst({
    where: { studentId, active: true },
    include: { route: { include: { stopRecords: true } } },
  });
  if (!assignment) return null;
  const route = assignment.route;
  // per-stop override: the learner's pickup/drop stop may carry its own one-way fare
  const stopName = assignment.pickupStop ?? assignment.dropStop;
  let stopFare: number | null = null;
  if (stopName) {
    const stop = route.stopRecords.find((s) => s.name.trim().toLowerCase() === stopName.trim().toLowerCase());
    if (stop && stop.fareCents != null) stopFare = stop.fareCents;
  }
  return {
    onewayCents: stopFare ?? route.farePerTripCents ?? 0,
    routeId: route.id,
    routeName: route.name,
    stopName: stopFare != null ? stopName : null,
  };
}

/** Generate charges for one school day for all active enrolments whose service runs that weekday.
 *  TRANSPORT-category services are skipped here — iEduPro bills a transport day-charge
 *  only when a direction is confirmed (counter usage pick or conductor boarding mark).
 *  Each created charge writes a DailyFeeAudit row (iEduPro daily_fee_audit_log);
 *  pass the acting user so the trail shows who generated the day. */
export async function generateDayCharges(
  db: PrismaClient,
  schoolId: string,
  date: Date,
  opts?: { performedByName?: string; performedByRole?: string },
) {
  const day = new Date(date); day.setHours(0, 0, 0, 0);
  const weekday = day.getDay(); // 0 Sun … 6 Sat
  const services = await db.dailyService.findMany({ where: { schoolId, active: true }, include: { classRates: true } });
  // classroom rate map per service
  const rateByServiceClass = new Map<string, Map<string, number>>();
  for (const svc of services) {
    const m = new Map<string, number>();
    svc.classRates.forEach((r) => m.set(r.classroomId, r.priceCents));
    rateByServiceClass.set(svc.id, m);
  }
  // active enrolments + classroom per learner (for rate resolution + weekly checks)
  const enrollments = await db.dailyServiceEnrollment.findMany({
    where: { active: true, service: { schoolId } },
    include: { service: true },
  });
  const activeByStudent = await db.enrollment.findMany({
    where: { schoolId, status: "ACTIVE" },
    select: { studentId: true, classroomId: true },
  });
  const classroomByStudent = new Map<string, string>();
  activeByStudent.forEach((e) => classroomByStudent.set(e.studentId, e.classroomId));
  // weekly services: charge only on the learner's first charge day inside the ISO week
  const weekStart = new Date(day); weekStart.setDate(day.getDate() - ((day.getDay() + 6) % 7)); weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekStart); weekEnd.setDate(weekStart.getDate() + 7); weekEnd.setMilliseconds(-1);
  const weeklyChargesThisWeek = await db.dailyCharge.findMany({
    where: { schoolId, date: { gte: weekStart, lte: weekEnd }, service: { chargeMode: "WEEKLY" } },
    select: { serviceId: true, studentId: true },
  });
  const weeklySeen = new Set(weeklyChargesThisWeek.map((c) => `${c.serviceId}:${c.studentId}`));

  // meal opt-in / opt-out for the day (dining register): APPROVED opt-outs skip
  // (and waive any unpaid charge generated earlier), optInDaily services bill
  // only learners with an approved opt-in (e.g. optional breakfast)
  const dayExceptions = await db.dailyMealException.findMany({ where: { schoolId, date: day, status: "APPROVED" } });
  const optedOut = new Set(dayExceptions.filter((e) => e.kind === "OPT_OUT").map((e) => `${e.serviceId}:${e.studentId}`));
  const optedIn = new Set(dayExceptions.filter((e) => e.kind === "OPT_IN").map((e) => `${e.serviceId}:${e.studentId}`));

  // audit-trail baselines (iEduPro daily_fee_audit_log): per-learner arrears + wallet totals
  const owedAgg = await db.dailyCharge.groupBy({ by: ["studentId"], where: { schoolId, status: "OWED" }, _sum: { amountCents: true } });
  const arrearsByStudent = new Map(owedAgg.map((g) => [g.studentId, g._sum.amountCents ?? 0]));
  const walletRows = await db.studentWallet.findMany({ where: { schoolId }, select: { studentId: true, prepaidCents: true, transportCents: true } });
  const walletByStudent = new Map(walletRows.map((w) => [w.studentId, w.prepaidCents + w.transportCents]));

  let created = 0, skipped = 0, transportSkipped = 0;
  for (const svc of services) {
    if (svc.category === "TRANSPORT") { transportSkipped += enrollments.filter((e) => e.serviceId === svc.id).length; continue; }
    const days = svc.weekdays.split(",").map(Number);
    if (!days.includes(weekday)) continue;
    const rates = rateByServiceClass.get(svc.id)!;
    for (const en of enrollments.filter((e) => e.serviceId === svc.id)) {
      if (svc.chargeMode === "WEEKLY" && weeklySeen.has(`${svc.id}:${en.studentId}`)) { skipped++; continue; }
      // approved opt-out: skip the charge; waive an unpaid charge generated earlier today
      if (optedOut.has(`${svc.id}:${en.studentId}`)) {
        const unpaid = await db.dailyCharge.findFirst({ where: { serviceId: svc.id, studentId: en.studentId, date: day, status: "OWED" } });
        if (unpaid) {
          await db.dailyCharge.update({ where: { id: unpaid.id }, data: { status: "WAIVED" } });
          await logDailyFeeAudit(db, {
            schoolId, studentId: en.studentId, actionType: "CHARGE_REVERSAL", serviceCode: svc.name, amountCents: unpaid.amountCents,
            performedByName: opts?.performedByName, performedByRole: opts?.performedByRole,
            reference: unpaid.id, notes: `waived — meal opt-out approved · ${svc.name} · ${day.toISOString().slice(0, 10)}`,
          });
        }
        skipped++; continue;
      }
      // optional-by-default service (optInDaily, e.g. breakfast): only opted-in learners are billed
      if (svc.optInDaily && !optedIn.has(`${svc.id}:${en.studentId}`)) { skipped++; continue; }
      // non-unique index (partial-payment splits): any existing row for the day means the learner was already billed
      const existing = await db.dailyCharge.findFirst({ where: { serviceId: svc.id, studentId: en.studentId, date: day } });
      if (existing) { skipped++; continue; }
      const classRate = classroomByStudent.get(en.studentId) ? rates.get(classroomByStudent.get(en.studentId)!) ?? null : null;
      const amount = effectivePrice(svc, en, classRate);
      if (amount <= 0) { skipped++; continue; }
      const charge = await db.dailyCharge.create({ data: { serviceId: svc.id, studentId: en.studentId, schoolId, date: day, amountCents: amount } });
      created++;
      // iEduPro apply_charge parity: auto-deduct from the item's prepaid balance
      // (balance → 0, remainder stays owed as arrears)
      const covered = await autoDeductFromItemBalance(db, charge, { byName: opts?.performedByName });
      // iEduPro daily_fee_audit_log: a CHARGE row per successful daily charge creation
      const arrearsBefore = arrearsByStudent.get(en.studentId) ?? 0;
      arrearsByStudent.set(en.studentId, arrearsBefore + (covered >= amount ? 0 : amount - covered));
      const walletTotal = walletByStudent.get(en.studentId) ?? 0;
      await logDailyFeeAudit(db, {
        schoolId, studentId: en.studentId, actionType: "CHARGE", serviceCode: svc.name, amountCents: amount,
        balanceBeforeCents: walletTotal, balanceAfterCents: walletTotal,
        arrearsBeforeCents: arrearsBefore, arrearsAfterCents: arrearsBefore + (covered >= amount ? 0 : amount - covered),
        performedByName: opts?.performedByName, performedByRole: opts?.performedByRole,
        reference: charge.id,
        notes: `day charge · ${svc.name} · ${day.toISOString().slice(0, 10)}${covered > 0 ? ` · ₵${(covered / 100).toFixed(2)} auto-deducted from item balance` : ""}`,
      });
      if (svc.chargeMode === "WEEKLY") weeklySeen.add(`${svc.id}:${en.studentId}`);
    }
  }
  return { created, skipped, transportSkipped };
}

// ── Transport usage / boarding direction (iedupro §1 — one-way fare model) ──
//  MORNING (in) → 1× one-way · AFTERNOON (out) → 1× one-way · BOTH → 2× one-way
//  NOT_USING (none) → waived, ₵0 · BOARDED → the fare recorded on the boarding mark
export const TRANSPORT_USAGES = ["BOTH", "MORNING", "AFTERNOON", "NOT_USING", "BOARDED"] as const;
export type TransportUsage = (typeof TRANSPORT_USAGES)[number];

/** Fare amounts for each direction option, given a learner's one-way route fare.
 *  Used by the collection UI to preview (iedupro shows the live total as the
 *  direction is picked: one-way 8 → both ways 16). */
export function usageFare(onewayCents: number, boardingFareCents?: number | null): Record<TransportUsage, number> {
  return {
    MORNING: onewayCents,
    AFTERNOON: onewayCents,
    BOTH: onewayCents * 2,
    NOT_USING: 0,
    BOARDED: boardingFareCents ?? onewayCents * 2,
  };
}

/** Resolve the ACTIVE daily-fee discount covering the transport service for one
 *  learner (CI3 get_student_discount_for_date parity — profile serviceIds scope,
 *  per-class rule override, catalog discounts, validity windows; most generous
 *  wins). Self-contained here to avoid an import cycle with lib/discounts.
 *  Returns null when nothing covers the fare. */
async function transportFareDiscount(
  db: PrismaClient, schoolId: string, studentId: string, now = new Date(),
): Promise<{ method: string; value: number } | null> {
  const [apps, svc, enroll] = await Promise.all([
    db.discountApplication.findMany({
      where: { schoolId, studentId, status: "ACTIVE" },
      include: {
        discount: { select: { type: true, value: true, scope: true } },
        profile: { select: { category: true, method: true, value: true, serviceIds: true, rules: { select: { classroomName: true, value: true } } } },
      },
    }) as unknown as Promise<any[]>,
    db.dailyService.findFirst({ where: { schoolId, category: "TRANSPORT" }, select: { id: true } }),
    db.enrollment.findFirst({ where: { studentId, status: "ACTIVE", classroom: { schoolId } }, select: { classroomId: true } }),
  ]);
  if (!svc) return null;
  let best: { method: string; value: number } | null = null;
  const netPerCedi = (m: string, v: number) => (m === "PERCENT" ? 1 - Math.min(100, Math.max(0, v)) / 100 : Math.max(0, 1 - Math.max(0, v) / 100));
  for (const a of apps) {
    if (a.validFrom && a.validFrom > now) continue;
    if (a.validTo && a.validTo < now) continue;
    let method: string | null = null;
    let value = 0;
    if (a.profile && a.profile.category === "DAILY_SERVICE") {
      const ids = String(a.profile.serviceIds ?? "*").trim();
      const all = !ids || ids === "*";
      if (!all && !ids.split(",").map((s: string) => s.trim()).filter(Boolean).includes(svc.id)) continue;
      value = a.valueOverride ?? a.profile.value;
      if (!a.valueOverride && a.profile.rules.length) {
        const byClass = a.profile.rules.filter((r: any) => r.classroomName && r.classroomName === enroll?.classroomId);
        const anyClass = a.profile.rules.filter((r: any) => !r.classroomName);
        const rule = byClass[byClass.length - 1] ?? anyClass[anyClass.length - 1];
        if (rule) value = rule.value;
      }
      method = a.profile.method;
    } else if (a.discount && a.discount.scope === "DAILY_SERVICE") {
      if (a.serviceId && a.serviceId !== svc.id) continue;
      method = a.discount.type;
      value = a.valueOverride ?? a.discount.value;
    }
    if (!method) continue;
    if (!best || netPerCedi(method, value) < netPerCedi(best.method, best.value)) best = { method, value };
  }
  return best;
}

/** Net a discounted amount off a fare (PERCENT % off, FIXED pesewas off).
 *  Mirrors the subsidies engine's subsidisedPrice so display and charging agree. */
export function netDiscountedCents(amountCents: number, method: string, value: number): number {
  if (method === "PERCENT") return Math.max(0, Math.round(amountCents * (1 - Math.min(100, Math.max(0, value)) / 100)));
  return Math.max(0, amountCents - Math.max(0, value));
}

/** Apply a usage choice to a learner's transport-fare charge on a given day.
 *  iEduPro parity: the charge is created lazily here (a direction pick at the
 *  counter materialises the day's transport bill). Returns the charge, or null
 *  when the learner has no active route assignment. Charge creations and fare
 *  adjustments are audit-logged (iEduPro daily_fee_audit_log). */
export async function applyTransportUsage(
  db: PrismaClient,
  schoolId: string,
  studentId: string,
  date: Date,
  usage: TransportUsage,
  opts?: { performedByName?: string; performedByRole?: string },
) {
  const fare = await resolveTransportFare(db, studentId);
  if (!fare) return null; // CI3: "Student not assigned to any route"
  const dStart = new Date(date); dStart.setHours(0, 0, 0, 0);
  const dEnd = new Date(date); dEnd.setHours(23, 59, 59, 999);
  const svc = await db.dailyService.findFirst({ where: { schoolId, category: "TRANSPORT" }, orderBy: { name: "asc" } });
  if (!svc) return null;

  // the day's boarding mark (if the conductor already recorded it) drives BOARDED
  const boarding = await db.transportBoarding.findFirst({
    where: { assignment: { studentId, active: true }, date: { gte: dStart, lte: dEnd } },
  });
  const options = usageFare(fare.onewayCents, boarding?.fareCents ?? null);
  /* CI3 parity: the daily-fee discount resolves for transport too — a full
     discount rides free, a partial one pays the net fare (process_daily_charges
     discount block). The charge records the NET amount. */
  const fareDiscount = await transportFareDiscount(db, schoolId, studentId, dStart);
  const rawAmount = options[usage];
  const amount = fareDiscount && rawAmount > 0 ? netDiscountedCents(rawAmount, fareDiscount.method, fareDiscount.value) : rawAmount;
  const fareOffCents = rawAmount > 0 ? rawAmount - amount : 0;

  const charge = await db.dailyCharge.findFirst({
    where: { schoolId, studentId, date: { gte: dStart, lte: dEnd }, service: { category: "TRANSPORT" } },
    include: { service: true },
  });
  if (!charge) {
    const createdCharge = await db.dailyCharge.create({
      data: {
        serviceId: svc.id, studentId, schoolId, date: dStart,
        amountCents: amount, usage,
        status: usage === "NOT_USING" ? "WAIVED" : "OWED",
      },
    });
    // iEduPro apply_charge parity: settle from the transport item's prepaid balance
    let covered = 0;
    if (createdCharge.status === "OWED" && amount > 0) {
      covered = await autoDeductFromItemBalance(db, createdCharge, { byName: opts?.performedByName });
    }
    if (amount > 0) {
      // iEduPro daily_fee_audit_log: the direction pick materialised the day's fare
      const owedAfter = amount - covered; // what actually landed in arrears
      const arrearsAfter = await arrearsTotalCents(db, studentId);
      await logDailyFeeAudit(db, {
        schoolId, studentId, actionType: "CHARGE", serviceCode: svc.name, amountCents: amount,
        arrearsBeforeCents: arrearsAfter - owedAfter, arrearsAfterCents: arrearsAfter,
        performedByName: opts?.performedByName, performedByRole: opts?.performedByRole,
        reference: createdCharge.id,
        notes: `transport fare · ${usage.toLowerCase()} · ${dStart.toISOString().slice(0, 10)}${fareOffCents > 0 && fareDiscount ? ` · discount −₵${(fareOffCents / 100).toFixed(2)} (${fareDiscount.method === "PERCENT" ? `${fareDiscount.value}%` : `₵${(fareDiscount.value / 100).toFixed(2)}`})` : ""}${covered > 0 ? ` · ₵${(covered / 100).toFixed(2)} auto-deducted from item balance` : ""}`,
      });
    }
    return createdCharge;
  }
  if (charge.status === "PAID") {
    // already settled — only stamp the usage marker
    return db.dailyCharge.update({ where: { id: charge.id }, data: { usage } });
  }
  let status = charge.status;
  if (usage === "NOT_USING") status = "WAIVED";
  else if (status === "WAIVED") status = "OWED"; // re-instating a waived charge
  const updated = await db.dailyCharge.update({ where: { id: charge.id }, data: { usage, amountCents: amount, status } });
  // audit the fare change when it moves what the learner owes (amount change or waive/re-instate)
  if (charge.status === "OWED" && status === "OWED" && amount !== charge.amountCents) {
    const delta = amount - charge.amountCents;
    const arrearsAfter = await arrearsTotalCents(db, studentId);
    await logDailyFeeAudit(db, {
      schoolId, studentId, actionType: "CHARGE", serviceCode: charge.service.name, amountCents: delta,
      arrearsBeforeCents: arrearsAfter - delta, arrearsAfterCents: arrearsAfter,
      performedByName: opts?.performedByName, performedByRole: opts?.performedByRole,
      reference: charge.id,
      notes: `transport fare adjusted · ${usage.toLowerCase()} · ${dStart.toISOString().slice(0, 10)}${fareOffCents > 0 && fareDiscount ? ` · discount −₵${(fareOffCents / 100).toFixed(2)}` : ""}`,
    });
  } else if (charge.status === "OWED" && status === "WAIVED") {
    const arrearsAfter = await arrearsTotalCents(db, studentId);
    await logDailyFeeAudit(db, {
      schoolId, studentId, actionType: "ADJUSTMENT", serviceCode: charge.service.name, amountCents: charge.amountCents,
      arrearsBeforeCents: arrearsAfter + charge.amountCents, arrearsAfterCents: arrearsAfter,
      performedByName: opts?.performedByName, performedByRole: opts?.performedByRole,
      reference: charge.id,
      notes: `transport fare waived · not using · ${dStart.toISOString().slice(0, 10)}`,
    });
  } else if (charge.status === "WAIVED" && status === "OWED") {
    const arrearsAfter = await arrearsTotalCents(db, studentId);
    await logDailyFeeAudit(db, {
      schoolId, studentId, actionType: "CHARGE", serviceCode: charge.service.name, amountCents: amount,
      arrearsBeforeCents: arrearsAfter - amount, arrearsAfterCents: arrearsAfter,
      performedByName: opts?.performedByName, performedByRole: opts?.performedByRole,
      reference: charge.id,
      notes: `transport fare re-instated · ${usage.toLowerCase()} · ${dStart.toISOString().slice(0, 10)}`,
    });
  }
  return updated;
}

// ── Daily-fee collection policy (iedupro §1) ──
export type CollectionMode = "CLASSROOM" | "CASHIER" | "HYBRID";
export type TeacherPerms = { mode: "ALL" | "NONE" | "SELECTIVE"; classroomIds: string[]; serviceIds: string[] };

export const DEFAULT_TEACHER_PERMS: TeacherPerms = { mode: "ALL", classroomIds: [], serviceIds: [] };

export function parseTeacherPerms(raw: string | null | undefined): TeacherPerms {
  if (!raw) return { ...DEFAULT_TEACHER_PERMS };
  try {
    const p = JSON.parse(raw);
    if (p && typeof p === "object" && ["ALL", "NONE", "SELECTIVE"].includes(p.mode)) {
      return { mode: p.mode, classroomIds: Array.isArray(p.classroomIds) ? p.classroomIds : [], serviceIds: Array.isArray(p.serviceIds) ? p.serviceIds : [] };
    }
  } catch { /* fallthrough */ }
  return { ...DEFAULT_TEACHER_PERMS };
}

/** Can this user collect a daily payment for this student (classroom + services scope)?
 *  Admins always may. CLASSROOM mode → teachers only; CASHIER mode → bursars/admins only;
 *  HYBRID → both. Teachers are additionally bound by the permission matrix. */
export function collectionAllowed(
  role: string,
  mode: CollectionMode,
  perms: TeacherPerms,
  ctx: { classroomId: string | null; serviceIds: string[] },
): { ok: boolean; reason?: string } {
  const admin = role === "SCHOOL_ADMIN" || role === "GROUP_OWNER";
  if (admin) return { ok: true };
  const isTeacher = role === "TEACHER";
  const isBursar = role === "ACCOUNTANT";
  if (mode === "CLASSROOM" && !isTeacher) return { ok: false, reason: "Collection is classroom-only — ask the class teacher to collect." };
  if (mode === "CASHIER" && !isBursar) return { ok: false, reason: "Collection is cashier-only — take payments to the bursar's counter." };
  if (isTeacher) {
    if (perms.mode === "NONE") return { ok: false, reason: "You have no daily-fee collection permission." };
    if (perms.mode === "SELECTIVE") {
      if (!ctx.classroomId || !perms.classroomIds.includes(ctx.classroomId))
        return { ok: false, reason: "You may not collect for this class." };
      const outside = ctx.serviceIds.filter((s) => !perms.serviceIds.includes(s));
      if (outside.length)
        return { ok: false, reason: "You may not collect some of these fee types." };
    }
  }
  return { ok: true };
}
