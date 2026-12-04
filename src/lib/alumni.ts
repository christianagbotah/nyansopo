/* Wave 92 — Graduation & Alumni: the shared ceremony engine.
 *
 * CI3 parity: Admin::graduate_students stamped rows into an `alumni` table
 * (student_id, class_id, year_batch) and muted the enrollment. Nyansapo
 * rebuilds that professionally: one shared helper graduates a learner from
 * ANY door (the graduation desk, the promotion-board rollover, a bulk CSV
 * import later) and always does the same five things in order —
 *
 *   1. flip the active enrollment to GRADUATED (exit date + reason trail)
 *   2. mark the Student TRACKED (off the live roll, still in the registry)
 *   3. issue a serial-numbered GRADUATION_CERT (IssuedDocument, snapshot
 *      particulars — the printed sheet never drifts after rollover)
 *   4. create the AlumniRecord (graduation snapshot + engagement block)
 *   5. recount the school's studentsOnRoll
 *
 * The certificate + alumni row are one transaction-ish unit: if issuing
 * fails the graduation is rolled back so the register never shows a
 * graduate without a certificate serial.
 */

import { db } from "@/lib/db";
import { isExitGrade } from "@/lib/grade-ladder";

export const GRAD_CERT_TYPE = "GRADUATION_CERT";
export const GRAD_CERT_PREFIX = "GRD";

export const CONTACT_STATUSES = ["REACHABLE", "LOST_CONTACT", "DECEASED"] as const;

const fullName = (s: { firstName: string; lastName: string; otherNames: string | null }) =>
  [s.lastName, s.firstName, s.otherNames].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();

/** Next sequential GRD serial for this school + year (GRD-2026-0001). */
export async function nextGradSerial(schoolId: string, year: number): Promise<string> {
  const rows = await db.issuedDocument.findMany({
    where: { schoolId, type: GRAD_CERT_TYPE, serialNo: { startsWith: `${GRAD_CERT_PREFIX}-${year}-` } },
    select: { serialNo: true },
  });
  const max = rows.reduce((m, r) => Math.max(m, parseInt(r.serialNo.split("-").pop() ?? "0", 10) || 0), 0);
  return `${GRAD_CERT_PREFIX}-${year}-${String(max + 1).padStart(4, "0")}`;
}

export type GraduateResult = {
  ok: boolean;
  name: string;
  certificateSerial: string | null;
  graduationYear: number;
  alumniRecordId: string;
  alreadyGraduated?: boolean;
};

/** Graduate ONE learner — see the file header for the five-step contract.
 *  Throws with a readable message when the learner can't be graduated. */
export async function graduateStudent(opts: {
  schoolId: string;
  studentId: string;
  actorName: string;
  graduationYear?: number | null;
  ceremonyName?: string | null;
  honors?: string | null;
  exitDate?: Date | null;
  destinationSchool?: string | null;
}): Promise<GraduateResult> {
  const { schoolId, studentId } = opts;

  const student = await db.student.findUnique({
    where: { id: studentId },
    include: { alumniRecord: true },
  });
  if (!student) throw new Error("Student not found");
  const name = fullName(student);

  if (student.alumniRecord) {
    // idempotent re-press of the button — report, don't duplicate
    return {
      ok: true, name, graduationYear: student.alumniRecord.graduationYear,
      certificateSerial: student.alumniRecord.certificateSerial,
      alumniRecordId: student.alumniRecord.id, alreadyGraduated: true,
    };
  }

  const enrollment = await db.enrollment.findFirst({
    where: { studentId, schoolId, status: "ACTIVE" },
    include: { classroom: true },
  });
  if (!enrollment) throw new Error(`${name} has no active placement — nothing to graduate from`);
  if (!isExitGrade(enrollment.classroom.gradeLevel)) {
    throw new Error(
      `${name} sits in ${enrollment.classroom.name} (${enrollment.classroom.gradeLevel}) — not an exit grade. Use promotion to move them up, or graduate from the ladder top.`,
    );
  }

  const exitDate = opts.exitDate ?? new Date();
  const graduationYear = opts.graduationYear ?? exitDate.getUTCFullYear();
  const serial = await nextGradSerial(schoolId, graduationYear);

  try {
    // 1 — flip the placement
    await db.enrollment.update({
      where: { id: enrollment.id },
      data: {
        status: "GRADUATED",
        exitDate,
        exitReason: opts.ceremonyName
          ? `Completed the school at ${enrollment.classroom.name} — ${opts.ceremonyName}`
          : `Completed the school at ${enrollment.classroom.name}`,
        promotedFromName: enrollment.promotedFromName, // trail untouched
        promotedAt: enrollment.promotedAt,
      },
    });
    // 2 — off the live roll, still in the registry
    await db.student.update({ where: { id: studentId }, data: { status: "TRACKED" } });

    // 3 — the serial-numbered graduation certificate (snapshot particulars)
    const doc = await db.issuedDocument.create({
      data: {
        schoolId,
        studentId,
        type: GRAD_CERT_TYPE,
        serialNo: serial,
        issueDate: exitDate,
        studentName: name,
        studentIndex: student.nyansapoIndex,
        className: enrollment.classroom.name,
        sessionYear: String(graduationYear),
        dateOfBirth: student.dateOfBirth,
        reason: "Successfully completed the course of study of this school",
        remarks: opts.honors && opts.honors !== "None" ? `Graduated with ${opts.honors}` : null,
        issuedByName: opts.actorName,
      },
    });

    // 4 — the alumni register row (graduation snapshot + engagement block)
    const alumnus = await db.alumniRecord.create({
      data: {
        schoolId,
        studentId,
        graduationYear,
        graduatedFromName: enrollment.classroom.name,
        graduatedFromGrade: enrollment.classroom.gradeLevel,
        exitDate,
        ceremonyName: opts.ceremonyName ?? null,
        honors: opts.honors ?? null,
        certificateSerial: doc.serialNo,
        certificateIssuedAt: new Date(),
        destinationSchool: opts.destinationSchool ?? null,
        contactStatus: "REACHABLE",
        createdByName: opts.actorName,
      },
    });
    return { ok: true, name, certificateSerial: doc.serialNo, graduationYear, alumniRecordId: alumnus.id };
  } catch (err) {
    // 5 never hides a half-graduation: put the learner back on the roll
    await db.enrollment.update({ where: { id: enrollment.id }, data: { status: "ACTIVE", exitDate: null, exitReason: null } }).catch(() => {});
    await db.student.update({ where: { id: studentId }, data: { status: "ACTIVE" } }).catch(() => {});
    throw err;
  }
}

/** After a graduation batch: recount the roll. Cheap + idempotent. */
export async function recountRoll(schoolId: string): Promise<number> {
  const onRoll = await db.enrollment.count({ where: { schoolId, status: "ACTIVE" } });
  await db.school.update({ where: { id: schoolId }, data: { studentsOnRoll: onRoll } });
  return onRoll;
}
