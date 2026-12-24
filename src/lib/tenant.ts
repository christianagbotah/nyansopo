import { PrismaClient } from "@prisma/client";
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { mainClient } from "@/lib/db";
import { control, parsePlan } from "@/lib/control";
import { enterRequestTenant, type TenantContext } from "@/lib/tenant-als";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session-token";
import { hashPassword } from "@/lib/password";
import { createSubdomainRecord, fullSubdomain, cloudflareSettings } from "@/lib/cloudflare";

/* ── Wave 111 · Database-per-school tenancy runtime ──────────────────────
 * The platform's promise: every customer school lives in its OWN PostgreSQL
 * database (nyansapo_t_<slug>), cloned in one statement from the maintained
 * nyansapo_template database — instant provisioning, blast-radius isolation,
 * per-school backups, clean off-boarding.
 *
 * Request routing: a signed session carries the tenant id; getUser() calls
 * enterTenantSession() which puts the school's PrismaClient into the request's
 * AsyncLocalStorage — lib/db.ts's `db` proxy then routes every model call in
 * that request to the school's own database. The platform demo (dbName =
 * "nyansapo") reuses the main client, so demo sessions behave exactly as they
 * always have.
 *
 * Provisioning seeds a working baseline inside the new database (school +
 * proprietor + GES academic calendar + mirrored plan row for the wave-90
 * billing engine) and registers Tenant + UserIndex rows in the control plane.
 * ──────────────────────────────────────────────────────────────────── */

export const MAIN_DB_NAME = "nyansapo";
const TEMPLATE_DB_NAME = "nyansapo_template";
const PG_URL_BASE = process.env.PG_URL_BASE ?? "postgresql://nyansapo@127.0.0.1:5433";
const MAX_TENANT_CLIENTS = 16;

export type TenantRow = {
  id: string; slug: string; name: string; dbName: string; kind: string;
  status: string; planCode: string; adminName: string; adminEmail: string;
  adminPhone: string | null; town: string | null; region: string | null;
  trialStart: Date | null; trialEnd: Date | null;
};

export function tenantDbUrl(dbName: string, forClient = true) {
  // connection_limit keeps the sandbox-sized Postgres healthy when many
  // tenant clients exist (each PrismaClient owns its own pool)
  return `${PG_URL_BASE}/${dbName}?schema=public${forClient ? "&connection_limit=3" : ""}`;
}

export function tenantDbName(slug: string) {
  return `nyansapo_t_${slug}`;
}

export function slugifySchool(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 20);
}

/* ── tenant client pool (LRU) ──────────────────────────────────────────── */
const clientPool = new Map<string, { client: PrismaClient; at: number }>();

export function getTenantClient(dbName: string): PrismaClient {
  const hit = clientPool.get(dbName);
  if (hit) {
    hit.at = Date.now();
    return hit.client;
  }
  const client = new PrismaClient({
    datasources: { db: { url: tenantDbUrl(dbName) } },
    log: ["error", "warn"],
  });
  clientPool.set(dbName, { client, at: Date.now() });
  if (clientPool.size > MAX_TENANT_CLIENTS) {
    let oldest: string | null = null;
    let oldestAt = Infinity;
    for (const [name, v] of clientPool) {
      if (v.at < oldestAt && name !== dbName) {
        oldest = name;
        oldestAt = v.at;
      }
    }
    if (oldest) {
      clientPool.get(oldest)?.client.$disconnect().catch(() => null);
      clientPool.delete(oldest);
    }
  }
  return client;
}

/* ── template database ─────────────────────────────────────────────────── */
let templateLock: Promise<void> | null = null;

/** Make sure nyansapo_template exists, carries the current schema, and holds
 *  the SaaS plan rows the wave-90 billing engine reads in every tenant DB.
 *  Serialized: CREATE DATABASE ... TEMPLATE fails if a push is still writing. */
export function ensureTemplateDb(): Promise<void> {
  templateLock ??= ensureTemplateDbInner().finally(() => {
    templateLock = null;
  });
  return templateLock;
}

