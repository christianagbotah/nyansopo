import { tenantRoute } from "@/lib/tenant-route";
// ─────────────────────────────────────────────────────────────
// EARLY-WARNING RADAR (wave 83) — the school's at-risk learners,
// live. GET runs the deterministic multi-signal engine (fee arrears +
// attendance + active flags + academics + discipline + term-over-term
// grade trend) over every ACTIVE learner of the current term and
// persists the scores, so Student ▸ detail and the AI insights read the
// same truth. POST actions add the AI layer on top of the verified
// numbers: a cohort reading ("narrate") and a guardian SMS draft
// ("draft-sms") — both grounded, both with deterministic fallbacks.
// ─────────────────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { opsAuth } from "@/lib/ops-auth";
import { computeRiskScore, type RiskFactors } from "@/lib/risk";
import { fmtCedi } from "@/lib/format";
import { rateLimit } from "@/lib/rate-limit";

const ATTENDED = new Set(["PRESENT", "LATE"]);
const EXCUSED = new Set(["SICK", "EXCUSED"]);

export type RadarLearner = {
  studentId: string;
  name: string;
  classroom: string;
  gender: string;
  score: number;
  level: "LOW" | "MODERATE" | "HIGH" | "CRITICAL";
  dominant: string; // ARREARS | ATTENDANCE | GRADES | TREND | CONDUCT | FLAGS | GENERAL
  attendanceRate: number | null; // 0..100
  arrearsCents: number;
  arrearsRatio: number;
  billedCents: number;
  daysOverdue: number | null;
  activeFlags: number;
  academicAvg: number | null;
  gradeDrop: number | null;
  disciplineIncidents: number;
  recommendation: string;
  guardianName: string | null;
  guardianPhone: string | null;
};

export type RadarData = {
  term: { id: string; name: string } | null;
  schoolName: string;
  scanned: number;
  computedAt: string;
  summary: { CRITICAL: number; HIGH: number; MODERATE: number; LOW: number };
  learners: RadarLearner[];
};

/** A student's dominant risk driver, for the signal chips & AI grounding. */
function dominantOf(l: RadarLearner): string {
  const candidates: { key: string; weight: number }[] = [
    { key: "ARREARS", weight: l.arrearsRatio * 55 },
    { key: "ATTENDANCE", weight: l.attendanceRate !== null ? (1 - l.attendanceRate / 100) * 120 : 0 },
    { key: "FLAGS", weight: Math.min(12, l.activeFlags * 8) },
    { key: "GRADES", weight: l.academicAvg !== null ? Math.min(8, Math.max(0, (60 - l.academicAvg) / 8)) : 0 },
    { key: "TREND", weight: Math.min(7, Math.max(0, l.gradeDrop ?? 0) / 3) },
    { key: "CONDUCT", weight: Math.min(8, l.disciplineIncidents * 4) },
  ];
  candidates.sort((a, b) => b.weight - a.weight);
  return candidates[0].weight >= 5 ? candidates[0].key : "GENERAL";
}

