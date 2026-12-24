/* ── Wave 111a · SaaS control-plane bootstrap ─────────────────────────────
 * Recycle-proof bootstrapping of the platform's control database. Safe to
 * run any number of times (idempotent — creates only what is missing).
 *
 *   1. CREATE DATABASE nyansapo_control (if absent)
 *   2. push prisma/control.prisma into it
 *   3. seed the Plan catalogue — each package carries its module allowlist
 *      (the "packages and their allowed modules" matrix that gates the shell)
 *   4. register the platform demo tenant row (kind=DEMO, dbName=nyansapo)
 *
 * Run: bun run seed:control
 * ──────────────────────────────────────────────────────────────────────── */
import { PrismaClient } from "@prisma/client";
import { PrismaClient as ControlClient } from "../src/generated/control";
import { execFile } from "node:child_process";
import path from "node:path";

const ROOT = process.cwd();
const PG_BASE = process.env.PG_URL_BASE ?? "postgresql://nyansapo@127.0.0.1:5433";
const CONTROL_DB = "nyansapo_control";
const CONTROL_URL = `${PG_BASE}/${CONTROL_DB}?schema=public`;

/* ── 1. database exists? ────────────────────────────────────────────────── */
async function ensureControlDb() {
  const pg = new PrismaClient({ datasources: { db: { url: `${PG_BASE}/postgres` } } });
  try {
    const hit = await pg.$queryRaw<{ datname: string }[]>`SELECT datname FROM pg_database WHERE datname = ${CONTROL_DB}`;
    if (hit.length) {
      console.log(`control db ok: ${CONTROL_DB}`);
      return;
    }
    await pg.$executeRawUnsafe(`CREATE DATABASE "${CONTROL_DB}"`);
    console.log(`control db created: ${CONTROL_DB}`);
  } finally {
    await pg.$disconnect();
  }
}

/* ── 2. schema ──────────────────────────────────────────────────────────── */
function pushControlSchema(): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile(
      path.join(ROOT, "node_modules", ".bin", "prisma"),
      ["db", "push", "--schema", path.join("prisma", "control.prisma"), "--skip-generate", "--accept-data-loss"],
      { cwd: ROOT, env: { ...process.env, CONTROL_DATABASE_URL: CONTROL_URL }, timeout: 120_000 },
      (err, _o, stderr) => {
        if (err) reject(new Error(`control schema push failed: ${String(stderr).slice(-400)}`));
        else resolve();
      }
    );
  });
}

/* ── 3. the package → module matrix ───────────────────────────────────────
 * Module ids mirror src/lib/store.ts ModuleId. The shell's open() gate and
 * the /api/context payload read THIS list: a package is the contract for
 * which parts of the app a school sees.
 *
 *   Starter   — run the school: enrolment → attendance → marks → reports →
 *               fees with receipts, parent portal, homework, timetable.
 *               The lean package a 80-student school can actually use.
 *   Growth    — the whole campus: finance & payroll, MoMo live collections,
 *               transport, boarding, library, health, discipline, AI, the
 *               siren/P.A. system, office suite, website builder, WAEC.
 *   Association — everything Growth has, plus the multi-school layer:
 *               association console, branch roll-ups, compliance radar,
 *               EMIS reporting and the provider marketplace.        */

const CORE_MODULES = [
  "dashboard", "students", "admissions", "classes", "attendance", "gradebook",
  "reports", "results", "exams", "fees", "homework", "timetable", "portal",
  "messages", "sms", "certificates", "daily", "rbac", "settings", "billing", "setup",
  // wave 138 — the head's single-screen view ships for every package
  "command",
] as const;

const GROWTH_MODULES = [
  ...CORE_MODULES,
  "finance", "budget", "payroll", "inventory", "library", "transport", "boarding",
  "discipline", "health", "clubs", "staffduty", "frontoffice", "momo", "accounts",
  "cashier", "conductor", "staffhub", "curriculum", "ai", "office", "website",
  "siren", "campus", "staffcpd", "counsel", "shop", "alumni", "audit", "sync", "waec",
  "branches",
  // wave 136/137 — biometric terminals & the camera wall are campus
  // infrastructure: Growth-tier (multi-terminal schools, boarding sites)
  "biometric", "cctv",
  // wave 140 — the GES staff appraisal cycle rides the staff suite
  "appraisal",
] as const;

const ASSOCIATION_MODULES = [...GROWTH_MODULES, "association", "radar", "emis", "providers"];

