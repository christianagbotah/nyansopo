/* Wave 93 — The Graduation Center engine: TWO DOORS, one philosophy.
 *
 * Ghanaian schools say "graduation" for two very different events, and the
 * system must keep them professionally apart:
 *
 *   DOOR 1 — STAGE COMPLETION (the learner STAYS enrolled)
 *     KG 2 → Basic 1  — the gown-and-cap pre-school graduation
 *     Basic 6 → JHS 1 — primary school send-off
 *     PYP 5 → MYP 1 / MYP 5 → DP 1 — international track crossings
 *     The ceremony is recorded (StageCompletion), an optional stage
 *     certificate is minted (KGC-2026-0001), the roll is NEVER touched
 *     and the learner flows on through the promotion board.
 *
 *   DOOR 2 — TERMINAL GRADUATION (the learner LEAVES the school)
 *     JHS 3 / B9 after BECE, SHS 3 after WASSCE, Year 13 / DP 2 at the
 *     international ladder top — or the school's OWN ladder top (a KG-only
 *     school's KG 2, a primary-only school's B 6). The shared alumni
 *     engine (src/lib/alumni.ts graduateStudent) flips the placement,
 *     mints the GRD certificate and opens the alumni register row with
 *     the exit pathway (BECE | WASSCE | COMPLETION | OTHER).
 *
 * This module also carries the fee-clearance desk: a professional school
 * does not hand certificates to debtors by accident — graduationClearance()
 * computes each finalist's unsettled invoice balance so the desk can hold
 * or consciously waive it (allowArrears).
 */

import { db } from "@/lib/db";
import { nextGradeLevel } from "@/lib/grade-ladder";

/* ── Door 1 constants ── */

export const STAGE_CERT_TYPE = "STAGE_CERT";
export const STAGE_CERT_PREFIX = "KGC";

/** The celebrated internal crossings — grade at the BOTTOM of the boundary.
 *  Anything not on this map is a plain promotion (no ceremony record). */
export const MILESTONE_STAGES: Record<string, { boundary: string; nextLabel: string; ceremonyHint: string }> = {
  KG2: { boundary: "Kindergarten → Lower Primary", nextLabel: "Basic 1", ceremonyHint: "KG Graduation & Prize-Giving" },
  B6: { boundary: "Primary → Junior High", nextLabel: "JHS 1", ceremonyHint: "Primary Graduation & Speech Day" },
  PYP5: { boundary: "PYP → Middle Years", nextLabel: "MYP 1", ceremonyHint: "PYP Exhibition & Graduation" },
  MYP5: { boundary: "Middle Years → Diploma", nextLabel: "DP 1", ceremonyHint: "MYP Graduation Ceremony" },
};

export function isMilestoneStage(gradeLevel: string | null | undefined): boolean {
  return !!gradeLevel && gradeLevel.trim().toUpperCase() in MILESTONE_STAGES;
}

export function milestoneInfo(gradeLevel: string | null | undefined) {
  return gradeLevel ? MILESTONE_STAGES[gradeLevel.trim().toUpperCase()] ?? null : null;
}

/* ── Door 2 constants ── */

export const EXIT_PATHWAYS = ["BECE", "WASSCE", "COMPLETION", "OTHER"] as const;
export type ExitPathway = (typeof EXIT_PATHWAYS)[number];

export const PATHWAY_META: Record<ExitPathway, { label: string; blurb: string }> = {
  BECE: { label: "BECE candidate", blurb: "Completed JHS 3 and wrote the Basic Education Certificate Examination" },
  WASSCE: { label: "WASSCE candidate", blurb: "Completed SHS 3 and wrote the West African Senior School Certificate Examination" },
  COMPLETION: { label: "School completion", blurb: "Completed the school's own programme — its ladder top — with no national exam" },
  OTHER: { label: "Other exit", blurb: "Left the school at the ladder top outside the national exam calendar (e.g. relocation abroad)" },
};

/** Sensible default pathway for a ladder-top grade. */
export function suggestPathway(gradeLevel: string | null | undefined): ExitPathway {
  const g = (gradeLevel ?? "").trim().toUpperCase();
  if (g === "B9") return "BECE"; // JHS 3 — BECE territory
  if (g === "SHS3" || g === "SHS3") return "WASSCE"; // SHS 3 — WASSCE territory (if the school runs SHS)
  return "COMPLETION"; // DP2/Y13 exit internationally, or the school's own top
}

/* ── the school's own ladder ──
 * A grade is TERMINAL HERE when the ladder has no next grade for it in
 * THIS school: either nextGradeLevel() is null (B9 / DP2 / Y13 — the
 * national/international ladder top) or the next grade simply has no
 * classroom here (KG 2 in a KG-only school, B 6 in a primary-only
 * school). Learners at a terminal-here grade can only go up through the
 * Door 2 desk — never a silent promotion. */
