import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { control, parsePlan } from "@/lib/control";
import { getTenantClient } from "@/lib/tenant";
import { getUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { isPlanModule } from "@/lib/plan-modules";
import { parseJsonBody } from "@/lib/api-helpers";

/* ── Wave 146 · Package editor API — the catalogue schools choose from ────
 * Until now the control-plane Plan rows were seed-only: prices changed in
 * the seed matrix and a re-run. This route gives the platform operator
 * (SYSTEM_ADMIN) the live editor the portal's Packages page drives:
 *
 *   GET               → the full catalogue (incl. inactive) + per-plan
 *                       school counts + every plan's complete module
 *                       allowlist — the editor's source of truth
 *   POST plan.create  → new package (code is immutable once created)
 *   POST plan.update  → name / price / trial / caps / module allowlist /
 *                       feature bullets / ordering / active. Changing a
 *                       plan re-mirrors it into every tenant database on
 *                       that plan (best-effort) so each school's billing
 *                       display stays truthful. Module-scope changes reach
 *                       staff at their next context load (the shell + the
 *       ops-API gate both read the control plane live).
 *   POST plan.delete  → refused while any tenant (incl. the platform demo)
 *                       still sits on the code
 *
 * The moduleCodes gate everything a tenant can open, so a plan with zero
 * modules would brick a school's shell — the schema enforces ≥ 1, and ids
 * outside the known universe are dropped server-side.
 * ──────────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

function denied(): NextResponse {
  return NextResponse.json({ error: "Platform operator access only" }, { status: 403 });
}

/* shared field schema (create carries a code, update carries an id) */
const PlanFields = z.object({
  name: z.string().trim().min(2, "Package name is required").max(60),
  description: z.string().trim().max(300).catch(""),
  pricePerStudentPerTermCents: z.number().int().min(0).max(100_000),
  trialDays: z.number().int().min(0).max(365).catch(90),
  maxStudents: z.number().int().min(1).max(200_000).nullable().catch(null),
  moduleCodes: z.array(z.string()).min(1, "A package must unlock at least one module").max(100),
  features: z.array(z.string().trim().max(120)).max(12).catch([]),
  sortOrder: z.number().int().min(0).max(999).catch(0),
  active: z.boolean().catch(true),
});

const CreateBody = PlanFields.extend({
  action: z.literal("plan.create"),
  code: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,24}$/, "Code: 2–24 lowercase letters, digits or dashes"),
});

const UpdateBody = PlanFields.extend({
  action: z.literal("plan.update"),
  id: z.string().min(1),
});

const DeleteBody = z.object({
  action: z.literal("plan.delete"),
  id: z.string().min(1),
});

/** drop unknown module ids, dedupe, keep the plan's order */
function cleanModules(ids: string[]): string[] {
  return [...new Set(ids.filter(isPlanModule))];
}

/** re-mirror a plan into every tenant DB on it — best-effort per tenant */
async function mirrorToTenants(planCode: string, lite: ReturnType<typeof parsePlan>, sortOrder: number): Promise<number> {
  const tenants = await control.tenant.findMany({ where: { planCode }, select: { dbName: true } });
  let done = 0;
  for (const t of tenants) {
    try {
      const tdb = getTenantClient(t.dbName);
      const mirrored = await tdb.saasPlan.upsert({
        where: { code: planCode },
        create: {
          code: planCode, name: lite.name, description: lite.description,
          pricePerStudentPerTermCents: lite.pricePerStudentPerTermCents,
          trialDays: lite.trialDays, maxStudents: lite.maxStudents,
          features: JSON.stringify(lite.features), active: true, sortOrder,
        },
        update: {
          name: lite.name, description: lite.description,
          pricePerStudentPerTermCents: lite.pricePerStudentPerTermCents,
          trialDays: lite.trialDays, maxStudents: lite.maxStudents,
          features: JSON.stringify(lite.features), active: true, sortOrder,
        },
      });
      // subscriptions referencing the mirror keep pointing at the same row
      // (upsert by code) — only the plan's own fields changed, no relink
      if (mirrored) done++;
    } catch {
      // a gone/renamed tenant database must never fail the plan edit
    }
  }
  return done;
}

export async function GET(req: NextRequest) {
  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  if (user.role !== "SYSTEM_ADMIN") return denied();

  const [plans, counts] = await Promise.all([
    control.plan.findMany({ orderBy: [{ sortOrder: "asc" }, { code: "asc" }] }),
    control.tenant.groupBy({ by: ["planCode"], _count: true }),
  ]);
  const countByCode = new Map(counts.map((c) => [c.planCode, c._count]));
  return NextResponse.json({
    plans: plans.map((p) => ({
      id: p.id,
      ...parsePlan(p),
      active: p.active,
      sortOrder: p.sortOrder,
      schoolCount: countByCode.get(p.code) ?? 0,
    })),
  });
}

