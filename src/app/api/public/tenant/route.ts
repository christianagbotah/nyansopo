import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { cloudflareSettings, slugFromHost } from "@/lib/cloudflare";

/* ── Wave 92 · Tenant resolution by host ──────────────────────────────────
 * GET /api/public/tenant — resolves the requesting host
 * (x-forwarded-host → host) to the school that owns it, so the login page
 * can brand itself per school: adomschool-nyansapo.lightworldtech.com →
 * "Signing in to Adom School". No auth — public branding data only.
 * ──────────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const s = await cloudflareSettings();
  const slug = slugFromHost(host, s);
  if (!slug) return NextResponse.json({ school: null });
  const school = await db.school.findUnique({
    where: { subdomain: slug },
    select: { name: true, motto: true, logoColor: true, code: true, town: true, region: true },
  });
  return NextResponse.json({ school: school ? { ...school, subdomain: slug } : null });
}
