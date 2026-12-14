import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { opsAuth } from "@/lib/ops-auth";
import { audit, auditSnapshot } from "@/lib/audit";
import { graduateStudent, recountRoll, GRAD_CERT_TYPE, CONTACT_STATUSES } from "@/lib/alumni";
import { isExitGrade } from "@/lib/grade-ladder";

/* ── Graduation & Alumni (wave 92 — the old-students register, reborn) ──
 * GET  — alumni register + graduation-desk data (exit-grade finalists)
 * POST — graduate | update | revert
 * Legacy parity: the CI3 "old students" table listed graduates with year
 * batch + contact + profile/marksheet/SMS actions; here the register keeps
 * the graduation snapshot immutable and lets engagement data (destination
 * SHS, alumni phone, association membership) evolve for decades after.  */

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

  const url = new URL(req.url);
  const q = optStr(url.searchParams.get("q"))?.toLowerCase() ?? null;
  const year = parseInt(url.searchParams.get("year") ?? "", 10) || null;
  const contactStatus = optStr(url.searchParams.get("contactStatus"));
  const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "300", 10) || 300, 1000);
  const thisYear = new Date().getUTCFullYear();

  const [rows, school, byYear, contactGroups, exitClassrooms, members] = await Promise.all([
    db.alumniRecord.findMany({
      where: {
        schoolId,
        ...(year ? { graduationYear: year } : {}),
        ...(contactStatus && CONTACT_STATUSES.includes(contactStatus as any) ? { contactStatus } : {}),
      },
      include: { student: { select: { nyansapoIndex: true, firstName: true, lastName: true, otherNames: true, gender: true, photoSeed: true, guardianName: true, guardianPhone: true, guardianEmail: true, photoUrl: true } } },
      orderBy: [{ graduationYear: "desc" }, { exitDate: "desc" }],
      take: limit,
    }),
    db.school.findUnique({
      where: { id: schoolId },
      select: { name: true, code: true, motto: true, region: true, district: true, town: true, logoColor: true, establishedYear: true, phone: true },
    }),
    db.alumniRecord.groupBy({ by: ["graduationYear"], where: { schoolId }, _count: { _all: true }, orderBy: { graduationYear: "desc" } }),
    db.alumniRecord.groupBy({ by: ["contactStatus"], where: { schoolId }, _count: { _all: true } }),
    db.classroom.findMany({
      where: { schoolId },
      select: { id: true, name: true, gradeLevel: true },
      orderBy: [{ gradeLevel: "asc" }, { name: "asc" }],
    }),
    db.alumniRecord.count({ where: { schoolId, associationMember: true } }),
  ]);

  // graduation-desk roster: every exit-grade class with its final-year roll
  const exits = exitClassrooms.filter((c) => isExitGrade(c.gradeLevel));
  const finalistEnrollments = exits.length
    ? await db.enrollment.findMany({
        where: { schoolId, status: "ACTIVE", classroomId: { in: exits.map((c) => c.id) } },
        include: {
          student: { select: { id: true, nyansapoIndex: true, firstName: true, lastName: true, otherNames: true, gender: true, photoSeed: true, guardianPhone: true, wallet: { select: { prepaidCents: true } } } },
          classroom: { select: { id: true, name: true, gradeLevel: true } },
        },
        orderBy: [{ rollNo: "asc" }],
      })
    : [];

  const filtered = rows.filter((r) => {
    if (!q) return true;
    const hay = `${r.student.lastName} ${r.student.firstName} ${r.student.otherNames ?? ""} ${r.student.nyansapoIndex} ${r.graduationYear} ${r.graduatedFromName} ${r.destinationSchool ?? ""} ${r.certificateSerial ?? ""} ${r.alumniPhone ?? ""}`.toLowerCase();
    return hay.includes(q);
  });

  const alumni = filtered.map((r) => ({
    id: r.id,
    studentId: r.studentId,
    name: fullName(r.student),
    index: r.student.nyansapoIndex,
    gender: r.student.gender,
    photoSeed: r.student.photoSeed,
    photoUrl: r.student.photoUrl,
    graduationYear: r.graduationYear,
    graduatedFromName: r.graduatedFromName,
    graduatedFromGrade: r.graduatedFromGrade,
    exitPathway: r.exitPathway,
    examIndexNo: r.examIndexNo,
    arrearsCents: r.arrearsCents,
    exitDate: isoDay(r.exitDate),
    ceremonyName: r.ceremonyName,
    honors: r.honors,
    certificateSerial: r.certificateSerial,
    destinationSchool: r.destinationSchool,
    destinationNote: r.destinationNote,
    alumniPhone: r.alumniPhone,
    alumniEmail: r.alumniEmail,
    alumniAddress: r.alumniAddress,
    contactStatus: r.contactStatus,
    associationMember: r.associationMember,
    mentorshipOffer: r.mentorshipOffer,
    lastContactAt: isoDay(r.lastContactAt),
    notes: r.notes,
    guardianName: r.student.guardianName,
    guardianPhone: r.student.guardianPhone,
    smsTarget: r.alumniPhone ?? r.student.guardianPhone,
  }));

  const finals = finalistEnrollments.map((e) => ({
    studentId: e.studentId,
    name: fullName(e.student),
    index: e.student.nyansapoIndex,
    gender: e.student.gender,
    photoSeed: e.student.photoSeed,
    classroomId: e.classroomId,
    classroomName: e.classroom.name,
    gradeLevel: e.classroom.gradeLevel,
    rollNo: e.rollNo,
    guardianPhone: e.student.guardianPhone,
    walletPrepaidCents: e.student.wallet?.prepaidCents ?? 0,
  }));

  return NextResponse.json({
    school,
    alumni,
    stats: {
      total: rows.length,
      thisYear: byYear.find((y) => y.graduationYear === thisYear)?._count._all ?? 0,
      lostContact: contactGroups.find((g) => g.contactStatus === "LOST_CONTACT")?._count._all ?? 0,
      members,
      byYear: byYear.map((y) => ({ year: y.graduationYear, count: y._count._all })),
    },
    exitClasses: exits.map((c) => ({
      id: c.id,
      name: c.name,
      gradeLevel: c.gradeLevel,
      roll: finals.filter((f) => f.classroomId === c.id).length,
    })),
    finalists: finals,
    contactStatuses: CONTACT_STATUSES,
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

  /* ── graduate: the ceremony button — batch or single ── */
  if (action === "graduate") {
    const studentIds: string[] = Array.isArray(body.studentIds) ? body.studentIds.filter((s: unknown) => typeof s === "string") : [];
    if (!studentIds.length) return bad("studentIds[] required");

    const exitDate = typeof body.exitDate === "string" && /^\d{4}-\d{2}-\d{2}/.test(body.exitDate)
      ? new Date(`${body.exitDate.slice(0, 10)}T00:00:00.000Z`)
      : new Date();
    const graduationYear = parseInt(body.graduationYear ?? "", 10) || exitDate.getUTCFullYear();

    const graduated: { name: string; serial: string | null; year: number }[] = [];
    const failed: { studentId: string; error: string }[] = [];
    let firstSerial: string | null = null;
    let firstYear = graduationYear;

    for (const studentId of studentIds) {
      try {
        const res = await graduateStudent({
          schoolId,
          studentId,
          actorName: actor,
          graduationYear,
          ceremonyName: optStr(body.ceremonyName),
          honors: optStr(body.honors),
          exitDate,
          destinationSchool: optStr(body.destinationSchool),
        });
        graduated.push({ name: res.name, serial: res.certificateSerial, year: res.graduationYear });
        firstSerial ??= res.certificateSerial;
        firstYear = res.graduationYear;
        await audit({
          schoolId,
          actor: auth.user,
          action: "GRADUATE",
          entityType: "ALUMNI",
          entityLabel: `${res.name} · ${res.graduationYear}`,
          summary: `Graduated ${res.name} from the school (year batch ${res.graduationYear})${res.certificateSerial ? ` — certificate ${res.certificateSerial}` : ""}`,
          req,
        });
      } catch (err: any) {
        failed.push({ studentId, error: String(err?.message ?? err) });
      }
    }

    if (graduated.length) await recountRoll(schoolId);
    return NextResponse.json({ ok: graduated.length > 0, graduated, failed, certificateSerial: firstSerial, graduationYear: firstYear });
  }

  /* ── update: the engagement block — phone, destination, association ── */
  if (action === "update") {
    const recordId = optStr(body.id);
    if (!recordId) return bad("id required");
    const record = await db.alumniRecord.findFirst({ where: { id: recordId, schoolId } });
    if (!record) return bad("Alumni record not found", 404);

    const before = auditSnapshot(record as unknown as Record<string, unknown>);
    const data: any = {};
    const strFields = ["destinationSchool", "destinationNote", "alumniPhone", "alumniEmail", "alumniAddress", "mentorshipOffer", "notes", "ceremonyName", "honors", "examIndexNo"];
    for (const f of strFields) if (f in body) data[f] = optStr(body[f]);
    // wave 93 — the exit pathway is correctable: WAEC indices arrive after
    // registration and pathway mistakes must not fossilise on the register.
    // The change rides the audit trail like every other engagement edit.
    if ("exitPathway" in body) {
      const pw = optStr(body.exitPathway);
      if (pw && !["BECE", "WASSCE", "COMPLETION", "OTHER"].includes(pw)) {
        return bad("exitPathway must be one of BECE, WASSCE, COMPLETION, OTHER");
      }
      if (pw) data.exitPathway = pw;
    }
    if ("contactStatus" in body) {
      const cs = optStr(body.contactStatus);
      if (!cs || !CONTACT_STATUSES.includes(cs as any)) return bad(`contactStatus must be one of ${CONTACT_STATUSES.join(", ")}`);
      data.contactStatus = cs;
    }
    if ("associationMember" in body) data.associationMember = !!body.associationMember;
    if ("lastContactAt" in body) {
      const t = optStr(body.lastContactAt);
      data.lastContactAt = t && /^\d{4}-\d{2}-\d{2}/.test(t) ? new Date(`${t.slice(0, 10)}T00:00:00.000Z`) : null;
    }
    const updated = await db.alumniRecord.update({ where: { id: recordId }, data });
    await audit({
      schoolId, actor: auth.user, action: "UPDATE", entityType: "ALUMNI",
      entityId: recordId, entityLabel: `${String(body.name ?? recordId)}`,
      summary: `Updated alumni engagement details`,
      before, after: auditSnapshot(updated as unknown as Record<string, unknown>), req,
    });
    return NextResponse.json({ ok: true, record: { id: updated.id } });
  }

  /* ── revert: undo a mistaken graduation — the register never traps people ── */
  if (action === "revert") {
    const recordId = optStr(body.id);
    if (!recordId) return bad("id required");
    const record = await db.alumniRecord.findFirst({ where: { id: recordId, schoolId } });
    if (!record) return bad("Alumni record not found", 404);

    // put the most recent graduated placement back on the roll
    const en = await db.enrollment.findFirst({
      where: { studentId: record.studentId, schoolId, status: "GRADUATED" },
      orderBy: { exitDate: "desc" },
    });
    if (en) await db.enrollment.update({ where: { id: en.id }, data: { status: "ACTIVE", exitDate: null, exitReason: null } });

    // revoke (not delete) the graduation certificate — serials stay auditable
    if (record.certificateSerial) {
      await db.issuedDocument.updateMany({
        where: { schoolId, studentId: record.studentId, type: GRAD_CERT_TYPE, serialNo: record.certificateSerial, status: "ISSUED" },
        data: { status: "REVOKED", revokedByName: actor, revokedAt: new Date() },
      }).catch(() => {});
    }

    await db.student.update({ where: { id: record.studentId }, data: { status: "ACTIVE" } }).catch(() => {});
    await db.alumniRecord.delete({ where: { id: recordId } });
    const onRoll = await recountRoll(schoolId);

    await audit({
      schoolId, actor: auth.user, action: "REVERT", entityType: "ALUMNI",
      entityId: recordId, entityLabel: `${record.graduatedFromName} · ${record.graduationYear}`,
      summary: `Reverted graduation for a ${record.graduationYear} ${record.graduatedFromName} graduate — learner is back on the roll; certificate ${record.certificateSerial ?? "—"} revoked`,
      before: auditSnapshot(record as unknown as Record<string, unknown>), req,
    });
    return NextResponse.json({ ok: true, onRoll });
  }

  return bad("Unknown action — use graduate, update or revert");
}
export const POST = tenantRoute(POST_impl);
