import { NextRequest, NextResponse } from "next/server";
import { control, parsePlan } from "@/lib/control";
import { getTenantClient } from "@/lib/tenant";
import { cloudflareSettings } from "@/lib/cloudflare";
import { getUser } from "@/lib/session";

/* ── Wave 145 · Operator console — one client, deeply known ───────────────
 * The client-detail workspace the operator portal opens per tenant: the
 * control-plane row, the school's indexed users, the platform invoice
 * history, plus LIVE numbers read from the tenant's own database (students,
 * staff, classrooms and the mirrored subscription the school's banner
 * reads). Everything best-effort: a gone or warming database must never
 * break the console — stats degrade to null and the workflow stays usable.
 * SYSTEM_ADMIN only.
 * ──────────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  if (user.role !== "SYSTEM_ADMIN")
    return NextResponse.json({ error: "Platform operator access only" }, { status: 403 });

  const { id } = await ctx.params;
  const tenant = await control.tenant.findUnique({
    where: { id },
    include: {
      invoices: {
        include: { payments: { orderBy: { recordedAt: "asc" } } },
        orderBy: { createdAt: "desc" },
      },
      indexEntries: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!tenant) return NextResponse.json({ error: "Tenant not found" }, { status: 404 });

  const plan = await control.plan.findUnique({ where: { code: tenant.planCode } });
  const lite = plan ? parsePlan(plan) : null;

  // live stats + the mirrored subscription, straight from the school's own
  // database — wrapped so a dead database degrades instead of failing
  const tdb = getTenantClient(tenant.dbName);
  const stats = await (async () => {
    try {
      const school = await tdb.school.findFirst({ select: { id: true } });
      const since = new Date(Date.now() - 30 * 864e5);
      const [students, staff, classrooms, recentLogins] = await Promise.all([
        school ? tdb.enrollment.count({ where: { schoolId: school.id, status: "ACTIVE" } }) : 0,
        school ? tdb.staff.count({ where: { schoolId: school.id, active: true } }) : 0,
        school ? tdb.classroom.count({ where: { schoolId: school.id } }) : 0,
        tdb.user.count({ where: { lastLoginAt: { gte: since } } }),
      ]);
      return { reachable: true, students, staff, classrooms, recentLogins } as const;
    } catch {
      return { reachable: false, students: null, staff: null, classrooms: null, recentLogins: null } as const;
    }
  })();

  const subscription = await tdb.saasSubscription
    .findFirst({ orderBy: { createdAt: "asc" } })
    .then((s) =>
      s
        ? {
            status: s.status, currentPeriodStart: s.currentPeriodStart, currentPeriodEnd: s.currentPeriodEnd,
            graceUntil: s.graceUntil, cancelledAt: s.cancelledAt, note: s.note,
          }
        : null,
    )
    .catch(() => null);

  const cf = await cloudflareSettings().catch(() => null);
  const domainTemplate = cf && cf.zoneName ? `${cf.suffix}.${cf.zoneName}` : null;
  const domain = domainTemplate ? `${tenant.slug}${domainTemplate}` : null;

  const now = Date.now();
  const trialEnd = tenant.trialEnd ? tenant.trialEnd.getTime() : null;
  return NextResponse.json({
    tenant: {
      id: tenant.id, slug: tenant.slug, name: tenant.name, dbName: tenant.dbName, kind: tenant.kind,
      status: tenant.status, adminName: tenant.adminName, adminEmail: tenant.adminEmail, adminPhone: tenant.adminPhone,
      town: tenant.town, region: tenant.region, trialStart: tenant.trialStart, trialEnd: tenant.trialEnd,
      createdAt: tenant.createdAt, updatedAt: tenant.updatedAt,
      daysLeft: trialEnd !== null ? Math.ceil((trialEnd - now) / 864e5) : null,
    },
    plan: lite
      ? { code: lite.code, name: lite.name, description: lite.description, pricePerStudentPerTermCents: lite.pricePerStudentPerTermCents, maxStudents: lite.maxStudents, trialDays: lite.trialDays, features: lite.features, moduleCount: lite.moduleCodes.length }
      : null,
    domain,
    stats,
    subscription,
    users: tenant.indexEntries.map((e) => ({ id: e.id, email: e.email, role: e.role, createdAt: e.createdAt })),
    invoices: tenant.invoices.map((i) => ({
      id: i.id, number: i.number, planCode: i.planCode, termLabel: i.termLabel, studentCount: i.studentCount,
      amountCents: i.amountCents, status: i.status, dueAt: i.dueAt, paidAt: i.paidAt, note: i.note, createdAt: i.createdAt,
      payments: i.payments.map((p) => ({ id: p.id, amountCents: p.amountCents, channel: p.channel, reference: p.reference, recordedBy: p.recordedBy, recordedAt: p.recordedAt })),
    })),
  });
}
