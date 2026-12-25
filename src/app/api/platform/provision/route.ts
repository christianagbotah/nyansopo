import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { mainClient } from "@/lib/db";
import { control } from "@/lib/control";
import { provisionTenant } from "@/lib/tenant";
import { cloudflareSettings } from "@/lib/cloudflare";
import { audit } from "@/lib/audit";
import { platformAuth } from "@/lib/platform-auth";
import { parseJsonBody } from "@/lib/api-helpers";
import { randomBytes } from "node:crypto";

/* ── Wave 145 · Operator-driven provisioning ──────────────────────────────
 * The self-service signup wizard provisions tenants on its own; this is the
 * OPERATOR's path — the platform team sets a school up by hand (phone-call
 * onboarding, migration projects, association deals) from the console.
 *
 * Same provisioning engine as signup (dedicated database cloned from the
 * template, control rows, UserIndex routing, optional Cloudflare DNS), but:
 *   · the plan is chosen by CODE (the operator sees the catalogue),
 *   · the password is generated server-side when the operator doesn't set
 *     one, and is returned ONCE so it can be shared with the school.
 * SYSTEM_ADMIN only; every provision lands in the platform audit trail.
 * ──────────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

const GH_REGIONS = [
  "Greater Accra", "Ashanti", "Eastern", "Central", "Western", "Western North", "Volta", "Oti",
  "Northern", "Savannah", "North East", "Upper East", "Upper West", "Bono", "Bono East", "Ahafo",
];

const SUBDOMAIN_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const RESERVED_SUBDOMAINS = new Set([
  "www", "app", "admin", "api", "mail", "ftp", "blog", "shop", "support",
  "nyansapo", "control", "platform", "demo", "status", "dev", "staging", "test",
]);

const ProvisionBody = z.object({
  action: z.literal("tenant.provision"),
  schoolName: z.string().trim().min(3, "School name is required"),
  subdomain: z
    .string()
    .trim()
    .toLowerCase()
    .catch("")
    .refine((v) => v === "" || SUBDOMAIN_RE.test(v), { message: "Web address can only use lowercase letters, numbers and dashes" })
    .refine((v) => v === "" || !RESERVED_SUBDOMAINS.has(v), { message: "That web address is reserved — choose another" })
    .transform((v) => v || undefined),
  adminName: z.string().trim().min(3, "Administrator name is required"),
  adminEmail: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), { message: "A valid administrator email is required" }),
  adminPhone: z.string().trim().max(24).catch(""),
  town: z.string().trim().max(60).catch(""),
  region: z.string().trim().catch("Greater Accra").transform((v) => (GH_REGIONS.includes(v) ? v : "Greater Accra")),
  planCode: z.string().trim().min(1, "Choose a package"),
  password: z.string().min(8, "A set password must be at least 8 characters").max(72).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await platformAuth(req);
  if (!auth.ok) return auth.res;
  if (auth.user.role !== "SYSTEM_ADMIN")
    return NextResponse.json({ error: "Platform operator access only" }, { status: 403 });

  const parsed = await parseJsonBody(req, ProvisionBody);
  if (!parsed.ok) return parsed.res;
  const { schoolName, subdomain, adminName, adminEmail, adminPhone, town, region, planCode } = parsed.data;

  const plan = await control.plan.findUnique({ where: { code: planCode } });
  if (!plan || !plan.active)
    return NextResponse.json({ error: "That package is not available" }, { status: 404 });

  // one email = one account, platform-wide
  const [indexHit, mainHit] = await Promise.all([
    control.userIndex.findUnique({ where: { email: adminEmail } }),
    mainClient.user.findUnique({ where: { email: adminEmail }, select: { id: true } }).catch(() => null),
  ]);
  if (indexHit || mainHit)
    return NextResponse.json({ error: "An account with this email already exists on the platform" }, { status: 409 });

  if (subdomain) {
    const slugClash = await control.tenant.findUnique({ where: { slug: subdomain } });
    if (slugClash)
      return NextResponse.json({ error: "That web address is already taken — choose another" }, { status: 409 });
  }

  // generate a one-time credential the operator hands over to the school
  const generated = !parsed.data.password;
  const password = parsed.data.password ?? `Np-${randomBytes(6).toString("base64url")}!9`;

  try {
    const prov = await provisionTenant({
      schoolName, town, region,
      fullName: adminName, email: adminEmail, phone: adminPhone,
      password, subdomain, planId: plan.id,
    });
    await audit({
      schoolId: "",
      actor: { id: auth.user.id, fullName: auth.user.fullName, role: auth.user.role },
      action: "PROVISION",
      entityType: "tenant",
      entityId: prov.tenantId,
      entityLabel: `${schoolName} (${prov.slug})`,
      summary: `Provisioned ${schoolName} on ${plan.name} — database ${prov.dbName}`,
      req,
    });
    const cf = await cloudflareSettings().catch(() => null);
    const domainTemplate = cf && cf.zoneName ? `${cf.suffix}.${cf.zoneName}` : null;
    return NextResponse.json({
      tenant: { id: prov.tenantId, slug: prov.slug, name: schoolName, dbName: prov.dbName },
      plan: { code: plan.code, name: plan.name },
      credentials: { email: adminEmail, password, generated },
      domain: domainTemplate ? `${prov.slug}${domainTemplate}` : null,
      dns: prov.dns,
      trialEnd: prov.trialEnd,
    });
  } catch (err) {
    const msg = String((err as Error)?.message ?? err);
    if (msg.includes("nyansapo_template")) {
      return NextResponse.json({ error: "Provisioning is warming up — try again in a minute" }, { status: 503 });
    }
    if (msg.includes("PLAN_UNAVAILABLE")) {
      return NextResponse.json({ error: "That package is not available" }, { status: 404 });
    }
    console.error("[provision] operator provisioning failed", msg);
    return NextResponse.json({ error: "Could not create the school's workspace. Try again." }, { status: 500 });
  }
}