const BASELINE_MIGRATION = "20261213000000_init";

/** Resolve the prisma CLI even outside a full checkout: prefer roots that
 * carry BOTH node_modules/.bin/prisma and prisma/migrations — the cwd first
 * (dev checkout, docker standalone with bundled tooling), then its parents:
 * the standalone production server chdirs into .next/standalone, a
 * schema-only tree that sits two levels inside the full deployment checkout
 * (VPS layout). Bare "prisma" is the last resort (global install). */
function resolvePrismaRoot(): string {
  const roots: string[] = [];
  let cur = process.cwd();
  for (let i = 0; i < 5; i++) {
    roots.push(cur);
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  for (const r of roots) {
    if (fs.existsSync(path.join(r, "node_modules", ".bin", "prisma")) && hasMigrations(r)) return r;
  }
  for (const r of roots) {
    if (hasMigrations(r)) return r; // migrations without a local CLI — PATH must serve it
  }
  return process.cwd();
}

function prismaBin(root: string): string {
  const local = path.join(root, "node_modules", ".bin", "prisma");
  if (fs.existsSync(local)) return local;
  return "prisma";
}

function hasMigrations(root: string): boolean {
  try {
    const dir = path.join(root, "prisma", "migrations");
    return (
      fs.existsSync(dir) &&
      fs.readdirSync(dir).some((d) => /^\d{14}_/.test(d) && fs.statSync(path.join(dir, d)).isDirectory())
    );
  } catch {
    return false;
  }
}

/** All migration directory names shipped with this deployment, in apply order. */
function shippedMigrations(root: string): string[] {
  const dir = path.join(root, "prisma", "migrations");
  try {
    return fs
      .readdirSync(dir)
      .filter((d) => /^\d{14}_/.test(d) && fs.statSync(path.join(dir, d)).isDirectory())
      .sort();
  } catch {
    return [BASELINE_MIGRATION];
  }
}

/** Run a prisma CLI command against one database. Resolves with stderr tail
 *  on failure so callers can raise actionable errors. */
function runPrisma(root: string, dbName: string, args: string[]): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    execFile(
      prismaBin(root),
      args,
      {
        cwd: root,
        env: { ...process.env, DATABASE_URL: tenantDbUrl(dbName, false) },
        timeout: 180_000,
      },
      (err, _stdout, stderr) => {
        if (err) reject(new Error(`prisma ${args[0]} ${args[1] ?? ""} failed on ${dbName}: ${String(stderr).slice(-400)}`));
        else resolve();
      }
    );
  });
}

/** Bring one database's schema up to the migration baseline.
 *  · Fresh DB (no tables)            → `migrate deploy` applies everything.
 *  · Pre-migration DB (tables exist but no _prisma_migrations bookkeeping —
 *    every database created before the baseline) → mark the baseline
 *    applied (it IS the schema that was pushed), then `migrate deploy`
 *    forward from there.
 *  · Fully migrated DB               → `migrate deploy` is a fast no-op.
 *  Falls back to `db push` only when no migration folder ships with the
 *  deployment (older artifacts). */