async function buildRadar(schoolId: string): Promise<RadarData> {
  const [school, term] = await Promise.all([
    db.school.findUnique({ where: { id: schoolId }, select: { name: true } }),
    db.term.findFirst({ where: { isCurrent: true, academicYear: { schoolId } } }),
  ]);

  const enrollments = await db.enrollment.findMany({
    where: { schoolId, status: "ACTIVE" },
    include: {
      student: { select: { id: true, firstName: true, lastName: true, gender: true, guardianName: true, guardianPhone: true } },
      classroom: { select: { name: true } },
    },
  });
  const students = enrollments.map((e) => ({ ...e.student, classroom: e.classroom.name }));

  // attendance for the term (excused/sick days don't penalise the rate)
  const attRate = new Map<string, { attended: number; counted: number }>();
  if (term) {
    const sessions = await db.attendanceSession.findMany({
      where: { schoolId, termId: term.id },
      select: { records: { select: { studentId: true, status: true } } },
    });
    for (const s of sessions) {
      for (const r of s.records) {
        if (EXCUSED.has(r.status)) continue;
        const a = attRate.get(r.studentId) ?? { attended: 0, counted: 0 };
        a.counted++;
        if (ATTENDED.has(r.status)) a.attended++;
        attRate.set(r.studentId, a);
      }
    }
  }

  // fee arrears this term (written-off invoices don't count)
  const invAgg = new Map<string, { billed: number; outstanding: number; overdueDays: number }>();
  if (term) {
    const invoices = await db.invoice.findMany({
      where: { schoolId, termId: term.id, status: { not: "WRITTEN_OFF" } },
      select: { studentId: true, totalCents: true, discountCents: true, paidCents: true, status: true, dueDate: true },
    });
    const now = Date.now();
    for (const inv of invoices) {
      const a = invAgg.get(inv.studentId) ?? { billed: 0, outstanding: 0, overdueDays: 0 };
      a.billed += inv.totalCents - inv.discountCents;
      a.outstanding += Math.max(0, inv.totalCents - inv.discountCents - inv.paidCents);
      if (inv.status === "OVERDUE" && inv.dueDate) a.overdueDays = Math.max(a.overdueDays, Math.floor((now - inv.dueDate.getTime()) / 86400000));
      invAgg.set(inv.studentId, a);
    }
  }

  // active flags, discipline incidents (30d), academic averages now & prior term
  const [flags, incidents, avgNow, prevTerm] = await Promise.all([
    db.studentFlag.groupBy({ by: ["studentId"], where: { schoolId, status: { in: ["ACTIVE", "CONTESTED"] } }, _count: { _all: true } }),
    db.disciplineCase.groupBy({ by: ["studentId"], where: { schoolId, kind: "INCIDENT", date: { gte: new Date(Date.now() - 30 * 86400000) } }, _count: { _all: true } }),
    term ? db.termResult.groupBy({ by: ["studentId"], where: { schoolId, termId: term.id }, _avg: { total: true } }) : Promise.resolve([] as { studentId: string; _avg: { total: number | null } }[]),
    term
      ? db.term.findMany({ where: { academicYearId: term.academicYearId, sequence: { lt: term.sequence } }, orderBy: { sequence: "desc" }, take: 1 })
      : Promise.resolve([] as { id: string }[]),
  ]);
  const flagCount = new Map(flags.map((f) => [f.studentId, f._count._all]));
  const incidentCount = new Map(incidents.map((i) => [i.studentId, i._count._all]));
  const avgNowMap = new Map(avgNow.map((a) => [a.studentId, a._avg.total]).filter(([, v]) => v != null) as [string, number][]);
  const avgPrev = prevTerm[0]
    ? new Map(
        (await db.termResult.groupBy({ by: ["studentId"], where: { schoolId, termId: prevTerm[0].id }, _avg: { total: true } }))
          .map((a) => [a.studentId, a._avg.total]).filter(([, v]) => v != null) as [string, number][],
      )
    : new Map<string, number>();

  const learners: RadarLearner[] = [];
  const summary = { CRITICAL: 0, HIGH: 0, MODERATE: 0, LOW: 0 };
  const rows: { studentId: string; schoolId: string; termId: string; score: number; level: string; factorsJson: string }[] = [];

  for (const st of students) {
    const att = attRate.get(st.id);
    const attendanceRate = att && att.counted > 0 ? (att.attended / att.counted) * 100 : null;
    const inv = invAgg.get(st.id) ?? { billed: 0, outstanding: 0, overdueDays: 0 };
    const arrearsRatio = inv.billed > 0 ? inv.outstanding / inv.billed : 0;
    const academicAvg = avgNowMap.get(st.id) ?? null;
    const prior = avgPrev.get(st.id);
    const gradeDrop = academicAvg !== null && prior !== undefined ? Math.max(0, prior - academicAvg) : null;
    const factors: RiskFactors = {
      arrearsRatio,
      attendanceRate: attendanceRate === null ? 1 : attendanceRate / 100,
      activeFlags: flagCount.get(st.id) ?? 0,
      academicAvg: academicAvg ?? undefined,
      priorTransfers: 0,
      disciplineIncidents: incidentCount.get(st.id) ?? 0,
      gradeDrop: gradeDrop ?? undefined,
    };
    const { score, level, recommendation } = computeRiskScore(factors);
    summary[level]++;
    const learner: RadarLearner = {
      studentId: st.id,
      name: `${st.firstName} ${st.lastName}`.trim(),
      classroom: st.classroom,
      gender: st.gender || "—",
      score, level,
      dominant: "GENERAL",
      attendanceRate: attendanceRate === null ? null : Math.round(attendanceRate),
      arrearsCents: inv.outstanding,
      arrearsRatio: Math.round(arrearsRatio * 100) / 100,
      billedCents: inv.billed,
      daysOverdue: inv.overdueDays || null,
      activeFlags: factors.activeFlags,
      academicAvg: academicAvg === null ? null : Math.round(academicAvg * 10) / 10,
      gradeDrop: gradeDrop === null ? null : Math.round(gradeDrop * 10) / 10,
      disciplineIncidents: factors.disciplineIncidents ?? 0,
      recommendation,
      guardianName: st.guardianName || null,
      guardianPhone: st.guardianPhone || null,
    };
    learner.dominant = dominantOf(learner);
    if (level !== "LOW") learners.push(learner);
    rows.push({ studentId: st.id, schoolId, termId: term?.id ?? "", score, level, factorsJson: JSON.stringify({ ...factors, attendanceRate: learner.attendanceRate, arrearsCents: inv.outstanding, dominant: learner.dominant }) });
  }

  learners.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  // persist (MODERATE+ only — the Students API & AI insights read these rows)
  if (term) {
    await db.riskScore.deleteMany({ where: { schoolId, termId: term.id } });
    const hot = rows.filter((r) => r.score >= 25);
    if (hot.length) await db.riskScore.createMany({ data: hot });
  }

  return {
    term: term ? { id: term.id, name: term.name } : null,
    schoolName: school?.name ?? "School",
    scanned: students.length,
    computedAt: new Date().toISOString(),
    summary,
    learners,
  };
}

