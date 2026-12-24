import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/session";
import { control, parsePlan, type PlanLite } from "@/lib/control";
import { getTenantClient } from "@/lib/tenant";
import { cloudflareSettings } from "@/lib/cloudflare";
import { SAAS_CHANNELS, currentTermLabel, type SaasChannel } from "@/lib/saas";
import type { PrismaClient } from "@prisma/client";

/* ── Wave 113/115 · Control-plane operator console + platform money ledger ──
 * The control plane had no face: tenants signed up, trialled, and the only
 * lever the platform had was SUSPENDED being refused at auth. This console
 * is the rest of the lifecycle — tenant directory, suspend/activate,
 * plan upgrades/downgrades, trial extensions and the trial-end sweep that
 * materializes the platform ledger (the school-side enforcement already
 * derives expiry from dates; the sweep makes it visible platform-wide).
 *
 * Wave 115 closes the money loop. Until now, when a proprietor paid via
 * MoMo and an operator clicked Activate, NOTHING recorded the money: the
 * wave-90 invoice ledger lives inside each tenant's own database, so the
 * platform itself had no financial source of truth. Now:
 *
 *   · tenant.invoice  — bill a tenant at their plan's ₵/student/term × the
 *     live student count read from their own database (NSP-YYYY-NNNNNN)
 *   · tenant.payment  — settle an open invoice (channel + reference); the
 *     settlement and the activation are the SAME EVENT: control row →
 *     ACTIVE, tenant-DB subscription mirrored, payment recorded with the
 *     operator as the audit trail
 *   · GET             — auto-sweeps stale trials so the ledger reflects
 *     materialized reality, and returns invoices + financial summary
 *
 * SYSTEM_ADMIN only. Deliberately NOT GROUP_OWNER: wave-90's school-level
 * billing console stays operator-of-record for a deployment, but the
 * control plane is the platform itself — a tenant school's proprietor must
 * never see (or act on) another school's row.
 *
 * Status changes MIRROR into the school's own database: the tenant-DB
 * SaasSubscription is what the banner + 402 enforcement actually read
 * (provisioning creates it, getSubscriptionState derives from it), so an
 * activation/extension that only wrote the control row would leave the
 * school's banner lying. Every mutation that changes what a school
 * experiences reaches both stores, via getTenantClient(dbName).
 * ──────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

const TERM_DAYS = 120; // one GES term — matches the wave-90 sub.activate period
const DAY = 24 * 60 * 60 * 1000;

function denied(): NextResponse {
  return NextResponse.json({ error: "Platform operator access only" }, { status: 403 });
}

/** Mirror a control-plane plan into a tenant DB (the provisioning shape). */
async function mirrorPlan(tdb: PrismaClient, planLite: PlanLite, sortOrder: number) {
  return tdb.saasPlan.upsert({
    where: { code: planLite.code },
    update: {
      name: planLite.name, description: planLite.description,
      pricePerStudentPerTermCents: planLite.pricePerStudentPerTermCents,
      trialDays: planLite.trialDays, maxStudents: planLite.maxStudents,
      features: JSON.stringify(planLite.features), active: true,
    },
    create: {
      code: planLite.code, name: planLite.name, description: planLite.description,
      pricePerStudentPerTermCents: planLite.pricePerStudentPerTermCents,
      trialDays: planLite.trialDays, maxStudents: planLite.maxStudents,
      features: JSON.stringify(planLite.features), sortOrder,
    },
  });
}

async function schoolIdIn(tdb: PrismaClient): Promise<string | null> {
  const school = await tdb.school.findFirst({ select: { id: true } });
  return school?.id ?? null;
}

/** The tenant DB's live subscription row (provisioning guarantees one). */
async function subscriptionIn(tdb: PrismaClient) {
  return tdb.saasSubscription.findFirst({ orderBy: { createdAt: "asc" } });
}

/** Activate a tenant everywhere: control status + the tenant-DB subscription
 *  row (what the school's banner and 402 enforcement read). Control write is
 *  authoritative; the mirror is best-effort so a gone/renamed tenant database
 *  never fails the money event. Returns the new period end. */
