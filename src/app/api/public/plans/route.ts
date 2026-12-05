import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentTermLabel } from "@/lib/saas";

/* ── Wave 91 · Public plans — for the self-service signup page ────────────
 * The billing console is operator-only; signups need the catalogue (name,
 * price, features, trial days) to choose a package before an account exists.
 * ──────────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

export async function GET() {
  const plans = await db.saasPlan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  return NextResponse.json({
    plans: plans.map((p) => ({
      id: p.id, code: p.code, name: p.name, description: p.description,
      pricePerStudentPerTermCents: p.pricePerStudentPerTermCents,
      trialDays: p.trialDays,
      features: JSON.parse(p.features || "[]") as string[],
    })),
    term: currentTermLabel(),
  });
}
