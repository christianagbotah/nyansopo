import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { control } from "@/lib/control";
import { resolveSessionTenant } from "@/lib/tenant";
import { opsAuth } from "@/lib/ops-auth";
import { cloudflareSettings, createSubdomainRecord, deleteSubdomainRecord, normalizeSlug, slugProblem, fullSubdomain, cloudflareConfigured } from "@/lib/cloudflare";

/* ── Wave 92 · Subdomain management (setup wizard / settings surface) ─────
 * GET  — current subdomain, full domain, DNS status
 * POST actions: set (validate + reserve + create DNS), retry (re-attempt
 * DNS after keys are fixed), release (remove DNS + free the name).
 * DNS status persists in SchoolSetting KV "subdomain.dns".
 * ──────────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

async function readDns(schoolId: string) {
  const row = await db.schoolSetting.findUnique({ where: { schoolId_key: { schoolId, key: "subdomain.dns" } } });
  if (!row) return null;
  try { return JSON.parse(row.value); } catch { return null; }
}

async function writeDns(schoolId: string, value: any) {
  await db.schoolSetting.upsert({
    where: { schoolId_key: { schoolId, key: "subdomain.dns" } },
    create: { schoolId, key: "subdomain.dns", value: JSON.stringify(value) },
    update: { value: JSON.stringify(value) },
  });
}

async function GET_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const auth = await opsAuth(req, schoolId, "GET", { perms: ["settings.manage"] });
  if (!auth.ok) return auth.res;
  const school = await db.school.findUnique({ where: { id: schoolId }, select: { subdomain: true } });
  const s = await cloudflareSettings();
  return NextResponse.json({
    subdomain: school?.subdomain ?? null,
    fullDomain: school?.subdomain && s && s.zoneName ? fullSubdomain(school.subdomain, s) : null,
    zoneConfigured: !!(s && s.zoneName),
    cloudflareConfigured: await cloudflareConfigured(),
    dns: await readDns(schoolId),
  });
}
export const GET = tenantRoute(GET_impl);

async function POST_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const auth = await opsAuth(req, schoolId, "POST", { perms: ["settings.manage"] });
  if (!auth.ok) return auth.res;
  const school = await db.school.findUnique({ where: { id: schoolId }, select: { id: true, subdomain: true } });
  if (!school) return NextResponse.json({ error: "School not found" }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? "");

  if (action === "set") {
    const slug = normalizeSlug(String(body.slug ?? ""));
    // database-per-tenant: this school's own DB cannot see other schools, so
    // uniqueness is platform-wide — the control plane owns every slug (the
    // demo tenant's slug included), plus this DB's own rows for completeness.
    const st = await resolveSessionTenant(req).catch(() => null);
    const clash = await control.tenant.findFirst({
      where: { slug, ...(st?.tenant.id ? { id: { not: st.tenant.id } } : {}) },
      select: { id: true },
    });
    const problem = slugProblem(slug)
      ?? (clash ? "That name is taken by another school" : null)
      ?? ((await db.school.findUnique({ where: { subdomain: slug } })) && school.subdomain !== slug ? "That name is taken by another school" : null);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    // release the previous DNS record when renaming
    if (school.subdomain && school.subdomain !== slug) await deleteSubdomainRecord(school.subdomain).catch(() => null);
    await db.school.update({ where: { id: schoolId }, data: { subdomain: slug } });
    const dns = await createSubdomainRecord(slug);
    const status = { slug, status: dns.ok ? "active" : dns.pending ? "pending" : "error", fullDomain: dns.fullDomain ?? null, error: dns.error ?? null, lastAttemptAt: new Date().toISOString() };
    await writeDns(schoolId, status);
    return NextResponse.json({ ok: true, subdomain: slug, dns: status });
  }

  if (action === "retry") {
    if (!school.subdomain) return NextResponse.json({ error: "No subdomain set" }, { status: 400 });
    const dns = await createSubdomainRecord(school.subdomain);
    const status = { slug: school.subdomain, status: dns.ok ? "active" : dns.pending ? "pending" : "error", fullDomain: dns.fullDomain ?? null, error: dns.error ?? null, lastAttemptAt: new Date().toISOString() };
    await writeDns(schoolId, status);
    return NextResponse.json({ ok: dns.ok, dns: status });
  }

  if (action === "release") {
    if (school.subdomain) await deleteSubdomainRecord(school.subdomain).catch(() => null);
    await db.school.update({ where: { id: schoolId }, data: { subdomain: null } });
    await db.schoolSetting.deleteMany({ where: { schoolId, key: "subdomain.dns" } });
    return NextResponse.json({ ok: true, subdomain: null });
  }

  return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
}
export const POST = tenantRoute(POST_impl);
