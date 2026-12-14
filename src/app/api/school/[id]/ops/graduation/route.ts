import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { opsAuth } from "@/lib/ops-auth";
import { audit, auditSnapshot } from "@/lib/audit";
import { graduateStudent, recountRoll } from "@/lib/alumni";
import {
  MILESTONE_STAGES, EXIT_PATHWAYS, PATHWAY_META, STAGE_CERT_TYPE,
  isMilestoneStage, milestoneInfo, schoolLadderTops, suggestPathway,
  recordStageCompletion, updateStageCompletion, revertStageCompletion,
  graduationClearance, type ExitPathway,
} from "@/lib/graduation";
import { nextGradeLevel } from "@/lib/grade-ladder";

/* ── The Graduation Center (wave 93) — TWO DOORS, clearly drawn ──
 *
 * GET  (perm alumni.view)   the whole center: stage-ceremony track (Door 1 —
 *                           milestone classes, who has recorded completions)
 *                           and the terminal track (Door 2 — the school's
 *                           ladder-top finalists with fee clearance).
 * POST (perm alumni.manage) recordStage | updateStage | revertStage (Door 1)
 *                           graduateTerminal (Door 2 — BECE/WASSCE exits with
 *                           the clearance guard).
 *
 * The distinction the center enforces:
 *   Door 1 learners STAY ENROLLED — ceremony record + optional KGC stage
 *   certificate, promotion continues afterwards.
 *   Door 2 learners LEAVE — exit stamp, GRD certificate, alumni register
 *   row with the exit pathway (BECE | WASSCE | COMPLETION | OTHER).
 */

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
const optStr = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length ? t : null;
};
const fullName = (s: { firstName: string; lastName: string; otherNames: string | null }) =>
  [s.lastName, s.firstName, s.otherNames].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
const isoDay = (d: Date | string | null | undefined): string | null => {
  if (!d) return null;
  const date = d instanceof Date ? d : new Date(d);
  return isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
};