async function migrateDbUpToDate(root: string, dbName: string): Promise<void> {
  if (!hasMigrations(root)) {
    await runPrisma(root, dbName, ["db", "push", "--skip-generate", "--accept-data-loss"]);
    return;
  }
  let hasTables = false;
  let hasHistory = false;
  try {
    const probe = new PrismaClient({
      datasources: { db: { url: tenantDbUrl(dbName, false) } },
      log: ["error"],
    });
    const history = (await probe.$queryRaw<{ c: bigint }[]>`SELECT COUNT(*) AS c FROM information_schema.tables WHERE table_schema = 'public' AND table_name = '_prisma_migrations'`);
    const tables = (await probe.$queryRaw<{ c: bigint }[]>`SELECT COUNT(*) AS c FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'School'`);
    hasHistory = Number(history[0]?.c ?? 0) > 0;
    hasTables = Number(tables[0]?.c ?? 0) > 0;
    await probe.$disconnect();
  } catch {
    // cannot probe — treat as fresh; deploy will error loudly if the schema conflicts
  }
  if (hasTables && !hasHistory) {
    // A tables-but-no-history database was built (or restored) by `db push` —
    // and a push always materializes the HEAD schema this artifact ships, so
    // EVERY shipped migration is already in effect. Mark the full set applied;
    // baselining only the init migration replays post-baseline migrations that
    // already exist and fails ("column \"failedLogins\" of relation \"User\"
    // already exists" — first caught by the pilot onboarding CLI, 2026-12-24).
    // `migrate deploy` afterwards is a fast no-op. Physical snapshots keep
    // their _prisma_migrations history and take the fast-forward path above;
    // only a restored OLD db-push snapshot needs manual reconciliation.
    for (const name of shippedMigrations(root)) {
      await runPrisma(root, dbName, ["migrate", "resolve", "--applied", name]);
    }
  }
  await runPrisma(root, dbName, ["migrate", "deploy"]);
}

async function ensureTemplateDbInner(): Promise<void> {
  const exists = await mainClient.$queryRaw<{ datname: string }[]>`SELECT datname FROM pg_database WHERE datname = ${TEMPLATE_DB_NAME}`;
  const root = resolvePrismaRoot();
  if (exists.length) {
    // Pre-existing template (created by an older build, or restored from a
    // snapshot): reconcile its migration bookkeeping, then deploy forward.
    await migrateDbUpToDate(root, TEMPLATE_DB_NAME);
    return;
  }

  await mainClient.$executeRawUnsafe(`CREATE DATABASE "${TEMPLATE_DB_NAME}"`);
  await migrateDbUpToDate(root, TEMPLATE_DB_NAME);
}

/** GES calendar year + 3 terms around "now" (moved from the onboard route so
 *  provisioning and signup share one calendar). */
