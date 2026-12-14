import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/session";
import { control, parsePlan, type PlanLite } from "@/lib/control";
import { getTenantClient } from "@/lib/tenant";
import type { PrismaClient } from "@prisma/client";

/* ── Wave 113 · Control-plane operator console ────────────────────────────
 * The control plane had no face: tenants signed up, trialled, and the only
 * lever the platform had was SUSPENDED being refused at auth. This console
 * is the rest of the lifecycle — tenant directory, suspend/activate,
 * plan upgrades/downgrades, trial extensions and the trial-end sweep that
 * materializes the platform ledger (the school-side enforcement already
 * derives expiry from dates; the sweep makes it visible platform-wide).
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

export async function GET(req: NextRequest) {
  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  if (user.role !== "SYSTEM_ADMIN") return denied();

  const [tenants, plans, indexCounts] = await Promise.all([
    control.tenant.findMany({ orderBy: { createdAt: "asc" } }),
    control.plan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    control.userIndex.groupBy({ by: ["tenantId"], _count: true }),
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
  return NextResponse.json({
    tenants: rows,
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
    const stale = await control.tenant.findMany({
      where: { kind: "SCHOOL", status: "TRIALING", trialEnd: { lt: new Date() } },
      select: { id: true, name: true, slug: true },
    });
    if (stale.length) {
      await control.tenant.updateMany({ where: { id: { in: stale.map((t) => t.id) } }, data: { status: "EXPIRED" } });
    }
    return NextResponse.json({ swept: stale.length, tenants: stale });
  }

  const tenant = await loadTenant();
  if (!tenant) return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
  const tdb = getTenantClient(tenant.dbName);

  // ── suspend: the lever that already bites (auth + tenantRoute refuse) ──
  if (action === "tenant.suspend") {
    const updated = await control.tenant.update({ where: { id: tenant.id }, data: { status: "SUSPENDED" } });
    return NextResponse.json({ tenant: { id: updated.id, status: updated.status } });
  }

  // ── activate: payment confirmed offline — a full term of access ──
  if (action === "tenant.activate") {
    const now = new Date();
    const periodEnd = new Date(now.getTime() + TERM_DAYS * 864e5);
    const [updated] = await Promise.all([
      control.tenant.update({ where: { id: tenant.id }, data: { status: "ACTIVE" } }),
      (async () => {
        const schoolId = await schoolIdIn(tdb);
        const sub = await subscriptionIn(tdb);
        if (schoolId && sub) {
          await tdb.saasSubscription.update({
            where: { id: sub.id },
            data: { status: "ACTIVE", currentPeriodStart: now, currentPeriodEnd: periodEnd, graceUntil: null, cancelledAt: null, note: `Activated by platform operator (${user.fullName ?? user.email})` },
          });
        }
      })().catch(() => null), // a gone/renamed tenant DB must not fail the control write
    ]);
    return NextResponse.json({ tenant: { id: updated.id, status: updated.status }, periodEnd });
  }

  // ── extend-trial: more days on the house; banner follows the dates ──
  if (action === "tenant.extend-trial") {
    const days = Math.max(1, Math.round(Number(body.days) || 30));
    const base = tenant.trialEnd && tenant.trialEnd.getTime() > Date.now() ? tenant.trialEnd : new Date();
    const trialEnd = new Date(base.getTime() + days * 864e5);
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

  return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
}