async function GET_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const auth = await opsAuth(req, schoolId, "GET", { perms: ["alumni.view"] });
  if (!auth.ok) return auth.res;

  const [classrooms, academicYear, alumniTotal, alumniThisYear, school] = await Promise.all([
    db.classroom.findMany({
      where: { schoolId },
      select: { id: true, name: true, gradeLevel: true },
      orderBy: [{ gradeLevel: "asc" }, { name: "asc" }],
    }),
    db.academicYear.findFirst({ where: { schoolId, isCurrent: true }, select: { id: true, name: true } }),
    db.alumniRecord.count({ where: { schoolId } }),
    db.alumniRecord.count({ where: { schoolId, graduationYear: new Date().getUTCFullYear() } }),
    db.school.findUnique({
      where: { id: schoolId },
      select: { name: true, code: true, motto: true, region: true, district: true, town: true, logoColor: true, establishedYear: true, phone: true },
    }),
  ]);

  const gradeLevels = classrooms.map((c) => c.gradeLevel);
  const tops = new Set(schoolLadderTops(gradeLevels));

  // ── Door 1: milestone classes (KG2, B6, PYP5, MYP5) ──
  const milestoneClasses = classrooms.filter((c) => isMilestoneStage(c.gradeLevel));
  const milestoneIds = milestoneClasses.map((c) => c.id);

  // ── Door 2: the school's own ladder tops ──
  const terminalClasses = classrooms.filter((c) => tops.has(c.gradeLevel.trim().toUpperCase()));

  const [milestoneEnrollments, terminalEnrollments, completions] = await Promise.all([
    milestoneIds.length
      ? db.enrollment.findMany({
          where: { schoolId, status: "ACTIVE", classroomId: { in: milestoneIds } },
          include: {
            student: { select: { id: true, nyansapoIndex: true, firstName: true, lastName: true, otherNames: true, gender: true, photoSeed: true, photoUrl: true } },
            classroom: { select: { id: true, name: true, gradeLevel: true } },
          },
          orderBy: [{ rollNo: "asc" }],
        })
      : [],
    terminalClasses.length
      ? db.enrollment.findMany({
          where: { schoolId, status: "ACTIVE", classroomId: { in: terminalClasses.map((c) => c.id) } },
          include: {
            student: { select: { id: true, nyansapoIndex: true, firstName: true, lastName: true, otherNames: true, gender: true, photoSeed: true, photoUrl: true } },
            classroom: { select: { id: true, name: true, gradeLevel: true } },
          },
          orderBy: [{ rollNo: "asc" }],
        })
      : [],
    db.stageCompletion.findMany({
      where: { schoolId, ...(academicYear ? { academicYearId: academicYear.id } : {}) },
      include: { student: { select: { nyansapoIndex: true, firstName: true, lastName: true, otherNames: true, gender: true, photoSeed: true, photoUrl: true } } },
      orderBy: { ceremonyDate: "desc" },
      take: 400,
    }),
  ]);

  // fee clearance for every finalist (Door 2 professional practice)
  const finalistIds = terminalEnrollments.map((e) => e.studentId);
  const clearance = await graduationClearance(schoolId, finalistIds);

  const stageRoster = milestoneEnrollments.map((e) => {
    const done = completions.find((c) => c.studentId === e.studentId && c.completedFromGrade.toUpperCase() === e.classroom.gradeLevel.trim().toUpperCase());
    return {
      studentId: e.studentId,
      name: fullName(e.student),
      index: e.student.nyansapoIndex,
      gender: e.student.gender,
      photoSeed: e.student.photoSeed,
      photoUrl: e.student.photoUrl,
      classroomId: e.classroomId,
      classroomName: e.classroom.name,
      gradeLevel: e.classroom.gradeLevel,
      rollNo: e.rollNo,
      recorded: !!done,
      record: done
        ? {
            id: done.id, ceremonyName: done.ceremonyName, ceremonyDate: isoDay(done.ceremonyDate),
            honors: done.honors, certificateSerial: done.certificateSerial,
            boundaryLabel: done.boundaryLabel, notes: done.notes,
          }
        : null,
    };
  });

  const finalists = terminalEnrollments.map((e) => {
    const g = e.classroom.gradeLevel.trim().toUpperCase();
    return {
      studentId: e.studentId,
      name: fullName(e.student),
      index: e.student.nyansapoIndex,
      gender: e.student.gender,
      photoSeed: e.student.photoSeed,
      photoUrl: e.student.photoUrl,
      classroomId: e.classroomId,
      classroomName: e.classroom.name,
      gradeLevel: e.classroom.gradeLevel,
      rollNo: e.rollNo,
      outstandingCents: clearance.get(e.studentId) ?? 0,
      isLadderTop: nextGradeLevel(g) === null,
      pathwaySuggestion: suggestPathway(g),
    };
  });

  return NextResponse.json({
    school,
    academicYear: academicYear ? { id: academicYear.id, name: academicYear.name } : null,
    milestones: Object.entries(MILESTONE_STAGES).map(([grade, info]) => ({ gradeLevel: grade, ...info })),
    stage: {
      classes: milestoneClasses.map((c) => {
        const info = milestoneInfo(c.gradeLevel)!;
        return {
          id: c.id, name: c.name, gradeLevel: c.gradeLevel,
          boundary: info.boundary, nextLabel: info.nextLabel, ceremonyHint: info.ceremonyHint,
          nextGrade: nextGradeLevel(c.gradeLevel),
          roll: stageRoster.filter((r) => r.classroomId === c.id).length,
          recorded: stageRoster.filter((r) => r.classroomId === c.id && r.recorded).length,
        };
      }),
      roster: stageRoster,
      completions: completions.map((c) => ({
        id: c.id, studentId: c.studentId, name: fullName(c.student), index: c.student.nyansapoIndex,
        photoSeed: c.student.photoSeed, photoUrl: c.student.photoUrl,
        academicYearName: c.academicYearName, completedFromName: c.completedFromName,
        completedFromGrade: c.completedFromGrade, nextGradeLevel: c.nextGradeLevel,
        boundaryLabel: c.boundaryLabel, ceremonyName: c.ceremonyName,
        ceremonyDate: isoDay(c.ceremonyDate), honors: c.honors,
        certificateSerial: c.certificateSerial, notes: c.notes,
        createdByName: c.createdByName, createdAt: c.createdAt.toISOString(),
      })),
    },
    terminal: {
      classes: terminalClasses.map((c) => {
        const g = c.gradeLevel.trim().toUpperCase();
        return {
          id: c.id, name: c.name, gradeLevel: c.gradeLevel,
          isLadderTop: nextGradeLevel(g) === null,
          pathwaySuggestion: suggestPathway(g),
          roll: finalists.filter((f) => f.classroomId === c.id).length,
          withArrears: finalists.filter((f) => f.classroomId === c.id && f.outstandingCents > 0).length,
        };
      }),
      finalists,
    },
    pathways: EXIT_PATHWAYS.map((p) => ({ value: p, ...PATHWAY_META[p] })),
    stats: {
      alumniTotal,
      alumniThisYear,
      stageThisYear: completions.length,
      stageCertificates: completions.filter((c) => c.certificateSerial).length,
      finalistsCount: finalists.length,
      finalistsWithArrears: finalists.filter((f) => f.outstandingCents > 0).length,
    },
    certificateTypes: { stage: STAGE_CERT_TYPE },
  });
}
export const GET = tenantRoute(GET_impl);

