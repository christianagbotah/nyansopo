import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { resolveSessionTenant } from "@/lib/tenant";
import { planForTenant } from "@/lib/tenant";

async function GET_impl(req: NextRequest) {
  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const nodes = await db.associationNode.findMany({ orderBy: { name: "asc" } });
  const schools = await db.school.findMany({
    where: user.schoolIds.length ? { id: { in: user.schoolIds } } : undefined,
    orderBy: { name: "asc" },
  });

  // ── wave 146 · onboarding state ── which schools have NOT finished the
  // post-signup setup wizard? Only an explicit onboard.done="false" (written
  // at tenant provisioning) counts as unfinished — legacy/demo schools
  // without the row are treated as onboarded so they are never locked in.
  const unfinished = schools.length
    ? new Set((await db.schoolSetting.findMany({
        where: { key: "onboard.done", value: "false", schoolId: { in: schools.map((s) => s.id) } },
        select: { schoolId: true },
      })).map((r) => r.schoolId))
    : new Set<string>();

  // ── wave 111 · the session's SaaS plan scope ── resolved as an explicit
  // VALUE from the session cookie (ambient context does not survive the
  // getUser→handler boundary — see lib/tenant.ts). Customer-school sessions
  // carry the package that gates the modules; platform/demo sessions have no
  // tenant and unlock everything.
  const st = await resolveSessionTenant(req).catch(() => null);
  let plan: { code: string; name: string; modules: string[]; status: string; maxStudents: number | null } | null = null;
  if (st) {
    const p = await planForTenant(st.tenant.planCode).catch(() => null);
    if (p) plan = { code: p.code, name: p.name, modules: p.moduleCodes, status: st.tenant.status, maxStudents: p.maxStudents };
  }

  return NextResponse.json({
    user: {
      id: user.id, email: user.email, fullName: user.fullName, phone: user.phone,
      role: user.role, title: user.title,
      associationNodeId: user.associationNodeId,
      schoolGroupId: user.schoolGroupId, schoolId: user.schoolId,
    },
    schools: schools.map((s) => ({
      id: s.id, name: s.name, code: s.code, curriculum: s.curriculum, category: s.category,
      region: s.region, town: s.town, groupId: s.groupId, isBranchMain: s.isBranchMain,
      nasiaStatus: s.nasiaStatus, gnacopsStatus: s.gnacopsStatus, studentsOnRoll: s.studentsOnRoll,
      logoColor: s.logoColor, phone: s.phone, email: s.email,
      onboarded: !unfinished.has(s.id),
    })),
    associationTree: nodes.map((n) => ({ id: n.id, code: n.code, name: n.name, level: n.level, parentId: n.parentId, leadName: n.leadName, leadTitle: n.leadTitle, region: n.region })),
    plan,
    tenant: st ? { name: st.tenant.name, slug: st.tenant.slug } : null,
  });
}
export const GET = tenantRoute(GET_impl);