export async function POST(req: NextRequest) {
  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  if (user.role !== "SYSTEM_ADMIN") return denied();

  const parsed = await parseJsonBody(req, z.discriminatedUnion("action", [CreateBody, UpdateBody, DeleteBody]));
  if (!parsed.ok) return parsed.res;
  const body = parsed.data;

  /* ── create ── */
  if (body.action === "plan.create") {
    const moduleCodes = cleanModules(body.moduleCodes);
    if (!moduleCodes.length)
      return NextResponse.json({ error: "A package must unlock at least one module" }, { status: 400 });
    const clash = await control.plan.findUnique({ where: { code: body.code } });
    if (clash) return NextResponse.json({ error: `A package with the code "${body.code}" already exists` }, { status: 409 });
    const plan = await control.plan.create({
      data: {
        code: body.code,
        name: body.name,
        description: body.description,
        pricePerStudentPerTermCents: body.pricePerStudentPerTermCents,
        trialDays: body.trialDays,
        maxStudents: body.maxStudents,
        moduleCodes: JSON.stringify(moduleCodes),
        features: JSON.stringify(body.features.filter(Boolean)),
        active: body.active,
        sortOrder: body.sortOrder,
      },
    });
    await audit({
      schoolId: "",
      actor: { id: user.id, fullName: user.fullName, role: user.role },
      action: "PLAN_CREATE",
      entityType: "plan",
      entityId: plan.id,
      entityLabel: plan.name,
      summary: `Platform package created: ${plan.name} (${plan.code}) — ₵${(plan.pricePerStudentPerTermCents / 100).toFixed(2)}/student/term, ${moduleCodes.length} modules`,
      req,
    });
    return NextResponse.json({ plan: { ...parsePlan(plan), active: plan.active, sortOrder: plan.sortOrder } });
  }

  /* ── update ── */
  if (body.action === "plan.update") {
    const plan = await control.plan.findUnique({ where: { id: body.id } });
    if (!plan) return NextResponse.json({ error: "Package not found" }, { status: 404 });
    const moduleCodes = cleanModules(body.moduleCodes);
    if (!moduleCodes.length)
      return NextResponse.json({ error: "A package must unlock at least one module" }, { status: 400 });
    const updated = await control.plan.update({
      where: { id: plan.id },
      data: {
        // code is immutable: tenants and their mirrors reference it
        name: body.name,
        description: body.description,
        pricePerStudentPerTermCents: body.pricePerStudentPerTermCents,
        trialDays: body.trialDays,
        maxStudents: body.maxStudents,
        moduleCodes: JSON.stringify(moduleCodes),
        features: JSON.stringify(body.features.filter(Boolean)),
        active: body.active,
        sortOrder: body.sortOrder,
      },
    });
    const lite = parsePlan(updated);
    const mirrored = await mirrorToTenants(updated.code, lite, updated.sortOrder).catch(() => 0);
    await audit({
      schoolId: "",
      actor: { id: user.id, fullName: user.fullName, role: user.role },
      action: "PLAN_UPDATE",
      entityType: "plan",
      entityId: updated.id,
      entityLabel: updated.name,
      summary: `Platform package updated: ${updated.name} (${updated.code}) — ₵${(updated.pricePerStudentPerTermCents / 100).toFixed(2)}/student/term, ${moduleCodes.length} modules, ${mirrored} tenant DB${mirrored === 1 ? "" : "s"} re-mirrored`,
      req,
    });
    return NextResponse.json({ plan: { ...lite, active: updated.active, sortOrder: updated.sortOrder }, mirrored });
  }

  /* ── delete ── */
  const plan = await control.plan.findUnique({ where: { id: body.id } });
  if (!plan) return NextResponse.json({ error: "Package not found" }, { status: 404 });
  const inUse = await control.tenant.count({ where: { planCode: plan.code } });
  if (inUse > 0)
    return NextResponse.json(
      { error: `${inUse} tenant${inUse === 1 ? " is" : "s are"} still on this package — move them to another package first` },
      { status: 400 },
    );
  await control.plan.delete({ where: { id: plan.id } });
  await audit({
    schoolId: "",
    actor: { id: user.id, fullName: user.fullName, role: user.role },
    action: "PLAN_DELETE",
    entityType: "plan",
    entityId: plan.id,
    entityLabel: plan.name,
    summary: `Platform package deleted: ${plan.name} (${plan.code})`,
    req,
  });
  return NextResponse.json({ ok: true });
}
