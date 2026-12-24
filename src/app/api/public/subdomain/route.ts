import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { control } from "@/lib/control";
import { normalizeSlug, slugProblem, cloudflareSettings, fullSubdomain } from "@/lib/cloudflare";

/* ── Wave 92 · Public subdomain availability check (signup live validation) ──
 * The database-per-tenant runtime means no single school database can answer
 * "is this name taken" — the control plane's slug registry is the platform-wide
 * source of truth (every provisioned tenant, and the demo tenant, live there).
 */

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const slug = normalizeSlug(req.nextUrl.searchParams.get("slug") ?? "");
  const problem = slugProblem(slug);
  if (problem) return NextResponse.json({ available: false, reason: problem, slug });
  const [tenantHit, localHit] = await Promise.all([
    control.tenant.findUnique({ where: { slug }, select: { id: true } }).catch(() => null),
    db.school.findUnique({ where: { subdomain: slug }, select: { id: true, name: true } }),
  ]);
  if (tenantHit || localHit) return NextResponse.json({ available: false, reason: "That name is taken by another school", slug });
  const s = await cloudflareSettings();
  return NextResponse.json({
    available: true, slug,
    fullDomain: s && s.zoneName ? fullSubdomain(slug, s) : `${slug}… (zone not configured)`,
  });
}