export function schoolLadderTops(gradeLevels: string[]): string[] {
  const have = new Set(gradeLevels.map((g) => g.trim().toUpperCase()));
  return [...have].filter((g) => {
    const next = nextGradeLevel(g);
    return next === null || !have.has(next);
  });
}

export function isTerminalHere(gradeLevel: string | null | undefined, gradeLevels: string[]): boolean {
  const g = (gradeLevel ?? "").trim().toUpperCase();
  return schoolLadderTops(gradeLevels).includes(g);
}

/* ── Door 1 — record a stage completion ── */

/** Next sequential KGC serial for this school + year (KGC-2026-0001). */
export async function nextKgcSerial(schoolId: string, year: number): Promise<string> {
  const rows = await db.issuedDocument.findMany({
    where: { schoolId, type: STAGE_CERT_TYPE, serialNo: { startsWith: `${STAGE_CERT_PREFIX}-${year}-` } },
    select: { serialNo: true },
  });
  const max = rows.reduce((m, r) => Math.max(m, parseInt(r.serialNo.split("-").pop() ?? "0", 10) || 0), 0);
  return `${STAGE_CERT_PREFIX}-${year}-${String(max + 1).padStart(4, "0")}`;
}

export type StageResult = {
  ok: boolean;
  name: string;
  recordId: string;
  certificateSerial: string | null;
  boundaryLabel: string;
  alreadyRecorded?: boolean;
};

/** Record ONE learner's stage completion — the Door 1 ceremony stamp.
 *  The learner stays enrolled; a KGC certificate is minted on request.
 *  Idempotent: re-pressing returns the existing record. */
export async function recordStageCompletion(opts: {
  schoolId: string;
  studentId: string;
  actorName: string;
  ceremonyName?: string | null;
  ceremonyDate: Date;
  honors?: string | null;
  withCertificate?: boolean;
  notes?: string | null;
  /** set by the promotion-board rollover so the register fills silently */
  viaRollover?: boolean;
}): Promise<StageResult> {
  const { schoolId, studentId } = opts;

  const student = await db.student.findUnique({
    where: { id: studentId },
    include: { stageCompletions: true },
  });
  if (!student) throw new Error("Student not found");
  const name = [student.lastName, student.firstName, student.otherNames].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();

  const enrollment = await db.enrollment.findFirst({
    where: { studentId, schoolId, status: "ACTIVE" },
    include: { classroom: true },
  });
  if (!enrollment) throw new Error(`${name} has no active placement — nothing to complete`);

  const grade = enrollment.classroom.gradeLevel.trim().toUpperCase();
  const info = milestoneInfo(grade);
  if (!info) {
    throw new Error(
      `${enrollment.classroom.name} (${grade}) is not a stage boundary — ceremonies are for ${Object.keys(MILESTONE_STAGES).join(", ")} learners. Use the promotion board for plain moves.`,
    );
  }
  const next = nextGradeLevel(grade);

  const existing = student.stageCompletions.find((c) => c.completedFromGrade.toUpperCase() === grade);
  if (existing) {
    return {
      ok: true, name, recordId: existing.id,
      certificateSerial: existing.certificateSerial,
      boundaryLabel: existing.boundaryLabel, alreadyRecorded: true,
    };
  }

  const year = await db.academicYear.findFirst({
    where: { schoolId, isCurrent: true },
    select: { id: true, name: true },
  });

  const ceremonyDate = opts.ceremonyDate;
  const certYear = ceremonyDate.getUTCFullYear();

  // optional KGC certificate — minted BEFORE the record so a failed mint
  // never leaves a certificate-less completion the school meant to certify
  let cert: { serialNo: string } | null = null;
  if (opts.withCertificate) {
    const serial = await nextKgcSerial(schoolId, certYear);
    cert = await db.issuedDocument.create({
      data: {
        schoolId,
        studentId,
        type: STAGE_CERT_TYPE,
        serialNo: serial,
        issueDate: ceremonyDate,
        studentName: name,
        studentIndex: student.nyansapoIndex,
        className: enrollment.classroom.name,
        sessionYear: year?.name ?? String(certYear),
        dateOfBirth: student.dateOfBirth,
        reason: `Completed the ${info.boundary} stage — proceeding to ${info.nextLabel}`,
        remarks: opts.honors && opts.honors !== "None" ? `Graduated with ${opts.honors}` : null,
        issuedByName: opts.actorName,
      },
    });
  }

  try {
    const record = await db.stageCompletion.create({
      data: {
        schoolId,
        studentId,
        academicYearId: year?.id ?? null,
        academicYearName: year?.name ?? String(certYear),
        completedFromName: enrollment.classroom.name,
        completedFromGrade: grade,
        nextGradeLevel: next,
        boundaryLabel: info.boundary,
        ceremonyName: opts.ceremonyName ?? null,
        ceremonyDate,
        honors: opts.honors ?? null,
        certificateSerial: cert?.serialNo ?? null,
        certificateIssuedAt: cert ? new Date() : null,
        notes: opts.viaRollover
          ? [opts.notes?.trim(), "Auto-recorded by the end-of-year promotion rollover"].filter(Boolean).join(" — ") || null
          : opts.notes?.trim() || null,
        createdByName: opts.actorName,
      },
    });
    return { ok: true, name, recordId: record.id, certificateSerial: cert?.serialNo ?? null, boundaryLabel: info.boundary };
  } catch (err) {
    // never leave an orphan certificate behind
    if (cert) await db.issuedDocument.delete({ where: { schoolId_serialNo: { schoolId, serialNo: cert.serialNo } } }).catch(() => {});
    throw err;
  }
}

