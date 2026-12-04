/* Idempotent demo-parent relinker — survives cluster restores.
 *
 * After a sandbox rollback + cluster snapshot restore, Student ids change but
 * the demo parent User.linkedStudentIds still references the old (now dangling)
 * ids — the parent portal then renders "No children linked" with no navigation
 * at all. This script re-links the demo parent to VALID students, preferring
 * the data-richest classrooms (staff timetable slots + exam entries + fees)
 * so every portal section has something real to show.
 *
 * Run: DATABASE_URL=... bun scripts/fix-parent-links.ts
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const parents = await db.user.findMany({ where: { role: "PARENT" }, select: { id: true, email: true, fullName: true, linkedStudentIds: true } });
  for (const parent of parents) {
    // keep only ids that still point at real students (linkedStudentIds is a JSON array string)
    let stored: string[] = [];
    try { stored = parent.linkedStudentIds ? (JSON.parse(parent.linkedStudentIds) as string[]) : []; } catch { stored = []; }
    const valid: string[] = [];
    for (const id of stored) {
      const s = await db.student.findUnique({ where: { id }, select: { id: true } });
      if (s) valid.push(id);
    }
    if (valid.length >= 2) {
      console.log(`OK ${parent.email} — ${valid.length} valid link(s), no repair needed`);
      continue;
    }

    // rank classrooms by demo richness: staffed timetable slots + exam entries
    const classes = await db.classroom.findMany({ select: { id: true, name: true, schoolId: true } });
    const scored: { id: string; name: string; score: number }[] = [];
    for (const c of classes) {
      const [staffed, exams, kids] = await Promise.all([
        db.timetableSlot.count({ where: { classroomId: c.id, staffId: { not: null } } }),
        db.examTimetableEntry.count({ where: { classroomId: c.id } }),
        db.student.count({ where: { enrollments: { some: { classroomId: c.id, status: "ACTIVE" } }, status: "ACTIVE" } }),
      ]);
      if (kids > 0) scored.push({ id: c.id, name: c.name, score: staffed * 2 + exams });
    }
    scored.sort((a, b) => b.score - a.score);
    const picks: string[] = [];
    for (const c of scored.slice(0, 2)) {
      const student = await db.student.findFirst({
        where: { status: "ACTIVE", enrollments: { some: { classroomId: c.id, status: "ACTIVE" } } },
        orderBy: { createdAt: "asc" },
        select: { id: true, firstName: true, lastName: true },
      });
      if (student) picks.push(student.id);
    }
    if (!picks.length) { console.log(`SKIP ${parent.email} — no valid students found anywhere`); continue; }
    await db.user.update({ where: { id: parent.id }, data: { linkedStudentIds: JSON.stringify(picks) } });
    console.log(`FIXED ${parent.email} (${parent.fullName}) — relinked to ${picks.length} student(s) in: ${scored.slice(0, 2).map((c) => c.name).join(", ")}`);
  }
}

main().then(() => process.exit(0)).catch((e) => { console.error("FATAL:", e.message); process.exit(1); });
