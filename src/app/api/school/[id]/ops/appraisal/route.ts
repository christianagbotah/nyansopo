import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { opsAuth } from "@/lib/ops-auth";
import { audit } from "@/lib/audit";
import {
  APPRAISAL_CRITERIA, parseScores, scoresComplete, weightedRating, bandFor,
  type ScoreMap,
} from "@/lib/appraisal-core";

/* ── Wave 140 · Staff Performance Appraisals — the head's console API ────
 * The GES appraisal cycle: start a period for the whole staff, watch the
 * self-assessments come in, review with live signals (biometric
 * punctuality/attendance + NTC CPD points computed from the current
 * term), score the seven criteria, band and print for the district file.
 * The staff side (self-assessment, acknowledge) is served here for heads
 * acting on behalf, and through the staff hub portal for the staff
 * member's own record (ownership-checked there). */

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

const str = (v: unknown, max = 4000): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length ? t.slice(0, max) : null;
};

/** Signal window: the current term (GES appraisals follow the term/annual
 *  calendar; the active term bounds the punctuality/CPD evidence window). */
async function termWindow(schoolId: string): Promise<{ start: Date; end: Date }> {
  const term = await db.term.findFirst({
    where: { academicYear: { schoolId }, isCurrent: true },
    orderBy: { sequence: "desc" },
    select: { startsAt: true, endsAt: true },
  });
  const now = new Date();
  if (!term) {
    const start = new Date(now); start.setUTCMonth(start.getUTCMonth() - 4);
    return { start, end: now };
  }
  return { start: term.startsAt, end: term.endsAt < now ? term.endsAt : now };
}

/** Live evidence signals per staff member for the window — the numbers the
 *  head sees while scoring (also snapshotted onto the appraisal at review
 *  time so the printed form keeps the evidence it was judged on). */
async function signalsFor(schoolId: string, staffIds: string[], start: Date, end: Date) {
  const [att, cpd] = await Promise.all([
    db.staffAttendance.findMany({
      where: { schoolId, staffId: { in: staffIds }, date: { gte: start, lte: end } },
      select: { staffId: true, status: true },
    }),
    db.cpdActivity.findMany({
      where: { schoolId, staffId: { in: staffIds }, activityDate: { gte: start, lte: end }, status: "VERIFIED" },
      select: { staffId: true, points: true },
    }),
  ]);

  const byStaff = new Map<string, { present: number; late: number; absent: number; leave: number; cpd: number }>();
  for (const id of staffIds) byStaff.set(id, { present: 0, late: 0, absent: 0, leave: 0, cpd: 0 });
  for (const r of att) {
    const s = byStaff.get(r.staffId); if (!s) continue;
    if (r.status === "PRESENT") s.present++;
    else if (r.status === "LATE") s.late++;
    else if (r.status === "ABSENT") s.absent++;
    else if (r.status === "LEAVE") s.leave++;
  }
  for (const c of cpd) {
    const s = byStaff.get(c.staffId); if (s) s.cpd += c.points ?? 0;
  }

  return new Map([...byStaff].map(([id, s]) => {
    const marked = s.present + s.late + s.absent + s.leave;
    return [id, {
      attendanceRate: marked ? Math.round(((s.present + s.late) / marked) * 100) : null,
      punctualityRate: (s.present + s.late) ? Math.round((s.present / (s.present + s.late)) * 100) : null,
      markedDays: marked,
      cpdPoints: Math.round(s.cpd * 10) / 10,
    } as { attendanceRate: number | null; punctualityRate: number | null; markedDays: number; cpdPoints: number }];
  }));
}

// ── GET /api/school/[id]/ops/appraisal — the console board ──
async function GET_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const auth = await opsAuth(req, schoolId, "GET", { perms: ["appraisal.view"] });
  if (!auth.ok) return auth.res;

  const period = new URL(req.url).searchParams.get("period");
  const [periods, activeStaff] = await Promise.all([
    db.staffAppraisal.groupBy({ by: ["periodLabel"], where: { schoolId }, _count: { _all: true }, orderBy: { periodLabel: "desc" } }),
    db.staff.findMany({ where: { schoolId, active: true }, select: { id: true, fullName: true, role: true, category: true, department: true, position: true, subjects: true, staffCode: true }, orderBy: [{ category: "asc" }, { fullName: "asc" }] }),
  ]);
  if (!periods.length) {
    return NextResponse.json({ periods: [], current: null, rows: [] });
  }

  const current = period && periods.some((p) => p.periodLabel === period) ? period : periods[0].periodLabel;
  const window = await termWindow(schoolId);
  const [signals, appraisals] = await Promise.all([
    signalsFor(schoolId, activeStaff.map((s) => s.id), window.start, window.end),
    db.staffAppraisal.findMany({ where: { schoolId, periodLabel: current } }),
  ]);
  const byStaff = new Map(appraisals.map((a) => [a.staffId, a]));

  return NextResponse.json({
    periods: periods.map((p) => ({ label: p.periodLabel, count: p._count._all })),
    current,
    window: { start: window.start.toISOString(), end: window.end.toISOString() },
    rows: activeStaff.map((s) => {
      const a = byStaff.get(s.id);
      return {
        staff: s,
        appraisal: a ? {
          id: a.id, status: a.status, periodLabel: a.periodLabel,
          selfScores: parseScores(a.selfScores), selfAchievements: a.selfAchievements,
          selfChallenges: a.selfChallenges, selfGoals: a.selfGoals,
          headScores: parseScores(a.headScores), headComment: a.headComment,
          rating: a.rating, band: a.band,
          attendanceRate: a.attendanceRate, punctualityRate: a.punctualityRate, cpdPoints: a.cpdPoints,
          reviewedByName: a.reviewedByName,
          submittedAt: a.submittedAt?.toISOString() ?? null, reviewedAt: a.reviewedAt?.toISOString() ?? null,
          acknowledgedAt: a.acknowledgedAt?.toISOString() ?? null,
        } : null,
        signals: signals.get(s.id) ?? null,
      };
    }),
  });
}

