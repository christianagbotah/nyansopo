import { NextRequest, NextResponse } from "next/server";
import { control } from "@/lib/control";
import { getTenantClient, MAIN_DB_NAME } from "@/lib/tenant";
import { mainClient } from "@/lib/db";
import { cloudflareSettings, isPlatformAdminHost, slugFromHost } from "@/lib/cloudflare";

/* ── Wave 92 · Tenant resolution by host (DB-per-tenant edition) ───────────
 * GET /api/public/tenant — resolves the requesting host
 * (x-forwarded-host → host) to the school that owns it, so the login page
 * can brand itself per school: adomschool-nyansapo.lightworldtech.com →
 * "Signing in to Adom School". No auth — public branding data only.
 *
 * Wave 111 moved schools into per-tenant databases, so a main-database
 * School lookup can only ever find the demo school. The control plane owns
 * the slug→tenant mapping; the school's name/motto are read (best-effort)
 * from the tenant's own database.
 *
 * The Lightworld platform console host (nyansapoadmin.lightworldtech.com)
 * answers with { platform: true } — the login page then brands itself as
 * the operator console and hides all demo affordances.
 * ─────────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (isPlatformAdminHost(host)) {
    return NextResponse.json({ school: null, platform: true });
  }
  const s = await cloudflareSettings();
  const slug = slugFromHost(host, s);
  if (!slug) return NextResponse.json({ school: null });
  const tenant = await control.tenant.findUnique({ where: { slug } }).catch(() => null);
  if (!tenant || tenant.status === "SUSPENDED") return NextResponse.json({ school: null });
  try {
    const tdb = tenant.dbName === MAIN_DB_NAME ? mainClient : getTenantClient(tenant.dbName);
    const school = await tdb.school.findFirst({
      select: { name: true, motto: true, logoColor: true, code: true, town: true, region: true, subdomain: true },
    });
    if (!school) return NextResponse.json({ school: null });
    return NextResponse.json({ school: { ...school, subdomain: slug } });
  } catch {
    // tenant database unreachable — the control plane still knows the name
    return NextResponse.json({ school: { name: tenant.name, motto: null, logoColor: null, code: null, town: tenant.town ?? null, region: tenant.region ?? null, subdomain: slug } });
  }
}