export function gesCalendar(now = new Date()) {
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

/** The trial a school gets when it signs up mid-term: it runs to the END of
 *  the CURRENT GES term — "test it for a term before you pay" — falling back
 *  to the plan's day count during the August vacation. */
export function trialEndForPlan(planTrialDays: number, now = new Date()): Date {
  const cal = gesCalendar(now);
  const current = cal.terms.find((t) => t.isCurrent);
  if (current) return new Date(current.endsAt);
  return new Date(now.getTime() + planTrialDays * 864e5);
}

/* ── session plumbing ──────────────────────────────────────────────────── */

/** Build the request tenancy context for a control-plane tenant row and enter
 *  it: from here on, `db` in this request operates on the school's database
 *  (the demo tenant transparently reuses the main client). */
export function enterTenantSession(t: TenantRow): TenantContext {
  const ctx: TenantContext = {
    tenant: {
      id: t.id, slug: t.slug, name: t.name, dbName: t.dbName,
      kind: t.kind, status: t.status, planCode: t.planCode,
    },
    client: t.dbName === MAIN_DB_NAME ? mainClient : getTenantClient(t.dbName),
  };
  enterRequestTenant(ctx);
  return ctx;
}

/** Login routing: whose database holds this account? Null → main database. */
export async function resolveTenantByEmail(email: string) {
  const idx = await control.userIndex.findUnique({
    where: { email },
    include: { tenant: true },
  });
  if (!idx?.tenant) return null;
  return { tenant: idx.tenant as unknown as TenantRow, userId: idx.userId };
}

/* ── wave 111 · value-based session resolution ───────────────────────────
 * Next.js restores the route handler's captured async context at the
 * getUser→handler boundary (verified by a live probe: ALS *and* React-cache
 * writes made inside a callee that awaits Prisma vanish on return — while
 * plain values cross untouched). Ambient tenancy is therefore unusable
 * inside route handlers; anything that must know the tenant resolves it as
 * an explicit VALUE through this helper. Wave 112 threads it through the
 * module routes (`const tdb = await dbFor(req)`); wave 111 uses it where the
 * session payload itself needs the plan (context route).
 * ──────────────────────────────────────────────────────────────────── */

export type SessionTenant = { tenant: TenantRow; client: PrismaClient };

export async function resolveSessionTenant(req: NextRequestLike): Promise<SessionTenant | null> {
  const claims = verifySessionToken(req.cookies?.get(SESSION_COOKIE)?.value);
  if (!claims?.tenantId) return null;
  const tenantRow = await control.tenant.findUnique({ where: { id: claims.tenantId } });
  if (!tenantRow || tenantRow.status === "SUSPENDED") return null;
  const row = tenantRow as unknown as TenantRow;
  return { tenant: row, client: row.dbName === MAIN_DB_NAME ? mainClient : getTenantClient(row.dbName) };
}

/** The database client a request should run against, as an explicit value:
 *  the tenant's own PrismaClient for customer-school sessions, the main
 *  client otherwise. THE wave-112 primitive for module routes. */
export async function dbFor(req: NextRequestLike): Promise<PrismaClient> {
  return (await resolveSessionTenant(req))?.client ?? mainClient;
}

type NextRequestLike = { cookies?: { get(name: string): { value: string } | undefined } };

/** The plan a tenant sits on (control plane is the source of truth). */
export async function planForTenant(planCode: string) {
  const p = await control.plan.findUnique({ where: { code: planCode } });
  return p ? parsePlan(p) : null;
}

/* ── provisioning ──────────────────────────────────────────────────────── */

export type ProvisionInput = {
  schoolName: string;
  town: string;
  region: string;
  fullName: string;
  email: string;
  phone: string;
  password: string;
  subdomain?: string;
  planId: string;
};

export type ProvisionResult = {
  tenantId: string;
  slug: string;
  dbName: string;
  userId: string;
  schoolId: string;
  groupId: string;
  trialEnd: Date;
  dns: { ok: boolean; pending?: boolean; fullDomain?: string; error?: string } | null;
};

export async function provisionTenant(input: ProvisionInput): Promise<ProvisionResult> {
  const plan = await control.plan.findUnique({ where: { id: input.planId } });
  if (!plan || !plan.active) throw new Error("PLAN_UNAVAILABLE");
  const planLite = parsePlan(plan);

  // web address (the proprietor's pick) doubles as the database slug
  let slug = input.subdomain?.trim() || slugifySchool(input.schoolName);
  if (!/^[a-z0-9]{3,20}$/.test(slug)) slug = slugifySchool(input.schoolName) || "school";
  for (let i = 1; i < 100; i++) {
    const candidate = i === 1 ? slug : `${slug}${i}`;
    if (!(await control.tenant.findUnique({ where: { slug: candidate } }))) {
      slug = candidate;
      break;
    }
  }
  const dbName = tenantDbName(slug);
  const trialEnd = trialEndForPlan(planLite.trialDays);
  const now = new Date();

  await ensureTemplateDb();
  // slug charset is enforced above — identifier-safe to inline
  await mainClient.$executeRawUnsafe(`CREATE DATABASE "${dbName}" TEMPLATE "${TEMPLATE_DB_NAME}"`);

  const tdb = getTenantClient(dbName);

  // fresh databases start empty: the independent-schools node always exists
  const assocNode = await tdb.associationNode.create({
    data: { code: "IND", name: "Independent Schools", level: "NATIONAL", region: "National" },
  });
  const group = await tdb.schoolGroup.create({
    data: { name: `${input.schoolName} Group`, proprietorName: input.fullName, contactPhone: input.phone || null, contactEmail: input.email },
  });
  const school = await tdb.school.create({
    data: {
      name: input.schoolName, code: slug.slice(0, 6).toUpperCase(), curriculum: "GES", category: "MID_TIER",
      associationNodeId: assocNode.id,
      groupId: group.id, isBranchMain: true,
      region: input.region, district: input.town || input.region, town: input.town || input.region,
      phone: input.phone || null, email: input.email,
      nasiaStatus: "PENDING", gnacopsStatus: "PENDING", establishedYear: now.getFullYear(),
    },
  });
  const owner = await tdb.user.create({
    data: {
      email: input.email, password: await hashPassword(input.password), fullName: input.fullName,
      phone: input.phone || null, role: "GROUP_OWNER", title: "Proprietor", schoolGroupId: group.id,
    },
  });

  // mirror the control-plane plan into the tenant DB — the wave-90 billing
  // engine (banner, invoices, 402 enforcement) reads plans locally
  const mirrored = await tdb.saasPlan.upsert({
    where: { code: planLite.code },
    update: {
      name: planLite.name, description: planLite.description,
      pricePerStudentPerTermCents: planLite.pricePerStudentPerTermCents,
      trialDays: planLite.trialDays, maxStudents: planLite.maxStudents,
      features: JSON.stringify(planLite.features), active: true,
    },
    create: {
      code: planLite.code, name: planLite.name, description: planLite.description,
      pricePerStudentPerTermCents: planLite.pricePerStudentPerTermCents,
      trialDays: planLite.trialDays, maxStudents: planLite.maxStudents,
      features: JSON.stringify(planLite.features), sortOrder: plan.code === "starter" ? 0 : plan.code === "growth" ? 1 : 2,
    },
  });
  await tdb.saasSubscription.create({
    data: {
      schoolId: school.id, planId: mirrored.id, status: "TRIALING",
      currentPeriodStart: now, currentPeriodEnd: trialEnd,
      note: `Self-service signup — ${planLite.name} trial (to term end)`,
    },
  });

  const cal = gesCalendar(now);
  const year = await tdb.academicYear.create({
    data: { schoolId: school.id, name: cal.yearName, isCurrent: true, startsAt: cal.startsAt, endsAt: cal.endsAt },
  });
  for (const t of cal.terms) {
    await tdb.term.create({
      data: { academicYearId: year.id, name: t.name, sequence: t.sequence, startsAt: new Date(t.startsAt), endsAt: new Date(t.endsAt), isCurrent: t.isCurrent },
    });
  }
  await tdb.schoolSetting.create({ data: { schoolId: school.id, key: "onboard.done", value: "false" } }).catch(() => null);

  // wave-92 DNS reservation rides along (best-effort, response reports state).
  // school.subdomain carries the DEDUPED slug — the tenant row's slug and the
  // school's web address must be the same string everywhere (host resolution,
  // DNS records and the operator console all key on it).
  let dns: ProvisionResult["dns"] = null;
  if (input.subdomain?.trim()) {
    await tdb.school.update({ where: { id: school.id }, data: { subdomain: slug } });
    dns = await createSubdomainRecord(slug);
    const s = await cloudflareSettings();
    await tdb.schoolSetting.create({
      data: {
        schoolId: school.id, key: "subdomain.dns",
        value: JSON.stringify({ slug, status: dns?.ok ? "active" : dns?.pending ? "pending" : "error", fullDomain: dns?.fullDomain ?? (s && s.zoneName ? fullSubdomain(slug, s) : null), error: dns?.error ?? null, lastAttemptAt: now.toISOString() }),
      },
    }).catch(() => null);
  }

  const tenant = await control.tenant.create({
    data: {
      slug, name: input.schoolName, dbName, kind: "SCHOOL", status: "TRIALING",
      planCode: planLite.code,
      adminName: input.fullName, adminEmail: input.email, adminPhone: input.phone || null,
      town: input.town || null, region: input.region || null,
      trialStart: now, trialEnd,
    },
  });
  await control.userIndex.create({
    data: { email: input.email, tenantId: tenant.id, userId: owner.id, role: owner.role },
  });

  return { tenantId: tenant.id, slug, dbName, userId: owner.id, schoolId: school.id, groupId: group.id, trialEnd, dns };
}