function parseJsonLoose(text: string): any {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = (fenced ? fenced[1] : text).trim();
  const starts = ["{", "["].map((c) => { const i = raw.indexOf(c); return i === -1 ? Infinity : i; });
  const start = Math.min(...starts);
  if (start !== Infinity) {
    try { return JSON.parse(raw.slice(start)); } catch {}
  }
  try { return JSON.parse(raw); } catch { return null; }
}

async function zai() {
  const { default: ZAI } = await import("z-ai-web-dev-sdk");
  return ZAI.create();
}

async function GET_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await opsAuth(req, id, "GET", { perms: ["ai.use"] });
  if (!auth.ok) return auth.res;
  try {
    const data = await buildRadar(id);
    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: `Radar failed: ${e?.message ?? "unknown"}` }, { status: 500 });
  }
}
export const GET = tenantRoute(GET_impl);

async function POST_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await opsAuth(req, id, "POST", { perms: ["ai.use"] });
  if (!auth.ok) return auth.res;
  const rl = rateLimit(`radar:${auth.user.id}`, 15, 60_000);
  if (!rl.ok) return NextResponse.json({ error: "Too many AI requests — try again shortly." }, { status: 429, headers: { "Retry-After": String(rl.retryAfterS) } });

  const body = await req.json().catch(() => ({}));
  try {
    if (body?.action === "draft-sms") return await draftSms(id, String(body.studentId ?? ""));
    return await narrate(id);
  } catch (e: any) {
    return NextResponse.json({ error: `AI service error: ${e?.message ?? "unknown"}` }, { status: 500 });
  }
}
export const POST = tenantRoute(POST_impl);

/** Cohort reading: patterns across the flagged learners + one concrete next
 *  action per learner. Grounded strictly in the engine's verified numbers. */
async function narrate(schoolId: string) {
  const data = await buildRadar(schoolId);
  const top = data.learners.slice(0, 12);
  const payload = {
    school: data.schoolName,
    term: data.term?.name ?? "current term",
    scanned: data.scanned,
    bands: data.summary,
    learners: top.map((l) => ({
      key: l.studentId,
      name: l.name, class: l.classroom, score: l.score, level: l.level,
      attendance: l.attendanceRate === null ? "no register yet" : `${l.attendanceRate}%`,
      arrears: l.arrearsCents > 0 ? `GHS ${(l.arrearsCents / 100).toFixed(2)} outstanding` : "fees clear",
      overdueDays: l.daysOverdue,
      termAverage: l.academicAvg === null ? "no results yet" : `${l.academicAvg}%`,
      dropVsLastTerm: l.gradeDrop,
      incidents30d: l.disciplineIncidents,
      activeFlags: l.activeFlags,
      suggested: l.recommendation,
    })),
  };
  const fallbackNarrative = (() => {
    const c = data.summary;
    const drivers = ["ARREARS", "ATTENDANCE", "GRADES", "TREND", "CONDUCT", "FLAGS"].map((k) => ({ k, n: top.filter((l) => l.dominant === k).length })).filter((d) => d.n > 0).sort((a, b) => b.n - a.n);
    const lead = drivers[0];
    return `The radar flags ${c.CRITICAL + c.HIGH + c.MODERATE} of ${data.scanned} learners for follow-up this ${data.term?.name ?? "term"} (${c.CRITICAL} critical, ${c.HIGH} high, ${c.MODERATE} on watch).` + (lead ? ` The dominant driver is ${lead.k.toLowerCase()} — ${lead.n} of the top cases.` : "") + ` Start with the top of the list; the suggested first action sits beside each learner.`;
  })();

  try {
    const client = await zai();
    const completion = await client.chat.completions.create({
      messages: [
        { role: "system", content: `You are the Nyansapo Early-Warning analyst for a Ghanaian basic school (GES context, currency GHS). You are given VERIFIED, engine-computed signals for flagged learners. Reply with STRICT JSON only — no prose outside JSON: {"narrative": "<=90 words, patterns across the cohort, name at most 2 learners, actionable, warm professional tone", "actions": [{"key": "<learner key>", "action": "<=25 words, one concrete next step for the head teacher"}]} covering every learner in the input. Never invent numbers; you may only restate or compare the given ones.` },
        { role: "user", content: JSON.stringify(payload) },
      ],
      thinking: { type: "disabled" },
    });
    const parsed = parseJsonLoose(completion.choices[0]?.message?.content ?? "");
    const actions = Array.isArray(parsed?.actions) ? parsed.actions.filter((a: any) => a?.key && a?.action) : [];
    return NextResponse.json({
      narrative: typeof parsed?.narrative === "string" && parsed.narrative.trim() ? parsed.narrative.trim() : fallbackNarrative,
      actions: Object.fromEntries(actions.map((a: any) => [String(a.key), String(a.action)])),
      narrativeSource: parsed?.narrative ? "ai" : "engine",
      term: data.term, scanned: data.scanned, summary: data.summary, learners: data.learners,
    });
  } catch {
    // graceful degradation — the verified numbers still carry the screen
    return NextResponse.json({
      narrative: fallbackNarrative,
      actions: {},
      narrativeSource: "engine",
      term: data.term, scanned: data.scanned, summary: data.summary, learners: data.learners,
    });
  }
}