async function POST_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const auth = await opsAuth(req, schoolId, "POST", { perms: ["alumni.manage"] });
  if (!auth.ok) return auth.res;

  const body = await req.json().catch(() => null);
  if (!body) return bad("Invalid JSON body");
  const action = optStr(body.action);
  const actor = auth.user.fullName;

  /* ── Door 1 — recordStage: the ceremony stamp, learner stays enrolled ── */
  if (action === "recordStage") {
    const studentIds: string[] = Array.isArray(body.studentIds) ? body.studentIds.filter((s: unknown) => typeof s === "string") : [];
    if (!studentIds.length) return bad("studentIds[] required");
    const ceremonyDate = typeof body.ceremonyDate === "string" && /^\d{4}-\d{2}-\d{2}/.test(body.ceremonyDate)
      ? new Date(`${body.ceremonyDate.slice(0, 10)}T00:00:00.000Z`)
      : new Date();

    const recorded: { name: string; serial: string | null; boundary: string }[] = [];
    const failed: { studentId: string; error: string }[] = [];

    for (const studentId of studentIds) {
      try {
        const res = await recordStageCompletion({
          schoolId, studentId, actorName: actor,
          ceremonyName: optStr(body.ceremonyName),
          ceremonyDate,
          honors: optStr(body.honors),
          withCertificate: body.withCertificate !== false,
          notes: optStr(body.notes),
        });
        recorded.push({ name: res.name, serial: res.certificateSerial, boundary: res.boundaryLabel });
        await audit({
          schoolId, actor: auth.user, action: "CREATE", entityType: "STAGE_COMPLETION",
          entityLabel: `${res.name} · ${res.boundaryLabel}`,
          summary: `Recorded stage completion for ${res.name} (${res.boundaryLabel})${res.certificateSerial ? ` — certificate ${res.certificateSerial}` : ""}${res.alreadyRecorded ? " — was already on the register" : ""}`,
          req,
        });
      } catch (err: any) {
        failed.push({ studentId, error: String(err?.message ?? err) });
      }
    }
    return NextResponse.json({ ok: recorded.length > 0, recorded, failed });
  }

  /* ── Door 1 — updateStage: enrich ceremony details / mint the KGC later ── */
  if (action === "updateStage") {
    const recordId = optStr(body.id);
    if (!recordId) return bad("id required");
    try {
      await updateStageCompletion({
        schoolId, recordId, actorName: actor,
        ceremonyName: optStr(body.ceremonyName),
        ceremonyDate: typeof body.ceremonyDate === "string" && /^\d{4}-\d{2}-\d{2}/.test(body.ceremonyDate)
          ? new Date(`${body.ceremonyDate.slice(0, 10)}T00:00:00.000Z`) : null,
        honors: optStr(body.honors),
        notes: optStr(body.notes),
        issueCertificate: body.issueCertificate === true,
      });
      await audit({
        schoolId, actor: auth.user, action: "UPDATE", entityType: "STAGE_COMPLETION",
        entityId: recordId, summary: "Updated stage completion ceremony details",
        req,
      });
      return NextResponse.json({ ok: true });
    } catch (err: any) {
      return bad(String(err?.message ?? err));
    }
  }

  /* ── Door 1 — revertStage: undo a mistaken ceremony record ── */
  if (action === "revertStage") {
    const recordId = optStr(body.id);
    if (!recordId) return bad("id required");
    try {
      const record = await db.stageCompletion.findFirst({ where: { id: recordId, schoolId } });
      if (!record) return bad("Stage completion record not found", 404);
      const res = await revertStageCompletion({ schoolId, recordId, actorName: actor });
      await audit({
        schoolId, actor: auth.user, action: "REVERT", entityType: "STAGE_COMPLETION",
        entityId: recordId, entityLabel: res.name,
        summary: `Reverted a stage completion (${record.boundaryLabel}) — certificate ${record.certificateSerial ?? "—"} revoked`,
        before: auditSnapshot(record as unknown as Record<string, unknown>), req,
      });
      return NextResponse.json({ ok: true });
    } catch (err: any) {
      return bad(String(err?.message ?? err));
    }
  }

  /* ── Door 2 — graduateTerminal: BECE/WASSCE/ladder-top exits ── */
  if (action === "graduateTerminal") {
    const studentIds: string[] = Array.isArray(body.studentIds) ? body.studentIds.filter((s: unknown) => typeof s === "string") : [];
    if (!studentIds.length) return bad("studentIds[] required");

    const pathwayRaw = optStr(body.pathway) ?? "COMPLETION";
    if (!EXIT_PATHWAYS.includes(pathwayRaw as ExitPathway)) {
      return bad(`pathway must be one of ${EXIT_PATHWAYS.join(", ")}`);
    }
    const pathway = pathwayRaw as ExitPathway;

    const exitDate = typeof body.exitDate === "string" && /^\d{4}-\d{2}-\d{2}/.test(body.exitDate)
      ? new Date(`${body.exitDate.slice(0, 10)}T00:00:00.000Z`)
      : new Date();
    const graduationYear = parseInt(body.graduationYear ?? "", 10) || exitDate.getUTCFullYear();
    const examIndexNos: Record<string, string> =
      typeof body.examIndexNos === "object" && body.examIndexNos ? body.examIndexNos : {};

    // STRUCTURAL gate first — every picked learner must sit at a terminal
    // grade (the ladder top, or the school's own top). A KG 2 learner in a
    // school that runs Basic 1 belongs to Door 1, whatever their fees say;
    // surfacing the arrears dialog before this guard would send the head
    // down the wrong path.
    const schoolGradeLevels = await db.classroom.findMany({
      where: { schoolId },
      select: { gradeLevel: true },
      distinct: ["gradeLevel"],
    });
    const have = new Set(schoolGradeLevels.map((c) => c.gradeLevel.trim().toUpperCase()));
    const seats = await db.enrollment.findMany({
      where: { schoolId, studentId: { in: studentIds }, status: "ACTIVE" },
      include: { classroom: { select: { name: true, gradeLevel: true } }, student: { select: { firstName: true, lastName: true, otherNames: true } } },
    });
    const notTerminal = seats.filter((e) => {
      const g = e.classroom.gradeLevel.trim().toUpperCase();
      const next = nextGradeLevel(g);
      return next !== null && have.has(next);
    });
    if (notTerminal.length) {
      return bad(
        `${notTerminal.length} of the selected learners still have somewhere to go INSIDE the school: ` +
        notTerminal.map((e) => `${[e.student.lastName, e.student.firstName].filter(Boolean).join(" ")} (${e.classroom.name})`).join(", ") +
        `. Door 2 is only for learners at the ladder top (JHS 3 / B9 after BECE, SHS 3 after WASSCE) or your school's own top grade. Record a stage completion (Door 1) and promote them instead.`,
      );
    }
    const missingSeat = studentIds.filter((id) => !seats.some((e) => e.studentId === id));
    if (missingSeat.length) {
      return bad(`${missingSeat.length} of the selected learners have no active placement — nothing to graduate from`);
    }

    // FINANCIAL gate second — the clearance desk. No surprise graduations
    // over arrears; waiving is a deliberate, audited choice.
    const clearance = await graduationClearance(schoolId, studentIds);
    const debtors = studentIds.filter((id) => (clearance.get(id) ?? 0) > 0);
    if (debtors.length && body.allowArrears !== true) {
      const names = await db.student.findMany({
        where: { id: { in: debtors } },
        select: { id: true, firstName: true, lastName: true, otherNames: true },
      });
      return NextResponse.json(
        {
          error: "CLEARANCE_REQUIRED",
          message: `${debtors.length} of the selected finalists have unsettled fee balances. Confirm "graduate with arrears" to proceed — the balances are stamped on their alumni records for the accounts office.`,
          clearance: names.map((n) => ({
            studentId: n.id,
            name: fullName(n),
            outstandingCents: clearance.get(n.id) ?? 0,
          })),
        },
        { status: 422 },
      );
    }

    const graduated: { name: string; serial: string | null; year: number }[] = [];
    const failed: { studentId: string; error: string }[] = [];

    for (const studentId of studentIds) {
      try {
        const res = await graduateStudent({
          schoolId, studentId, actorName: actor,
          graduationYear,
          ceremonyName: optStr(body.ceremonyName),
          honors: optStr(body.honors),
          exitDate,
          destinationSchool: optStr(body.destinationSchool),
          exitPathway: pathway,
          examIndexNo: examIndexNos[studentId] ?? null,
          arrearsCents: clearance.get(studentId) ?? 0,
        });
        graduated.push({ name: res.name, serial: res.certificateSerial, year: res.graduationYear });
        await audit({
          schoolId, actor: auth.user, action: "GRADUATE", entityType: "ALUMNI",
          entityLabel: `${res.name} · ${res.graduationYear}`,
          summary: `Graduated ${res.name} via ${pathway} (year batch ${res.graduationYear})${res.certificateSerial ? ` — certificate ${res.certificateSerial}` : ""}${(clearance.get(studentId) ?? 0) > 0 ? " — WITH ARREARS (accounts to follow up)" : ""}`,
          req,
        });
      } catch (err: any) {
        failed.push({ studentId, error: String(err?.message ?? err) });
      }
    }

    if (graduated.length) await recountRoll(schoolId);
    return NextResponse.json({ ok: graduated.length > 0, graduated, failed, pathway });
  }

  return bad("Unknown action — use recordStage, updateStage, revertStage or graduateTerminal");
}
export const POST = tenantRoute(POST_impl);
