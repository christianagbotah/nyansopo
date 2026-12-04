import { db } from "@/lib/db";

/* ── Wave 90 · SaaS billing — Nyansapo charging SCHOOLS (not parents) ──────
 * Plans are priced per-student-per-term. Every school automatically gets a
 * TRIALING subscription the first time its state is read, so upgrades never
 * brick an existing installation. Enforcement is SOFT: this module only
 * reports state; the shell renders a banner for admins. A school is never
 * locked out mid-term (Ghana reality: fee income is lumpy, term boundaries
 * are when decisions happen).
 * ──────────────────────────────────────────────────────────────────────── */

export type SubscriptionState = {
  subscriptionId: string | null;
  status: "TRIALING" | "ACTIVE" | "PAST_DUE" | "EXPIRED" | "CANCELLED";
  planCode: string | null;
  planName: string | null;
  pricePerStudentPerTermCents: number;
  studentCount: number;
  periodEnd: Date | null;
  daysLeft: number | null;
  graceUntil: Date | null;
  /** ok | trial | grace | expired — drives the shell banner */
  enforcement: "ok" | "trial" | "grace" | "expired";
  termLabel: string;
};

const DAY = 24 * 60 * 60 * 1000;
const GRACE_DAYS = 14;

/** Current Ghana school term label, e.g. "Term 1 2026/27". */
export function currentTermLabel(d = new Date()): string {
  const y = d.getFullYear();
  const m = d.getMonth(); // 0-based
  // GES calendar: T1 Sep–Dec, T2 Jan–Mar, T3 Apr–Jul
  if (m >= 8) return `Term 1 ${y}/${String(y + 1).slice(2)}`;
  if (m <= 2) return `Term 2 ${y - 1}/${String(y).slice(2)}`;
  if (m <= 6) return `Term 3 ${y - 1}/${String(y).slice(2)}`;
  return `Vacation ${y}`; // August
}

async function ensureSubscription(schoolId: string) {
  let sub = await db.saasSubscription.findUnique({ where: { schoolId }, include: { plan: true } });
  if (sub) return sub;
  const plan =
    (await db.saasPlan.findFirst({ where: { active: true, code: "starter" } })) ??
    (await db.saasPlan.findFirst({ where: { active: true }, orderBy: { sortOrder: "asc" } }));
  if (!plan) return null; // plans not seeded yet — billing dormant
  const now = new Date();
  sub = await db.saasSubscription.create({
    data: {
      schoolId,
      planId: plan.id,
      status: "TRIALING",
      currentPeriodStart: now,
      currentPeriodEnd: new Date(now.getTime() + plan.trialDays * DAY),
    },
    include: { plan: true },
  });
  return sub;
}

/** The one call the shell banner + billing console use. Never throws for missing rows. */
export async function getSubscriptionState(schoolId: string): Promise<SubscriptionState> {
  const [sub, studentCount] = await Promise.all([
    ensureSubscription(schoolId),
    db.enrollment.count({ where: { schoolId, status: "ACTIVE" } }).catch(() => 0),
  ]);
  const termLabel = currentTermLabel();
  if (!sub) {
    return {
      subscriptionId: null, status: "TRIALING", planCode: null, planName: null,
      pricePerStudentPerTermCents: 0, studentCount, periodEnd: null, daysLeft: null,
      graceUntil: null, enforcement: "ok", termLabel,
    };
  }
  const now = Date.now();
  const periodEnd = sub.currentPeriodEnd;
  const daysLeft = periodEnd ? Math.ceil((periodEnd.getTime() - now) / DAY) : null;
  const graceUntil = sub.graceUntil ?? (periodEnd && sub.status !== "CANCELLED"
    ? new Date(periodEnd.getTime() + GRACE_DAYS * DAY) : null);

  let status = sub.status as SubscriptionState["status"];
  if (status === "TRIALING" && daysLeft !== null && daysLeft <= 0) {
    status = "PAST_DUE"; // trial elapsed without activation
  } else if (status === "ACTIVE" && daysLeft !== null && daysLeft <= 0) {
    status = "PAST_DUE"; // term elapsed without renewal
  }
  if (status === "PAST_DUE" && graceUntil && now > graceUntil.getTime()) status = "EXPIRED";

  const enforcement: SubscriptionState["enforcement"] =
    status === "TRIALING" ? "trial" : status === "ACTIVE" ? "ok" : status === "PAST_DUE" ? "grace" : "expired";

  return {
    subscriptionId: sub.id,
    status,
    planCode: sub.plan.code,
    planName: sub.plan.name,
    pricePerStudentPerTermCents: sub.plan.pricePerStudentPerTermCents,
    studentCount,
    periodEnd,
    daysLeft,
    graceUntil,
    enforcement,
    termLabel,
  };
}

/** Sequential human invoice numbers: NSB-2026-000042. */
export async function nextInvoiceNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `NSB-${year}-`;
  const last = await db.saasInvoice.findFirst({
    where: { number: { startsWith: prefix } },
    orderBy: { number: "desc" },
  });
  const seq = last ? parseInt(last.number.slice(prefix.length), 10) + 1 : 1;
  return `${prefix}${String(seq).padStart(6, "0")}`;
}

/** Create a term invoice for a subscription at the plan's per-student price. */
export async function createTermInvoice(args: {
  schoolId: string;
  subscriptionId?: string | null;
  planId?: string | null;
  termLabel?: string;
  note?: string;
}) {
  const sub = args.subscriptionId
    ? await db.saasSubscription.findUnique({ where: { id: args.subscriptionId }, include: { plan: true } })
    : await db.saasSubscription.findUnique({ where: { schoolId: args.schoolId }, include: { plan: true } });
  const plan = args.planId ? await db.saasPlan.findUnique({ where: { id: args.planId } }) : sub?.plan;
  if (!plan) return null;
  const studentCount = await db.enrollment.count({ where: { schoolId: args.schoolId, status: "ACTIVE" } });
  const amountCents = plan.pricePerStudentPerTermCents * studentCount;
  const termLabel = args.termLabel ?? currentTermLabel();
  const due = new Date(Date.now() + 14 * DAY);
  return db.saasInvoice.create({
    data: {
      number: await nextInvoiceNumber(),
      schoolId: args.schoolId,
      subscriptionId: sub?.id ?? null,
      termLabel,
      studentCount,
      amountCents,
      status: "SENT",
      dueAt: due,
      note: args.note ?? `${plan.name} — ${studentCount} students × ₵${(plan.pricePerStudentPerTermCents / 100).toFixed(2)}`,
    },
  });
}

export const SAAS_CHANNELS = ["MOMO", "PAYSTACK", "FLUTTERWAVE", "BANK", "CASH"] as const;
export type SaasChannel = (typeof SAAS_CHANNELS)[number];