async function activateTenant(tenant: { id: string; dbName: string }, note: string): Promise<Date> {
  const now = new Date();
  const periodEnd = new Date(now.getTime() + TERM_DAYS * DAY);
  await Promise.all([
    control.tenant.update({ where: { id: tenant.id }, data: { status: "ACTIVE" } }),
    (async () => {
      const tdb = getTenantClient(tenant.dbName);
      const schoolId = await schoolIdIn(tdb);
      const sub = await subscriptionIn(tdb);
      if (schoolId && sub) {
        await tdb.saasSubscription.update({
          where: { id: sub.id },
          data: { status: "ACTIVE", currentPeriodStart: now, currentPeriodEnd: periodEnd, graceUntil: null, cancelledAt: null, note },
        });
      }
    })().catch(() => null),
  ]);
  return periodEnd;
}

/** Trial-end sweep: TRIALING tenants past their end → EXPIRED. Idempotent;
 *  runs on every console load (so the platform ledger reflects materialized
 *  reality without waiting for an operator to click) and on demand. */
async function sweepStaleTrials() {
  const stale = await control.tenant.findMany({
    where: { kind: "SCHOOL", status: "TRIALING", trialEnd: { lt: new Date() } },
    select: { id: true, name: true, slug: true },
  });
  if (stale.length) {
    await control.tenant.updateMany({ where: { id: { in: stale.map((t) => t.id) } }, data: { status: "EXPIRED" } });
  }
  return stale.length;
}

/** Platform invoice numbers: NSP-2026-000001 (NSB- is the school-side sequence). */
async function nextPlatformInvoiceNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `NSP-${year}-`;
  const last = await control.tenantInvoice.findFirst({
    where: { number: { startsWith: prefix } },
    orderBy: { number: "desc" },
  });
  const seq = last ? parseInt(last.number.slice(prefix.length), 10) + 1 : 1;
  return `${prefix}${String(seq).padStart(6, "0")}`;
}

