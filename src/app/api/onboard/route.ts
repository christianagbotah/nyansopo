import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { mintSessionToken, SESSION_COOKIE, SESSION_TTL_S } from "@/lib/session-token";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { effectivePermissions } from "@/lib/rbac";
import { normalizeSlug, slugProblem, createSubdomainRecord, fullSubdomain, cloudflareSettings } from "@/lib/cloudflare";

/* ── Wave 91 · Self-service onboarding — no payment required upfront ──────
 * A proprietor signs up from the landing page: picks a package (plan), creates
 * the account + school, and lands inside a full-featured TRIAL (plan's trial
 * days). When the trial elapses without payment, write operations are
 * restricted (opsAuth returns 402) until the subscription is renewed — the
 * school is never deleted and always keeps read access.
 *
 * Created in one transaction-shaped flow:
 *   SchoolGroup (single-school group) → School → User (GROUP_OWNER)
 *   → SaasSubscription (TRIALING, chosen plan)
 *   → AcademicYear + 3 GES-calendar Terms (current term flagged)
 *   → SchoolSetting onboard flag → session cookie minted (auto-login).
 * ──────────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

const GH_REGIONS = [
  "Greater Accra", "Ashanti", "Eastern", "Central", "Western", "Western North", "Volta", "Oti",
  "Northern", "Savannah", "North East", "Upper East", "Upper West", "Bono", "Bono East", "Ahafo",
];

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 10);
}

/** GES calendar year + 3 terms around "now". */
function gesCalendar(now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth(); // 0-based
  const startYear = m >= 8 ? y : y - 1; // academic year starts in September
  const name = `${startYear}/${String(startYear + 1).slice(2)}`;
  const terms = [
    { name: "First Term", sequence: 1, startsAt: `${startYear}-09-01`, endsAt: `${startYear}-12-15` },
    { name: "Second Term", sequence: 2, startsAt: `${startYear + 1}-01-05`, endsAt: `${startYear + 1}-03-26` },
    { name: "Third Term", sequence: 3, startsAt: `${startYear + 1}-04-13`, endsAt: `${startYear + 1}-07-15` },
  ];
  const nowT = now.getTime();
  const current = terms.find((t) => nowT >= new Date(t.startsAt).getTime() && nowT <= new Date(t.endsAt).getTime());
  return {
    yearName: name,
    startsAt: new Date(`${startYear}-09-01`),
    endsAt: new Date(`${startYear + 1}-08-31`),
    terms: terms.map((t) => ({ ...t, isCurrent: t === current })),
  };
}

