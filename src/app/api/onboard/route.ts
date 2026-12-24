import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db, mainClient } from "@/lib/db";
import { control } from "@/lib/control";
import { provisionTenant, enterTenantSession } from "@/lib/tenant";
import { mintSessionToken, SESSION_COOKIE, SESSION_TTL_S } from "@/lib/session-token";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { effectivePermissions } from "@/lib/rbac";
import { parseJsonBody } from "@/lib/api-helpers";

/* ── Wave 91 · Self-service onboarding — no payment required upfront ──────
 * Wave 111 · the signup now provisions a DEDICATED DATABASE for the school
 * (nyansapo_t_<slug>, cloned from the maintained template) instead of rows in
 * the shared database. One request, one school, one database:
 *
 *   control plane: Tenant (TRIALING, chosen plan) + UserIndex (email routing)
 *   school database: SchoolGroup → School → User (GROUP_OWNER)
 *                    → mirrored plan + SaasSubscription (TRIALING)
 *                    → AcademicYear + 3 GES-calendar Terms
 *                    → SchoolSetting onboard flag
 *
 * The trial runs to the END of the current GES term ("test it for a term
 * before subscription takes effect"); when it elapses the wave-91 soft
 * enforcement applies — writes 402, reads stay open, nothing is deleted.
 * ──────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

const GH_REGIONS = [
  "Greater Accra", "Ashanti", "Eastern", "Central", "Western", "Western North", "Volta", "Oti",
  "Northern", "Savannah", "North East", "Upper East", "Upper West", "Bono", "Bono East", "Ahafo",
];

// Subdomains become Cloudflare DNS records — only DNS-safe, non-reserved
// names may pass, otherwise a bad request could pollute the zone.
const SUBDOMAIN_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const RESERVED_SUBDOMAINS = new Set([
  "www", "app", "admin", "api", "mail", "ftp", "blog", "shop", "support",
  "nyansapo", "control", "platform", "demo", "status", "dev", "staging", "test",
]);

const OnboardBody = z.object({
  email: z
    .string()
    .transform((s) => s.trim().toLowerCase())
    .refine((v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), { message: "A valid email is required" }),
  password: z.string().refine((v) => v.length >= 8, { message: "Password must be at least 8 characters" }),
  fullName: z
    .string()
    .transform((s) => s.trim())
    .refine((v) => v.length >= 3, { message: "Your full name is required" }),
  phone: z.string().catch("").transform((s) => s.trim()),
  schoolName: z
    .string()
    .transform((s) => s.trim())
    .refine((v) => v.length >= 3, { message: "School name is required" }),
  town: z.string().catch("").transform((s) => s.trim()),
  region: z
    .string()
    .catch("Greater Accra")
    .transform((s) => (GH_REGIONS.includes(s) ? s : "Greater Accra")),
  planId: z.string().refine((v) => v.length > 0, { message: "Choose a package" }),
  subdomain: z
    .string()
    .catch("")
    .transform((s) => s.trim().toLowerCase() || undefined)
    .refine((v) => v === undefined || SUBDOMAIN_RE.test(v), { message: "Subdomain can only use lowercase letters, numbers and dashes" })
    .refine((v) => v === undefined || !RESERVED_SUBDOMAINS.has(v), { message: "That subdomain is reserved — choose another" }),
});

export async function POST(req: NextRequest) {
  const ip = clientIp(req);
  const rl = rateLimit(`onboard:${ip}`, 5, 60 * 60 * 1000); // 5 signups/hour/IP
  if (!rl.ok) return NextResponse.json({ error: "Too many signups from this network. Try again later." }, { status: 429 });

  const parsed = await parseJsonBody(req, OnboardBody);
  if (!parsed.ok) return parsed.res;
  const { email, password, fullName, phone, schoolName, town, region, planId, subdomain } = parsed.data;

  const plan = await control.plan.findUnique({ where: { id: planId } });
  if (!plan || !plan.active) return NextResponse.json({ error: "That package is not available" }, { status: 400 });

  // one email = one school account, across the whole platform
  const [indexHit, mainHit] = await Promise.all([
    control.userIndex.findUnique({ where: { email } }),
    mainClient.user.findUnique({ where: { email }, select: { id: true } }).catch(() => null),
  ]);
  if (indexHit || mainHit) {
    return NextResponse.json({ error: "An account with this email already exists — sign in instead" }, { status: 409 });
  }

  // A requested web address is platform-wide unique — the control plane's
  // slug registry already holds every provisioned tenant (and the demo
  // tenant), so a clash here can never produce a clean signup.
  if (subdomain) {
    const slugClash = await control.tenant.findUnique({ where: { slug: subdomain } });
    if (slugClash) {
      return NextResponse.json({ error: "That web address is already taken — choose another" }, { status: 409 });
    }
  }

  try {
    const prov = await provisionTenant({
      schoolName, town, region, fullName, email, phone, password, subdomain, planId,
    });

    // auto-login: mint the same signed cookie the login route sets — with the
    // tenant claim so every request routes to the school's own database
    const res = NextResponse.json({
      user: {
        id: prov.userId, email, fullName, phone: phone || null,
        role: "GROUP_OWNER", title: "Proprietor", associationNodeId: null,
        schoolGroupId: prov.groupId, schoolId: null,
        permissions: effectivePermissions("GROUP_OWNER", null, null),
        landingModule: "setup",
      },
      schoolId: prov.schoolId,
      subdomain: subdomain ? prov.slug : null,
      dns: prov.dns,
      trial: { planCode: plan.code, endsAt: prov.trialEnd },
    });
    res.cookies.set(SESSION_COOKIE, mintSessionToken(prov.userId, prov.tenantId), {
      httpOnly: true, sameSite: "lax", secure: req.nextUrl.protocol === "https:", path: "/",
      maxAge: SESSION_TTL_S,
    });
    return res;
  } catch (err) {
    const msg = String((err as Error)?.message ?? err);
    // runPrisma in lib/tenant.ts names the failing database in its message;
    // a template/schema failure is transient (first-boot warm-up), anything
    // else is an unexpected 500.
    if (msg.includes("nyansapo_template")) {
      return NextResponse.json({ error: "Provisioning is warming up — try again in a minute" }, { status: 503 });
    }
    return NextResponse.json({ error: "Could not create your school's workspace. Try again." }, { status: 500 });
  }
}