/** Validate an incoming scores object → ScoreMap | null. */
function readScores(v: unknown): ScoreMap | null {
  if (typeof v !== "object" || v == null) return null;
  const out: ScoreMap = {};
  for (const c of APPRAISAL_CRITERIA) {
    const n = Number((v as Record<string, unknown>)[c.key]);
    if (!Number.isFinite(n) || n < 1 || n > 5) continue; // missing/invalid keys stay unscored
    out[c.key] = Math.round(n);
  }
  return out;
}

// ── POST /api/school/[id]/ops/appraisal — lifecycle actions ──
async function POST_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const auth = await opsAuth(req, schoolId, "POST", { perms: ["appraisal.view"] });
  if (!auth.ok) return auth.res;
  const needManage = () => {
    const perms = auth.user?.permissions ?? [];
    return perms.includes("appraisal.manage") || auth.user?.role === "SUPER_ADMIN";
  };
  const actor = { id: auth.user!.id, fullName: auth.user!.fullName ?? "Head of school", role: auth.user!.role };
  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? "");

  const getOne = async (id: string) => {
    const a = await db.staffAppraisal.findUnique({ where: { id }, include: { staff: { select: { fullName: true } } } });
    if (!a || a.schoolId !== schoolId) return null;
    return a;
  };

  try {
    switch (action) {
      /* start a cycle — bulk DRAFT for every active staff member (idempotent) */
      case "startCycle": {
        if (!needManage()) return bad("appraisal.manage required", 403);
        const label = str(body.periodLabel, 80);
        if (!label) return bad("Period label is required (e.g. \"2026/27 — Annual\")");
        const staff = await db.staff.findMany({ where: { schoolId, active: true }, select: { id: true } });
        const existing = await db.staffAppraisal.findMany({ where: { schoolId, periodLabel: label }, select: { staffId: true } });
        const have = new Set(existing.map((e) => e.staffId));
        const toCreate = staff.filter((s) => !have.has(s.id));
        if (toCreate.length) {
          await db.staffAppraisal.createMany({ data: toCreate.map((s) => ({ schoolId, staffId: s.id, periodLabel: label })) });
        }
        await audit({ schoolId, actor, action: "CREATE", entityType: "StaffAppraisal", entityLabel: label, summary: `Appraisal cycle "${label}" started — ${toCreate.length} new record(s), ${have.size} already on file` });
        return NextResponse.json({ ok: true, created: toCreate.length, existing: have.size, total: staff.length });
      }

      /* self-assessment — the head may record it on behalf of the staff member
         (the common paper-form practice); the staff member's own portal path
         is ownership-checked in the portal route) */
      case "saveSelf": {
        if (!needManage()) return bad("appraisal.manage required", 403);
        const a = await getOne(String(body.id ?? ""));
        if (!a) return bad("Appraisal record not found", 404);
        if (a.status === "REVIEWED" || a.status === "ACKNOWLEDGED") return bad("This appraisal is already reviewed — reopen it first");
        const scores = readScores(body.selfScores);
        if (scores == null) return bad("Scores are required");
        await db.staffAppraisal.update({
          where: { id: a.id },
          data: {
            selfScores: JSON.stringify(scores),
            selfAchievements: str(body.selfAchievements, 3000),
            selfChallenges: str(body.selfChallenges, 3000),
            selfGoals: str(body.selfGoals, 3000),
          },
        });
        await audit({ schoolId, actor, action: "UPDATE", entityType: "StaffAppraisal", entityId: a.id, entityLabel: `${a.staff.fullName} — ${a.periodLabel}`, summary: `Self-assessment recorded for ${a.staff.fullName}` });
        return NextResponse.json({ ok: true });
      }

      case "submitSelf": {
        if (!needManage()) return bad("appraisal.manage required", 403);
        const a = await getOne(String(body.id ?? ""));
        if (!a) return bad("Appraisal record not found", 404);
        if (a.status !== "DRAFT") return bad("Only a pending self-assessment can be submitted");
        const scores = parseScores(a.selfScores);
        if (!scoresComplete(scores)) return bad("All seven criteria must be scored before submitting");
        await db.staffAppraisal.update({ where: { id: a.id }, data: { status: "SUBMITTED", submittedAt: new Date() } });
        await audit({ schoolId, actor, action: "APPROVE", entityType: "StaffAppraisal", entityId: a.id, entityLabel: `${a.staff.fullName} — ${a.periodLabel}`, summary: `Self-assessment submitted for ${a.staff.fullName}` });
        return NextResponse.json({ ok: true });
      }

      /* the head's review — scores, weights, band + evidence snapshot */
      case "saveReview": {
        if (!needManage()) return bad("appraisal.manage required", 403);
        const a = await getOne(String(body.id ?? ""));
        if (!a) return bad("Appraisal record not found", 404);
        const headScores = readScores(body.headScores);
        if (!headScores || !scoresComplete(headScores)) return bad("Score all seven criteria before completing the review");
        const rating = weightedRating(headScores);
        const band = bandFor(rating);
        // snapshot the evidence this judgement was made on
        const window = await termWindow(schoolId);
        const signals = (await signalsFor(schoolId, [a.staffId], window.start, window.end)).get(a.staffId);
        await db.staffAppraisal.update({
          where: { id: a.id },
          data: {
            headScores: JSON.stringify(headScores),
            headComment: str(body.headComment, 3000),
            rating, band,
            attendanceRate: signals?.attendanceRate ?? null,
            punctualityRate: signals?.punctualityRate ?? null,
            cpdPoints: signals?.cpdPoints ?? null,
            reviewedByName: actor.fullName,
            status: "REVIEWED", reviewedAt: new Date(),
          },
        });
        await audit({ schoolId, actor, action: "APPROVE", entityType: "StaffAppraisal", entityId: a.id, entityLabel: `${a.staff.fullName} — ${a.periodLabel}`, summary: `Review completed for ${a.staff.fullName} — ${band} (${rating?.toFixed(2)})` });
        return NextResponse.json({ ok: true, rating, band });
      }

      /* staff sign-off (or the head records the staff's acknowledgement) */
      case "acknowledge": {
        if (!needManage()) return bad("appraisal.manage required", 403);
        const a = await getOne(String(body.id ?? ""));
        if (!a) return bad("Appraisal record not found", 404);
        if (a.status !== "REVIEWED") return bad("Only a reviewed appraisal can be acknowledged");
        await db.staffAppraisal.update({ where: { id: a.id }, data: { status: "ACKNOWLEDGED", acknowledgedAt: new Date() } });
        await audit({ schoolId, actor, action: "ISSUE", entityType: "StaffAppraisal", entityId: a.id, entityLabel: `${a.staff.fullName} — ${a.periodLabel}`, summary: `Appraisal acknowledged for ${a.staff.fullName}` });
        return NextResponse.json({ ok: true });
      }

      case "reopen": {
        if (!needManage()) return bad("appraisal.manage required", 403);
        const a = await getOne(String(body.id ?? ""));
        if (!a) return bad("Appraisal record not found", 404);
        if (a.status !== "REVIEWED" && a.status !== "ACKNOWLEDGED") return bad("Only a reviewed/acknowledged appraisal can be reopened");
        await db.staffAppraisal.update({ where: { id: a.id }, data: { status: "SUBMITTED", rating: null, band: null, acknowledgedAt: null } });
        await audit({ schoolId, actor, action: "REVERT", entityType: "StaffAppraisal", entityId: a.id, entityLabel: `${a.staff.fullName} — ${a.periodLabel}`, summary: `Appraisal reopened for ${a.staff.fullName}` });
        return NextResponse.json({ ok: true });
      }

      case "delete": {
        if (!needManage()) return bad("appraisal.manage required", 403);
        const a = await getOne(String(body.id ?? ""));
        if (!a) return bad("Appraisal record not found", 404);
        await db.staffAppraisal.delete({ where: { id: a.id } });
        await audit({ schoolId, actor, action: "DELETE", entityType: "StaffAppraisal", entityId: a.id, entityLabel: `${a.staff.fullName} — ${a.periodLabel}`, summary: `Appraisal record deleted for ${a.staff.fullName}` });
        return NextResponse.json({ ok: true });
      }

      default:
        return bad("Unknown action");
    }
  } catch (e) {
    console.error("appraisal POST", e);
    return bad("Action failed", 500);
  }
}

export const GET = tenantRoute(GET_impl);
export const POST = tenantRoute(POST_impl);