export async function GET(req: NextRequest) {
  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  if (user.role !== "SYSTEM_ADMIN") return denied();

  // sweep FIRST so the returned summary reflects materialized lifecycle state
  let swept = 0;
  try {
    swept = await sweepStaleTrials();
  } catch {
    // a sweep failure must never break the console load
  }

  const [tenants, plans, indexCounts, invoices] = await Promise.all([
    control.tenant.findMany({ orderBy: { createdAt: "asc" } }),
    control.plan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    control.userIndex.groupBy({ by: ["tenantId"], _count: true }),
    control.tenantInvoice.findMany({
      include: { tenant: { select: { name: true, slug: true } }, payments: { orderBy: { recordedAt: "asc" } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);
  const usersByTenant = new Map(indexCounts.map((c) => [c.tenantId, c._count]));
  const planByCode = new Map(plans.map((p) => [p.code, p]));
  const now = Date.now();

  const rows = tenants.map((t) => {
    const planRow = planByCode.get(t.planCode);
    const lite = planRow ? parsePlan(planRow) : null;
    const trialEnd = t.trialEnd ? t.trialEnd.getTime() : null;
    const daysLeft = trialEnd !== null ? Math.ceil((trialEnd - now) / 864e5) : null;
    return {
      id: t.id, slug: t.slug, name: t.name, dbName: t.dbName, kind: t.kind, status: t.status,
      planCode: lite?.code ?? t.planCode, planName: lite?.name ?? t.planCode, pricePerStudentPerTermCents: lite?.pricePerStudentPerTermCents ?? 0,
      adminName: t.adminName, adminEmail: t.adminEmail, adminPhone: t.adminPhone,
      town: t.town, region: t.region, trialStart: t.trialStart, trialEnd: t.trialEnd,
      createdAt: t.createdAt, users: usersByTenant.get(t.id) ?? 0,
      trialEnded: t.status === "TRIALING" && daysLeft !== null && daysLeft <= 0,
      daysLeft,
    };
  });

  const schools = rows.filter((r) => r.kind === "SCHOOL");
  const termLabel = currentTermLabel();
  const paidThisTerm = invoices.filter((i) => i.status === "PAID" && i.termLabel === termLabel);
  // tenant web addresses: <slug> + the configured subdomain suffix + zone
  // (wave 92 DNS automation — surfaced so the operator can see/visit every
  // school's live address right from the console)
  const cf = await cloudflareSettings().catch(() => null);
  const domainTemplate = cf && cf.zoneName ? `${cf.suffix}.${cf.zoneName}` : null;

  return NextResponse.json({
    tenants: rows,
    domainTemplate,
    plans: plans.map((p) => { const l = parsePlan(p); return { code: l.code, name: l.name, pricePerStudentPerTermCents: l.pricePerStudentPerTermCents, moduleCount: l.moduleCodes.length }; }),
    summary: {
      schools: schools.length,
      trialing: schools.filter((r) => r.status === "TRIALING").length,
      trialEnded: schools.filter((r) => r.trialEnded).length,
      active: schools.filter((r) => r.status === "ACTIVE").length,
      suspended: rows.filter((r) => r.status === "SUSPENDED").length,
      expired: schools.filter((r) => r.status === "EXPIRED").length,
      users: rows.reduce((a, r) => a + r.users, 0),
    },
    // ── wave 115 · the platform money ledger ──
    invoices: invoices.map((i) => ({
      id: i.id, number: i.number, tenantId: i.tenantId, tenantName: i.tenant.name,
      planCode: i.planCode, termLabel: i.termLabel, studentCount: i.studentCount,
      amountCents: i.amountCents, status: i.status, dueAt: i.dueAt, paidAt: i.paidAt,
      note: i.note, createdAt: i.createdAt,
      payments: i.payments.map((p) => ({ id: p.id, amountCents: p.amountCents, channel: p.channel, reference: p.reference, recordedBy: p.recordedBy, recordedAt: p.recordedAt })),
    })),
    fin: {
      collectedTermCents: paidThisTerm.reduce((a, i) => a + i.amountCents, 0),
      collectedTermInvoices: paidThisTerm.length,
      outstandingCents: invoices.filter((i) => i.status === "SENT").reduce((a, i) => a + i.amountCents, 0),
      outstandingInvoices: invoices.filter((i) => i.status === "SENT").length,
      payingSchools: schools.filter((r) => r.status === "ACTIVE").length,
    },
    channels: SAAS_CHANNELS,
    swept,
  });
}

export async function POST(req: NextRequest) {
  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  if (user.role !== "SYSTEM_ADMIN") return denied();
  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? "");

  const loadTenant = async () => {
    const tenant = await control.tenant.findUnique({ where: { id: String(body.tenantId ?? "") } });
    return tenant && tenant.kind === "SCHOOL" ? tenant : null;
  };

  // ── the sweep: TRIALING past trial end → EXPIRED (platform ledger) ──
  if (action === "tenant.sweep") {
    const swept = await sweepStaleTrials();
    return NextResponse.json({ swept });
  }

  // ── wave 115 · tenant.payment: settle an invoice — the money IS the switch.
  //    Keyed on invoiceId (the tenant is resolved THROUGH the invoice), so it
  //    must run BEFORE the tenantId gate below. ──
  if (action === "tenant.payment") {
    const invoice = await control.tenantInvoice.findUnique({
      where: { id: String(body.invoiceId ?? "") },
      include: { tenant: true },
    });
    if (!invoice || invoice.tenant.kind !== "SCHOOL") return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    if (invoice.status !== "SENT") return NextResponse.json({ error: `Invoice is ${invoice.status.toLowerCase()} — only sent invoices can be settled` }, { status: 400 });
    const requested = String(body.channel ?? "MOMO");
    const channel: SaasChannel = (SAAS_CHANNELS as readonly string[]).includes(requested) ? requested as SaasChannel : "MOMO";
    const operator = user.fullName ?? user.email;
    const now = new Date();
    // ledger first (source of truth), then the activation it purchases
    const [payment, updated] = await control.$transaction([
      control.tenantPayment.create({
        data: { invoiceId: invoice.id, amountCents: invoice.amountCents, channel, reference: body.reference ? String(body.reference) : null, recordedBy: operator },
      }),
      control.tenantInvoice.update({ where: { id: invoice.id }, data: { status: "PAID", paidAt: now } }),
    ]);
    const periodEnd = await activateTenant(invoice.tenant, `Paid via ${channel}${body.reference ? ` (${String(body.reference)})` : ""} — invoice ${invoice.number} (${operator})`);
    return NextResponse.json({ payment, invoice: updated, tenantStatus: "ACTIVE", periodEnd });
  }

  // ── wave 115 · tenant.void-invoice: cancel an open bill (mistake, goodwill…) ──
  if (action === "tenant.void-invoice") {
    const invoice = await control.tenantInvoice.findUnique({ where: { id: String(body.invoiceId ?? "") } });
    if (!invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    if (invoice.status === "PAID") return NextResponse.json({ error: "Paid invoices cannot be voided" }, { status: 400 });
    const updated = await control.tenantInvoice.update({ where: { id: invoice.id }, data: { status: "VOID" } });
    return NextResponse.json({ invoice: updated });
  }

  const tenant = await loadTenant();
  if (!tenant) return NextResponse.json({ error: "Tenant not found" }, { status: 404 });

  // ── suspend: the lever that already bites (auth + tenantRoute refuse) ──
  if (action === "tenant.suspend") {
    const updated = await control.tenant.update({ where: { id: tenant.id }, data: { status: "SUSPENDED" } });
    return NextResponse.json({ tenant: { id: updated.id, status: updated.status } });
  }

  // ── activate: payment confirmed offline — a full term of access ──
  if (action === "tenant.activate") {
    const periodEnd = await activateTenant(tenant, `Activated by platform operator (${user.fullName ?? user.email})`);
    return NextResponse.json({ tenant: { id: tenant.id, status: "ACTIVE" }, periodEnd });
  }

  // ── extend-trial: more days on the house; banner follows the dates ──
  if (action === "tenant.extend-trial") {
    const days = Math.max(1, Math.round(Number(body.days) || 30));
    const base = tenant.trialEnd && tenant.trialEnd.getTime() > Date.now() ? tenant.trialEnd : new Date();
    const trialEnd = new Date(base.getTime() + days * DAY);
    const tdb = getTenantClient(tenant.dbName);
    await Promise.all([
      control.tenant.update({ where: { id: tenant.id }, data: { status: "TRIALING", trialEnd } }),
      (async () => {
        const sub = await subscriptionIn(tdb);
        if (sub) await tdb.saasSubscription.update({ where: { id: sub.id }, data: { status: "TRIALING", currentPeriodEnd: trialEnd, graceUntil: null } });
      })().catch(() => null),
    ]);
    return NextResponse.json({ trialEnd });
  }

  // ── set-plan: upgrade/downgrade — module scope changes on next context load ──
  if (action === "tenant.set-plan") {
    const planCode = String(body.planCode ?? "");
    const plan = await control.plan.findUnique({ where: { code: planCode } });
    if (!plan || !plan.active) return NextResponse.json({ error: "Plan not found" }, { status: 404 });
    const nextLite = parsePlan(plan);
    const tdb = getTenantClient(tenant.dbName);
    await Promise.all([
      control.tenant.update({ where: { id: tenant.id }, data: { planCode: plan.code } }),
      (async () => {
        const mirrored = await mirrorPlan(tdb, nextLite, plan.code === "starter" ? 0 : plan.code === "growth" ? 1 : 2);
        const sub = await subscriptionIn(tdb);
        if (sub) await tdb.saasSubscription.update({ where: { id: sub.id }, data: { planId: mirrored.id } });
      })().catch(() => null),
    ]);
    return NextResponse.json({ planCode: plan.code, planName: plan.name });
  }

  // ── wave 115 · tenant.invoice: bill the tenant at plan rate × live students ──
  if (action === "tenant.invoice") {
    const plan = await control.plan.findUnique({ where: { code: tenant.planCode } });
    if (!plan || !plan.active) return NextResponse.json({ error: "The tenant's plan is no longer active" }, { status: 404 });
    const open = await control.tenantInvoice.findFirst({ where: { tenantId: tenant.id, status: "SENT" } });
    if (open) return NextResponse.json({ error: `Open invoice ${open.number} already exists — settle or void it first` }, { status: 400 });
    const tdb = getTenantClient(tenant.dbName);
    const schoolId = await schoolIdIn(tdb).catch(() => null);
    if (!schoolId) return NextResponse.json({ error: "Tenant database is not reachable" }, { status: 400 });
    const studentCount = await tdb.enrollment.count({ where: { schoolId, status: "ACTIVE" } }).catch(() => 0);
    if (studentCount <= 0) return NextResponse.json({ error: "No active students to bill — activate the school manually instead" }, { status: 400 });
    const lite = parsePlan(plan);
    const invoice = await control.tenantInvoice.create({
      data: {
        number: await nextPlatformInvoiceNumber(),
        tenantId: tenant.id,
        planCode: plan.code,
        termLabel: currentTermLabel(),
        studentCount,
        amountCents: lite.pricePerStudentPerTermCents * studentCount,
        status: "SENT",
        dueAt: new Date(Date.now() + 14 * DAY),
        note: `${plan.name} — ${studentCount} students × ₵${(lite.pricePerStudentPerTermCents / 100).toFixed(2)}`,
      },
    });
    return NextResponse.json({ invoice });
  }

  return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
}
