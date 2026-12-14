import { tenantRoute } from "@/lib/tenant-route";
/* ─────────────────────────────────────────────────────────────
   Wave 105 — public statement links for guardians.

   POST /api/school/{id}/ops/statement  (school-scoped via opsAuth)

     action:"link"    (perm fees.view)   — get-or-create the learner's
       unguessable statement token and return the absolute public
       /statement/{token} URL. null url when the operator has not
       configured PUBLIC_APP_BASE_URL — "no link" beats "broken link"
       (the same contract as the MoMo payment links).
     action:"rotate"  (perm fees.manage) — replace the token (revokes
       every copy of the old link — the guardian's forwarded WhatsApp
       message stops resolving) and return the new URL.

   The chase-list and AI-collections campaigns call this on the fly so
   a reminder SMS can carry the family's live statement; every issue or
   rotation lands in the audit trail.
   ───────────────────────────────────────────────────────────── */
import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { db } from "@/lib/db";
import { opsAuth } from "@/lib/ops-auth";
import { audit } from "@/lib/audit";
import { publicStatementUrl } from "@/lib/urls";

async function POST_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const body = await req.json().catch(() => ({}));
  const action = String(body?.action ?? "link");
  const studentId = typeof body?.studentId === "string" ? body.studentId : "";
  if (action !== "link" && action !== "rotate") {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }
  if (!studentId) return NextResponse.json({ error: "studentId required" }, { status: 400 });

  const auth = await opsAuth(req, schoolId, "POST", { perms: [action === "rotate" ? "fees.manage" : "fees.view"] });
  if (!auth.ok) return auth.res;

  /* the learner MUST belong to THIS school — the token never becomes an
     oracle for other tenants' learners */
  const student = await db.student.findFirst({
    where: { id: studentId, enrollments: { some: { schoolId } } },
    select: { id: true, firstName: true, lastName: true, statementToken: true },
  });
  if (!student) return NextResponse.json({ error: "Learner not found in this school" }, { status: 404 });

  const rotating = action === "rotate" || !student.statementToken;
  const token = rotating ? randomBytes(8).toString("hex") : student.statementToken as string;
  if (rotating) {
    await db.student.update({ where: { id: student.id }, data: { statementToken: token } });
    await audit({
      schoolId,
      actor: auth.user,
      action: "UPDATE",
      entityType: "Student",
      entityId: student.id,
      entityLabel: `${student.lastName} ${student.firstName}`.trim(),
      summary: action === "rotate"
        ? "Public statement link rotated — the previous link no longer resolves"
        : "Public statement link issued for guardian sharing",
      req,
    }).catch(() => {});
  }

  const url = publicStatementUrl(token);
  return NextResponse.json({ ok: true, url, rotated: action === "rotate" && !!student.statementToken, configured: !!url });
}
export const POST = tenantRoute(POST_impl);