/** Enrich a recorded completion with the real ceremony details later. */
export async function updateStageCompletion(opts: {
  schoolId: string;
  recordId: string;
  ceremonyName?: string | null;
  ceremonyDate?: Date | null;
  honors?: string | null;
  notes?: string | null;
  /** mint the KGC certificate on a record that was created without one */
  issueCertificate?: boolean;
  actorName: string;
}): Promise<void> {
  const record = await db.stageCompletion.findFirst({
    where: { id: opts.recordId, schoolId: opts.schoolId },
    include: { student: true },
  });
  if (!record) throw new Error("Stage completion record not found");

  const data: Record<string, unknown> = {};
  if ("ceremonyName" in opts) data.ceremonyName = opts.ceremonyName ?? null;
  if ("honors" in opts) data.honors = opts.honors ?? null;
  if ("notes" in opts) data.notes = opts.notes ?? null;
  if (opts.ceremonyDate) data.ceremonyDate = opts.ceremonyDate;

  if (opts.issueCertificate && !record.certificateSerial) {
    const name = [record.student.lastName, record.student.firstName, record.student.otherNames].filter(Boolean).join(" ");
    const serial = await nextKgcSerial(opts.schoolId, record.ceremonyDate.getUTCFullYear());
    await db.issuedDocument.create({
      data: {
        schoolId: opts.schoolId,
        studentId: record.studentId,
        type: STAGE_CERT_TYPE,
        serialNo: serial,
        issueDate: record.ceremonyDate,
        studentName: name,
        studentIndex: record.student.nyansapoIndex,
        className: record.completedFromName,
        sessionYear: record.academicYearName,
        dateOfBirth: record.student.dateOfBirth,
        reason: `Completed the ${record.boundaryLabel} stage — proceeding to ${record.nextGradeLevel ?? "the next stage"}`,
        remarks: record.honors && record.honors !== "None" ? `Graduated with ${record.honors}` : null,
        issuedByName: opts.actorName,
      },
    });
    data.certificateSerial = serial;
    data.certificateIssuedAt = new Date();
  }

  await db.stageCompletion.update({ where: { id: record.id }, data });
}

/** Undo a mistaken stage record — revokes (not deletes) the certificate. */
export async function revertStageCompletion(opts: {
  schoolId: string;
  recordId: string;
  actorName: string;
}): Promise<{ name: string }> {
  const record = await db.stageCompletion.findFirst({ where: { id: opts.recordId, schoolId: opts.schoolId } });
  if (!record) throw new Error("Stage completion record not found");

  if (record.certificateSerial) {
    await db.issuedDocument.updateMany({
      where: { schoolId: opts.schoolId, studentId: record.studentId, type: STAGE_CERT_TYPE, serialNo: record.certificateSerial, status: "ISSUED" },
      data: { status: "REVOKED", revokedByName: opts.actorName, revokedAt: new Date() },
    }).catch(() => {});
  }
  await db.stageCompletion.delete({ where: { id: record.id } });
  return { name: record.completedFromName };
}

/* ── Door 2 — the fee-clearance desk ──
 * Outstanding invoice balance per learner: total − paid, written-offs and
 * settled invoices excluded. Schools hold certificates over arrears; the
 * desk surfaces the numbers and lets the head waive them knowingly. */
export async function graduationClearance(
  schoolId: string,
  studentIds: string[],
): Promise<Map<string, number>> {
  const out = new Map<string, number>(studentIds.map((id) => [id, 0]));
  if (!studentIds.length) return out;

  const rows = await db.invoice.groupBy({
    by: ["studentId"],
    where: {
      schoolId,
      studentId: { in: studentIds },
      writtenOff: false,
      status: { in: ["UNPAID", "PARTIAL", "OVERDUE"] },
    },
    _sum: { totalCents: true, paidCents: true },
  });
  for (const r of rows) {
    const owed = Math.max(0, (r._sum.totalCents ?? 0) - (r._sum.paidCents ?? 0));
    if (owed > 0) out.set(r.studentId, owed);
  }
  return out;
}
