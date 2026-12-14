import { NextResponse } from "next/server";
import { control, parsePlan } from "@/lib/control";
import { currentTermLabel } from "@/lib/saas";
import { trialEndForPlan } from "@/lib/tenant";

/* ── Wave 91 · Public plans — for the self-service signup page ────────────
 * Wave 111: the catalogue now lives in the SaaS control plane (plans, tenants,
 * the email→tenant login index) rather than the shared application database —
 * same public contract, single source of truth.
 * ──────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

export async function GET() {
  const plans = await control.plan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  return NextResponse.json({
    plans: plans.map((p) => {
      const lite = parsePlan(p);
      return {
        id: p.id, code: lite.code, name: lite.name, description: lite.description,
        pricePerStudentPerTermCents: lite.pricePerStudentPerTermCents,
        trialDays: lite.trialDays,
        maxStudents: lite.maxStudents,
        features: lite.features,
        // wave 113 — the landing's public pricing cards show WHICH parts of
        // the app each package unlocks ("packages and their allowed modules")
        moduleCodes: lite.moduleCodes,
        moduleCount: lite.moduleCodes.length,
      };
    }),
    term: currentTermLabel(),
    // wave 113 — the honest trial date every signup actually gets: the end of
    // the current GES term (plans' trialDays is only the vacation fallback)
    trialEndsAt: plans.length ? trialEndForPlan(Math.max(...plans.map((p) => parsePlan(p).trialDays))) : null,
  });
}
