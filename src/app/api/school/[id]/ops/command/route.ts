import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { opsAuth } from "@/lib/ops-auth";

/* ── Wave 138 · Command Center — the whole school, one screen ────────────
 * A single mobile-first roundtrip for the head of school: today's KPIs
 * (learners present, teachers on post, fees collected, devices online),
 * the second-tier counters (buses, library, visitors, alerts), an
 * actionable alert list, and a merged live-activity feed across the
 * registers that matter — biometric punches, payments, visitors, buses,
 * library issues and security events. Reads only; every source query is
 * indexed (wave 134). */

const DAY_MS = 86_400_000;
const now = () => new Date();
const dayStart = () => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
};
const iso = (d: Date | string | null | undefined) => {
  if (!d) return null;
  const date = d instanceof Date ? d : new Date(d);
  return isNaN(date.getTime()) ? null : date.toISOString();
};

type FeedItem = { id: string; kind: string; at: string; label: string; detail?: string };

const METHOD_LABEL: Record<string, string> = {
  CASH: "cash at the desk",
  MOMO_MTN: "MoMo MTN",
  MOMO_TELECEL: "Telecel MoMo",
  MOMO_AT: "MoMo AT",
  BANK: "bank transfer",
  CARD: "card",
  CHEQUE: "cheque",
};