const PLAN_BULLETS: Record<string, string[]> = {
  starter: [
    "Full school management suite",
    "Attendance, grades & report sheets",
    "Fee invoicing & receipts (up to 300 students)",
    "Parent portal + SMS",
    "Your school's own private database",
    "Email support",
  ],
  growth: [
    "Everything in Starter",
    "Unlimited students & branches",
    "MoMo / Paystack / Flutterwave live collections",
    "Payroll, inventory, transport, boarding & health",
    "Biometric attendance terminals (ZKTeco) & CCTV camera wall",
    "AI assistant, exam studio & office suite",
    "Siren bell system + offline sync",
    "Priority WhatsApp support",
  ],
  association: [
    "Everything in Growth",
    "Association / network console",
    "Multi-school analytics & compliance radar",
    "EMIS reporting & WAEC exports",
    "Onboarding & data migration for member schools",
    "Dedicated account manager",
  ],
};

const PLANS = [
  {
    code: "starter", name: "Starter", description: "Single school getting started",
    pricePerStudentPerTermCents: 600, trialDays: 30, maxStudents: 300, sortOrder: 1,
    moduleCodes: CORE_MODULES, features: PLAN_BULLETS.starter,
  },
  {
    code: "growth", name: "Growth", description: "The full Nyansapo, unlimited",
    pricePerStudentPerTermCents: 1200, trialDays: 30, maxStudents: null, sortOrder: 2,
    moduleCodes: GROWTH_MODULES, features: PLAN_BULLETS.growth,
  },
  {
    code: "association", name: "Association", description: "School groups & networks",
    pricePerStudentPerTermCents: 2500, trialDays: 45, maxStudents: null, sortOrder: 3,
    moduleCodes: ASSOCIATION_MODULES, features: PLAN_BULLETS.association,
  },
];

/* ── 4. seed ────────────────────────────────────────────────────────────── */
async function main() {
  await ensureControlDb();
  await pushControlSchema();

  const control = new ControlClient({ datasources: { db: { url: CONTROL_URL } } });
  try {
    for (const p of PLANS) {
      await control.plan.upsert({
        where: { code: p.code },
        create: {
          code: p.code, name: p.name, description: p.description,
          pricePerStudentPerTermCents: p.pricePerStudentPerTermCents,
          trialDays: p.trialDays, maxStudents: p.maxStudents,
          moduleCodes: JSON.stringify(p.moduleCodes),
          features: JSON.stringify(p.features),
          active: true, sortOrder: p.sortOrder,
        },
        update: {
          name: p.name, description: p.description,
          pricePerStudentPerTermCents: p.pricePerStudentPerTermCents,
          trialDays: p.trialDays, maxStudents: p.maxStudents,
          moduleCodes: JSON.stringify(p.moduleCodes),
          features: JSON.stringify(p.features),
          active: true, sortOrder: p.sortOrder,
        },
      });
      console.log(`plan ready: ${p.code} — ₵${(p.pricePerStudentPerTermCents / 100).toFixed(2)}/student/term · ${p.moduleCodes.length} modules`);
    }

    // the platform demo database is a tenant row too (kind=DEMO): it makes
    // the demo visible in any operator console and documents the routing
    // contract — demo users are NOT indexed, so they fall through to the
    // main client with every module unlocked.
    await control.tenant.upsert({
      where: { slug: "demo" },
      create: {
        slug: "demo", name: "Nyansapo Platform Demo", dbName: "nyansapo",
        kind: "DEMO", status: "ACTIVE", planCode: "growth",
        adminName: "Nyansapo Platform", adminEmail: "demo@nyansapo.gh",
        town: "Accra", region: "Greater Accra",
      },
      update: { kind: "DEMO", status: "ACTIVE", dbName: "nyansapo" },
    });
    console.log("demo tenant row ready (kind=DEMO, dbName=nyansapo)");

    // the platform console's operator username: "lightworld" resolves to the
    // main-DB platform staff account (seeded/renamed by seed-saas). Upserted
    // here so the alias follows the schema push on every recycle-proof boot.
    await control.operatorAlias.upsert({
      where: { username: "lightworld" },
      create: { username: "lightworld", email: "nyansapo@lightworldtech.com", name: "Lightworld Platform Admin" },
      update: { email: "nyansapo@lightworldtech.com", name: "Lightworld Platform Admin" },
    });
    console.log("operator alias ready: lightworld → nyansapo@lightworldtech.com");
  } finally {
    await control.$disconnect();
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); });