/** Guardian SMS draft for one flagged learner (grounded in their own signals). */
async function draftSms(schoolId: string, studentId: string) {
  if (!studentId) return NextResponse.json({ error: "studentId required" }, { status: 400 });
  const [student, score] = await Promise.all([
    db.student.findUnique({
      where: { id: studentId },
      select: { firstName: true, lastName: true, guardianName: true, guardianPhone: true, enrollments: { where: { schoolId, status: "ACTIVE" }, select: { classroom: { select: { name: true } } }, take: 1 } },
    }),
    db.riskScore.findFirst({ where: { studentId, schoolId }, orderBy: { computedAt: "desc" } }),
  ]);
  if (!student) return NextResponse.json({ error: "Learner not found" }, { status: 404 });
  if (!score) return NextResponse.json({ error: "No radar entry for this learner — open the radar first." }, { status: 404 });

  const school = await db.school.findUnique({ where: { id: schoolId }, select: { name: true } });
  const f = JSON.parse(score.factorsJson || "{}");
  const facts: string[] = [];
  if (typeof f.arrearsCents === "number" && f.arrearsCents > 0) facts.push(`outstanding fees of ${fmtCedi(f.arrearsCents)}`);
  if (typeof f.attendanceRate === "number" && f.attendanceRate < 90) facts.push(`attendance at ${f.attendanceRate}%`);
  if (typeof f.academicAvg === "number" && f.academicAvg < 60) facts.push(`term average of ${f.academicAvg}%`);
  if ((f.disciplineIncidents ?? 0) >= 2) facts.push("recent conduct concerns");

  const fallback = `Dear ${student.guardianName || "Parent"}, please visit the school or call the head's office this week regarding ${student.firstName}${facts.length ? ` (${facts.join(", ")})` : ""}. We want to support ${student.firstName} together. — ${school?.name ?? "The School"} Head`;

  try {
    const client = await zai();
    const completion = await client.chat.completions.create({
      messages: [
        { role: "system", content: `You draft SMS messages for Ghanaian basic-school heads to parents/guardians. Respectful, warm, plain English, no slang, no fabricated facts. STRICT limit: 320 characters or fewer. Sign off exactly as "— ${school?.name ?? "The School"} Head". Return only the SMS text, nothing else. Only reference the facts provided.` },
        { role: "user", content: `Guardian: ${student.guardianName || "Parent"}. Learner: ${student.firstName} ${student.lastName} (${student.enrollments[0]?.classroom.name ?? "school"}). Verified radar facts: ${facts.length ? facts.join("; ") : "early-warning watch"}. Engine recommendation: ${score.recommendation}. Draft the invitation-to-discuss SMS.` },
      ],
      thinking: { type: "disabled" },
    });
    let msg = (completion.choices[0]?.message?.content ?? "").trim();
    if (!msg) msg = fallback;
    if (msg.length > 340) msg = fallback;
    return NextResponse.json({ message: msg, guardianPhone: student.guardianPhone, source: "ai" });
  } catch {
    return NextResponse.json({ message: fallback, guardianPhone: student.guardianPhone, source: "engine" });
  }
}
