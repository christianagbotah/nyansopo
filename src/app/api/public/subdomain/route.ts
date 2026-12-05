import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { normalizeSlug, slugProblem, cloudflareSettings, fullSubdomain } from "@/lib/cloudflare";

/* ── Wave 92 · Public subdomain availability check (signup live validation) ── */

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const slug = normalizeSlug(req.nextUrl.searchParams.get("slug") ?? "");
  const problem = slugProblem(slug);
  if (problem) return NextResponse.json({ available: false, reason: problem, slug });
  const taken = await db.school.findUnique({ where: { subdomain: slug }, select: { id: true, name: true } });
  if (taken) return NextResponse.json({ available: false, reason: "That name is taken by another school", slug });
  const s = await cloudflareSettings();
  return NextResponse.json({
    available: true, slug,
    fullDomain: s && s.zoneName ? fullSubdomain(slug, s) : `${slug}… (zone not configured)`,
  });
}
