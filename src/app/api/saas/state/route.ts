import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { getUser, canOperateSchool } from "@/lib/session";
import { isPlatformRole } from "@/lib/platform-auth";
import { getSubscriptionState } from "@/lib/saas";
import { db } from "@/lib/db";

/* ── Wave 90 · Subscription state for the shell banner ────────────────────
 * Any back-office user of the school (or a platform operator) may read it —
 * the banner tells admins "trial ends in N days" / "payment overdue, grace
 * until <date>". Read-only; lifecycle changes live in /api/saas/billing.
 * ──────────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

async function GET_impl(req: NextRequest) {
  const schoolId = req.nextUrl.searchParams.get("schoolId");
  if (!schoolId) return NextResponse.json({ error: "schoolId required" }, { status: 400 });
  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  if (!isPlatformRole(user.role) && !canOperateSchool(user, schoolId))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const school = await db.school.findUnique({ where: { id: schoolId }, select: { id: true } });
  if (!school) return NextResponse.json({ error: "School not found" }, { status: 404 });
  const state = await getSubscriptionState(schoolId);
  return NextResponse.json({ state });
}
export const GET = tenantRoute(GET_impl);