export async function POST(req: NextRequest) {
  const ip = clientIp(req);
  const rl = rateLimit(`onboard:${ip}`, 5, 60 * 60 * 1000); // 5 signups/hour/IP
  if (!rl.ok) return NextResponse.json({ error: "Too many signups from this network. Try again later." }, { status: 429 });

  const body = await req.json().catch(() => ({}));
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const fullName = String(body.fullName ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const schoolName = String(body.schoolName ?? "").trim();
  const town = String(body.town ?? "").trim();
  const region = GH_REGIONS.includes(String(body.region)) ? String(body.region) : "Greater Accra";
  const planId = String(body.planId ?? "");
  const subdomain = normalizeSlug(String(body.subdomain ?? ""));

  const problems: string[] = [];
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) problems.push("A valid email is required");
  if (password.length < 8) problems.push("Password must be at least 8 characters");
  if (fullName.length < 3) problems.push("Your full name is required");
  if (schoolName.length < 3) problems.push("School name is required");
  if (!planId) problems.push("Choose a package");
  if (subdomain) {
    const p = slugProblem(subdomain);
    if (p) problems.push(`Web address: ${p}`);
    else if (await db.school.findUnique({ where: { subdomain } })) problems.push("Web address: that name is taken");
  }
  if (problems.length) return NextResponse.json({ error: problems.join(". ") }, { status: 400 });

  const plan = await db.saasPlan.findFirst({ where: { id: planId, active: true } });
  if (!plan) return NextResponse.json({ error: "That package is not available" }, { status: 400 });

  if (await db.user.findUnique({ where: { email } }))
    return NextResponse.json({ error: "An account with this email already exists — sign in instead" }, { status: 409 });

  // unique school code from the name
  let base = slugify(schoolName).slice(0, 6).toUpperCase() || "SCH";
  let code = base;
  for (let i = 1; i < 100 && (await db.school.findUnique({ where: { code } })); i++) code = `${base}${i}`;

  const cal = gesCalendar();
  // every school hangs off an association node; fresh deployments without
  // seed nodes get a neutral "Independent Schools" node so signup never fails
  let assocNode = await db.associationNode.findFirst({ where: { level: "NATIONAL" } }) ?? (await db.associationNode.findFirst());
  if (!assocNode) {
    assocNode = await db.associationNode.create({
      data: { code: "IND", name: "Independent Schools", level: "NATIONAL", region: "National" },
    });
  }
  const group = await db.schoolGroup.create({
    data: { name: `${schoolName} Group`, proprietorName: fullName, contactPhone: phone || null, contactEmail: email },
  });
  const school = await db.school.create({
    data: {
      name: schoolName, code, curriculum: "GES", category: "MID_TIER",
      associationNodeId: assocNode.id,
      groupId: group.id, isBranchMain: true,
      region, district: town || region, town: town || region,
      phone: phone || null, email,
      nasiaStatus: "PENDING", gnacopsStatus: "PENDING", establishedYear: new Date().getFullYear(),
    },
  });
  // wave 92 — reserve the tenant web address + create the Cloudflare DNS
  // record (best-effort: without Cloudflare keys the name stays reserved and
  // the setup wizard shows "DNS pending" until the operator adds keys).
  let dns: { ok: boolean; pending?: boolean; fullDomain?: string; error?: string } | null = null;
  if (subdomain) {
    await db.school.update({ where: { id: school.id }, data: { subdomain } });
    dns = await createSubdomainRecord(subdomain);
    const s = await cloudflareSettings();
    await db.schoolSetting.create({
      data: {
        schoolId: school.id, key: "subdomain.dns",
        value: JSON.stringify({ slug: subdomain, status: dns.ok ? "active" : dns.pending ? "pending" : "error", fullDomain: dns.fullDomain ?? (s && s.zoneName ? fullSubdomain(subdomain, s) : null), error: dns.error ?? null, lastAttemptAt: new Date().toISOString() }),
      },
    }).catch(() => null);
  }
  const owner = await db.user.create({
    data: {
      email, password: await hashPassword(password), fullName, phone: phone || null,
      role: "GROUP_OWNER", title: "Proprietor", schoolGroupId: group.id,
    },
  });
  const now = new Date();
  await db.saasSubscription.create({
    data: {
      schoolId: school.id, planId: plan.id, status: "TRIALING",
      currentPeriodStart: now, currentPeriodEnd: new Date(now.getTime() + plan.trialDays * 864e5),
      note: `Self-service signup — ${plan.name} trial`,
    },
  });
  const year = await db.academicYear.create({
    data: { schoolId: school.id, name: cal.yearName, isCurrent: true, startsAt: cal.startsAt, endsAt: cal.endsAt },
  });
  for (const t of cal.terms) {
    await db.term.create({
      data: { academicYearId: year.id, name: t.name, sequence: t.sequence, startsAt: new Date(t.startsAt), endsAt: new Date(t.endsAt), isCurrent: t.isCurrent },
    });
  }
  await db.schoolSetting.create({
    data: { schoolId: school.id, key: "onboard.done", value: "false" },
  }).catch(() => null); // KV row optional; absence also means "not done"

  // auto-login: mint the same signed cookie the login route sets
  const res = NextResponse.json({
    user: {
      id: owner.id, email: owner.email, fullName: owner.fullName, phone: owner.phone,
      role: owner.role, title: owner.title, associationNodeId: null,
      schoolGroupId: group.id, schoolId: null,
      permissions: effectivePermissions(owner.role, null, null),
      landingModule: "setup",
    },
    schoolId: school.id,
    subdomain: subdomain || null,
    dns,
  });
  res.cookies.set(SESSION_COOKIE, mintSessionToken(owner.id), {
    httpOnly: true, sameSite: "lax", secure: req.nextUrl.protocol === "https:", path: "/",
    maxAge: SESSION_TTL_S,
  });
  return res;
}