async function GET_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const auth = await opsAuth(req, schoolId, "GET", { perms: [] });
  if (!auth.ok) return auth.res;

  const today = dayStart();
  const weekAgo = new Date(today.getTime() - 7 * DAY_MS);

  const [
    enrolment, staffTotal, staffRows, sessionsToday, paymentsToday, tripsToday,
    libraryOut, libraryOverdue, visitorsOnSite, bioDevices, cameras, pendingLeaves,
    unmappedPunches, recentPunches, recentPayments, recentVisitors, recentLoans, recentEvents,
  ] = await Promise.all([
    db.enrollment.count({ where: { schoolId, status: "ACTIVE" } }),
    db.staff.count({ where: { schoolId, active: true } }),
    db.staffAttendance.findMany({
      where: { schoolId, date: today },
      select: { status: true, source: true },
    }),
    db.attendanceSession.findMany({ where: { schoolId, date: { gte: today } }, select: { id: true } }),
    db.payment.findMany({
      where: { schoolId, paidAt: { gte: today }, paymentType: "PAYMENT" },
      select: { amountCents: true },
    }),
    db.transportTrip.findMany({
      where: { route: { schoolId }, date: { gte: today } },
      include: { route: { select: { name: true } } },
    }),
    db.libraryLoan.count({ where: { schoolId, returnedAt: null } }),
    db.libraryLoan.count({ where: { schoolId, returnedAt: null, dueAt: { lt: now() } } }),
    db.visitor.count({ where: { schoolId, status: "ON_SITE" } }),
    db.biometricDevice.findMany({ where: { schoolId, active: true }, select: { status: true, name: true } }),
    db.cctvCamera.findMany({ where: { schoolId, active: true }, select: { status: true, streamType: true, name: true } }),
    db.leaveRequest.count({ where: { schoolId, status: "PENDING" } }),
    db.biometricPunch.findMany({
      where: { schoolId, staffId: null, punchedAt: { gte: weekAgo } },
      select: { deviceUserId: true },
      distinct: ["deviceUserId"],
    }),
    db.biometricPunch.findMany({
      where: { schoolId },
      orderBy: { punchedAt: "desc" },
      take: 8,
      include: { staff: { select: { fullName: true } }, device: { select: { name: true } } },
    }),
    db.payment.findMany({
      where: { schoolId, paidAt: { gte: today }, paymentType: "PAYMENT" },
      orderBy: { paidAt: "desc" },
      take: 6,
      include: { student: { select: { firstName: true, lastName: true } } },
    }),
    db.visitor.findMany({
      where: { schoolId },
      orderBy: { timeIn: "desc" },
      take: 4,
      select: { id: true, name: true, organisation: true, purpose: true, timeIn: true, status: true },
    }),
    db.libraryLoan.findMany({
      where: { schoolId },
      orderBy: { issuedAt: "desc" },
      take: 3,
      include: { book: { select: { title: true } }, student: { select: { firstName: true, lastName: true } } },
    }),
    db.cctvEvent.findMany({
      where: { schoolId },
      orderBy: { at: "desc" },
      take: 4,
      include: { camera: { select: { name: true } } },
    }),
  ]);

  /* learners present today — from any class register taken today */
  let present = 0;
  let marked = 0;
  if (sessionsToday.length) {
    const records = await db.attendanceRecord.findMany({
      where: { sessionId: { in: sessionsToday.map((s) => s.id) } },
      select: { status: true },
    });
    marked = records.length;
    present = records.filter((r) => r.status === "PRESENT").length;
  }

  /* teachers on post */
  const onPost = staffRows.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
  const clockedByBiometric = staffRows.filter((r) => r.source === "BIOMETRIC").length;

  /* fees collected today */
  const feesCents = paymentsToday.reduce((s, p) => s + p.amountCents, 0);

  /* buses */
  const busTrips = tripsToday.filter((t) => t.morningCount != null || t.eveningCount != null).length;
  const busRiders = tripsToday.reduce((s, t) => s + (t.morningCount ?? 0) + (t.eveningCount ?? 0), 0);

  /* devices */
  const bioOnline = bioDevices.filter((d) => d.status === "ONLINE").length;
  const camOnline = cameras.filter((c) => (c.streamType === "SIMULATED" ? true : c.status === "ONLINE")).length;
  const devicesOnline = bioOnline + camOnline;
  const devicesTotal = bioDevices.length + cameras.length;

  /* actionable alerts */
  const offlineBio = bioDevices.filter((d) => d.status !== "ONLINE").map((d) => `Terminal "${d.name}" is ${d.status.toLowerCase()}`);
  const alerts: { id: string; label: string; module: string; tab?: string }[] = [];
  if (unmappedPunches.length)
    alerts.push({ id: "a-unmapped", label: `${unmappedPunches.length} biometric user ID${unmappedPunches.length === 1 ? "" : "s"} punching but not mapped to staff`, module: "biometric", tab: "mappings" });
  for (const d of offlineBio) alerts.push({ id: `a-${d}`, label: d, module: "biometric" });
  if (libraryOverdue > 0)
    alerts.push({ id: "a-overdue", label: `${libraryOverdue} library book${libraryOverdue === 1 ? "" : "s"} overdue`, module: "library" });
  if (pendingLeaves > 0)
    alerts.push({ id: "a-leaves", label: `${pendingLeaves} staff leave request${pendingLeaves === 1 ? "" : "s"} awaiting a decision`, module: "staffduty", tab: "leave" });

  /* live activity feed */
  const feed: FeedItem[] = [];
  for (const p of recentPunches)
    feed.push({
      id: `p-${p.id}`, kind: "PUNCH", at: iso(p.punchedAt)!,
      label: p.staff?.fullName ? `${p.staff.fullName} clocked ${p.direction === "OUT" ? "out" : "in"}` : `Unmapped user ${p.deviceUserId} punched`,
      detail: `${p.device?.name ?? "terminal"} · ${p.verifyMode.toLowerCase()}`,
    });
  for (const p of recentPayments)
    feed.push({
      id: `pay-${p.id}`, kind: "PAYMENT", at: iso(p.paidAt)!,
      label: `${p.student ? `${p.student.firstName} ${p.student.lastName}` : "A payer"} — GH₵ ${(p.amountCents / 100).toLocaleString()}`,
      detail: METHOD_LABEL[p.method] ?? p.method.toLowerCase(),
    });
  for (const v of recentVisitors)
    feed.push({
      id: `vis-${v.id}`, kind: "VISITOR", at: iso(v.timeIn)!,
      label: `${v.name} signed in${v.status === "DEPARTED" ? " (departed)" : ""}`,
      detail: [v.organisation, v.purpose].filter(Boolean).join(" · "),
    });
  for (const t of tripsToday)
    feed.push({
      id: `bus-${t.id}`, kind: "BUS", at: iso(t.date)!,
      label: `${t.route?.name ?? "Route"} bus logged${t.morningCount != null ? ` — ${t.morningCount} aboard (morning)` : ""}`,
      detail: t.recordedByName ?? undefined,
    });
  for (const l of recentLoans)
    feed.push({
      id: `lib-${l.id}`, kind: "LIBRARY", at: iso(l.issuedAt)!,
      label: `${l.student ? `${l.student.firstName} ${l.student.lastName}` : "A learner"} borrowed “${l.book?.title ?? "a book"}”`,
    });
  for (const e of recentEvents)
    feed.push({
      id: `sec-${e.id}`, kind: "SECURITY", at: iso(e.at)!,
      label: `${e.camera?.name ?? "Campus"} — ${e.kind.replace("CAMERA_", "camera ").replace("_", " ").toLowerCase()}`,
      detail: e.detail ?? undefined,
    });
  feed.sort((a, b) => b.at.localeCompare(a.at));
  const activity = feed.slice(0, 20);

  return NextResponse.json({
    date: iso(today)!.slice(0, 10),
    kpis: {
      studentsPresent: { present, marked, pct: marked ? Math.round((present / marked) * 100) : null, enrolment },
      teachersOnPost: { onPost, late: staffRows.filter((r) => r.status === "LATE").length, total: staffTotal, byBiometric: clockedByBiometric },
      feesToday: { cents: feesCents, count: paymentsToday.length },
      devices: { online: devicesOnline, total: devicesTotal },
      buses: { trips: busTrips, riders: busRiders },
      library: { out: libraryOut, overdue: libraryOverdue },
      visitors: { onSite: visitorsOnSite },
      pendingLeaves,
    },
    alerts,
    activity,
  });
}

export const GET = tenantRoute(GET_impl);
