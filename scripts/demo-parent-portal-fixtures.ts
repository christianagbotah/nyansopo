/* Wave 84 — demo fixtures for the parent portal's new sections.
 *
 * The demo parent's children (Yao & Ama, Basic 4 — Gold) predate the
 * discounts and library-circulation waves, so "Scholarships & discounts"
 * and "Borrowing history" rendered empty for them. This script grants
 * one ACTIVE discount application (from an existing school discount or
 * profile) and closes one library loan so both sections show real rows.
 * Idempotent: skips when the fixture already exists.
 *
 * Run: DATABASE_URL=... bun scripts/demo-parent-portal-fixtures.ts
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const parent = await db.user.findFirst({ where: { role: "PARENT" }, select: { linkedStudentIds: true } });
  const ids: string[] = parent?.linkedStudentIds ? JSON.parse(parent.linkedStudentIds) : [];
  if (!ids.length) { console.log("no linked students — nothing to do"); return; }

  // 1) an ACTIVE discount for the first child, reusing an existing Discount or DiscountProfile
  const firstKid = ids[0];
  const existing = await db.discountApplication.findFirst({ where: { studentId: firstKid, status: "ACTIVE" } });
  if (existing) {
    console.log("discount fixture already present:", existing.id);
  } else {
    const discount = await db.discount.findFirst({ where: { active: true }, orderBy: { createdAt: "asc" } });
    const profile = discount ? null : await db.discountProfile.findFirst({ where: { active: true }, orderBy: { createdAt: "asc" } });
    if (!discount && !profile) {
      console.log("no active discount/profile in school — skipping discount fixture");
    } else {
      const src = (discount ?? profile)!;
      await db.discountApplication.create({
        data: {
          schoolId: src.schoolId,
          discountId: discount?.id ?? null,
          profileId: profile?.id ?? null,
          studentId: firstKid,
          status: "ACTIVE",
          reason: "Second sibling enrolled — family concession (demo)",
          appliedByName: "Bursar (demo fixture)",
          approvedByName: "Head of School",
          decidedAt: new Date(),
        },
      });
      console.log(`ACTIVE discount granted to first child from "${src.name}"`);
    }
  }

  // 2) a returned library loan for the first child (borrowing history row)
  const anyReturned = await db.libraryLoan.findFirst({ where: { studentId: firstKid, returnedAt: { not: null } } });
  const openLoan = await db.libraryLoan.findFirst({
    where: { studentId: firstKid, returnedAt: null },
    orderBy: { issuedAt: "asc" },
  });
  if (anyReturned) {
    console.log("borrowing history already present");
  } else if (openLoan) {
    // close the open loan the way loan.return does (fine once, availability restored)
    await db.libraryLoan.update({ where: { id: openLoan.id }, data: { returnedAt: new Date(), fineCents: 0 } });
    await db.libraryBook.update({ where: { id: openLoan.bookId }, data: { available: { increment: 1 } } });
    console.log("open loan closed → history row created");
  } else {
    // issue + return in one pass — mirrors loan.issue then loan.return
    const book = await db.libraryBook.findFirst({ where: { available: { gte: 1 } }, orderBy: { title: "asc" } });
    if (!book) {
      console.log("no available book in the catalogue — skipping history fixture");
    } else {
      // mirror loan.issue → loan.return exactly: create open (available −1),
      // then return (fine once, available +1)
      const issuedAt = new Date(Date.now() - 20 * 864e5);
      const dueAt = new Date(issuedAt.getTime() + 14 * 864e5); // overdue issue → the late-return fine lane
      const loan = await db.libraryLoan.create({
        data: { bookId: book.id, studentId: firstKid, schoolId: book.schoolId, issuedAt, dueAt, issuedByName: "Librarian (demo fixture)" },
      });
      await db.libraryBook.update({ where: { id: book.id }, data: { available: { decrement: 1 } } });
      await db.libraryLoan.update({ where: { id: loan.id }, data: { returnedAt: new Date(), fineCents: 300 } });
      await db.libraryBook.update({ where: { id: book.id }, data: { available: { increment: 1 } } });
      console.log(`history fixture: issued & returned "${book.title}" (fine lane GHS 3.00)`);
    }
  }
}

main().then(() => process.exit(0)).catch((e) => { console.error("FATAL:", e.message); process.exit(1); });
