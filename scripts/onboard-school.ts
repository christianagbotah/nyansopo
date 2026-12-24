/**
 * Pilot onboarding CLI — provision real schools from the operator console.
 *
 * Reuses the EXACT self-service path the signup form uses
 * (src/lib/tenant.ts provisionTenant): control-plane Tenant + UserIndex, a
 * dedicated database cloned from the template, proprietor account, GES
 * calendar, mirrored plan, trial to end of current GES term.
 *
 * Why a CLI: the pilot cohort is onboarded by the operator (us), not by
 * each proprietor typing into the signup form — batch CSV, deterministic
 * output, one credentials sheet to hand over, no IP rate limits.
 *
 * Usage:
 *   bun scripts/onboard-school.ts --list
 *
 *   bun scripts/onboard-school.ts \
 *     --name "Lifeline International School" \
 *     --admin-name "Kofi Mensah" \
 *     --email proprietor@lifeline.edu.gh \
 *     --town "Adenta" --region "Greater Accra" \
 *     --plan starter \
 *     [--subdomain lifeline] [--phone "+233200000000"] [--password <pw>]
 *
 *   bun scripts/onboard-school.ts --csv pilots.csv
 *     CSV columns (header row required, exact order, no commas inside
 *     fields; empty optional cells are fine):
 *       school_name,town,region,admin_name,email,phone,plan,subdomain
 *
 * Environment: reads DATABASE_URL / CONTROL_DATABASE_URL like the app.
 * On the production server load the app environment first:
 *   set -a; . /etc/nyansapo.env; set +a
 * In the sandbox bun auto-loads .env — but a stale DATABASE_URL inherited
 * from the surrounding shell wins (standard semantics) and is rejected by
 * the preflight check below with an actionable message.
 *
 * Passwords: generated when omitted (16 chars, unambiguous alphabet),
 * printed ONCE — store the handoff sheet securely, or have the proprietor
 * change it on first login (the portal has account.change-password).
 */
import { randomBytes } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";

/* ── 1 · environment preflight — BEFORE any Prisma import ──────────────
 * bun auto-loads .env, but only for variables NOT already in the process
 * environment. A stale inherited DATABASE_URL (e.g. a scaffold sqlite path)
 * would otherwise surface as an opaque Prisma validation error. */
for (const line of (existsSync(".env") ? readFileSync(".env", "utf8") : "").split(/\r?\n/)) {
  const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
}
if (!/^postgres(ql)?:\/\//.test(process.env.DATABASE_URL ?? "")) {
  const got = process.env.DATABASE_URL || "(unset)";
  console.error(`preflight: DATABASE_URL is missing or not a PostgreSQL URL (got: ${got.slice(0, 60)}).
Load the app environment first — on the VPS:  set -a; . /etc/nyansapo.env; set +a
in a sandbox shell with a stale value:         unset DATABASE_URL`);
  process.exit(1);
}

const GH_REGIONS = [
  "Greater Accra", "Ashanti", "Eastern", "Central", "Western", "Western North", "Volta", "Oti",
  "Northern", "Savannah", "North East", "Upper East", "Upper West", "Bono", "Bono East", "Ahafo",
];

// unambiguous alphabet: no 0/O/1/l/I — hand-copied credentials must just work
function genPassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(16);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

function fail(msg: string): never {
  console.error(`ERROR: ${msg}`);
  process.exit(1);
}

function usage(): never {
  console.log(`Usage:
  bun scripts/onboard-school.ts --list
  bun scripts/onboard-school.ts --name <school> --admin-name <person> --email <email> \
     --town <town> --region <region> --plan <code> [--subdomain <slug>] [--phone <no>] [--password <pw>]
  bun scripts/onboard-school.ts --csv <pilots.csv>`);
  process.exit(1);
}

type Row = {
  schoolName: string; town: string; region: string;
  adminName: string; email: string; phone: string;
  planCode: string; subdomain?: string;
};

function args(): Record<string, string> {
  const out: Record<string, string> = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--list") { out.list = "1"; continue; }
    if (a === "--csv") { out.csv = argv[++i] ?? fail("--csv needs a file path"); continue; }
    const key = a.startsWith("--") ? a.slice(2) : fail(`unknown argument: ${a}`);
    out[key] = argv[++i] ?? fail(`--${key} needs a value`);
  }
  return out;
}

function parseCsv(text: string): Row[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith("#"));
  if (!lines.length) fail("CSV is empty");
  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const expect = ["school_name", "town", "region", "admin_name", "email", "phone", "plan", "subdomain"];
  if (header.join(",") !== expect.join(","))
    fail(`CSV header must be exactly: ${expect.join(",")}\ngot: ${lines[0]}`);
  return lines.slice(1).map((l, n) => {
    const c = l.split(",").map((s) => s.trim());
    if (c.length !== 8) fail(`CSV line ${n + 2}: expected 8 columns, got ${c.length}`);
    const [schoolName, town, region, adminName, email, phone, planCode, subdomain] = c;
    if (schoolName.length < 3) fail(`CSV line ${n + 2}: school_name too short`);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail(`CSV line ${n + 2}: bad email "${email}"`);
    return {
      schoolName, town, region: GH_REGIONS.includes(region) ? region : "Greater Accra",
      adminName: adminName.length >= 3 ? adminName : fail(`CSV line ${n + 2}: admin_name too short`),
      email: email.toLowerCase(), phone, planCode,
      subdomain: subdomain || undefined,
    };
  });
}

/* ── 2 · provisioning — modules imported only after the env is sane ── */
type Prov = {
  prov: { tenantId: string; slug: string; dbName: string; trialEnd: Date; dns: { fullDomain?: string } | null };
  plan: { name: string };
  password: string;
};

async function main() {
  const a = args();
  const { provisionTenant } = await import("@/lib/tenant");
  const { control } = await import("@/lib/control");
  const { mainClient } = await import("@/lib/db");

  const resolvePlan = async (code: string) => {
    const plan = await control.plan.findFirst({ where: { code, active: true } });
    if (!plan) {
      const all = await control.plan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
      fail(`plan "${code}" not found. Active plans: ${all.map((p) => p.code).join(", ")}`);
    }
    return plan;
  };

  const onboardOne = async (row: Row, password: string): Promise<Prov> => {
    // mirror the /api/onboard uniqueness gate — one email = one school,
    // across control-plane index AND the platform demo DB
    const [indexHit, mainHit] = await Promise.all([
      control.userIndex.findUnique({ where: { email: row.email } }),
      mainClient.user.findUnique({ where: { email: row.email }, select: { id: true } }).catch(() => null),
    ]);
    if (indexHit || mainHit) throw new Error(`an account already exists for ${row.email} — skip or use a different email`);

    const plan = await resolvePlan(row.planCode);
    const prov = await provisionTenant({
      schoolName: row.schoolName, town: row.town, region: row.region,
      fullName: row.adminName, email: row.email, phone: row.phone,
      password, subdomain: row.subdomain, planId: plan.id,
    });
    return { prov, plan, password };
  };

  if (a.list) {
    const plans = await control.plan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
    console.log("Active plans (use --plan <code>):");
    for (const p of plans)
      console.log(`  ${p.code.padEnd(13)} ${p.name} — GH₵${(p.pricePerStudentPerTermCents / 100).toFixed(2)}/student/term, trial ${p.trialDays}d`);
    await control.$disconnect();
    return;
  }

  let rows: Row[];
  let passwords: string[];
  if (a.csv) {
    rows = parseCsv(readFileSync(a.csv, "utf8"));
    passwords = a.password && rows.length === 1 ? [a.password] : rows.map(() => genPassword());
  } else {
    const need = ["name", "admin-name", "email", "town", "plan"];
    for (const k of need) if (!a[k]) usage();
    if (a["admin-name"].length < 3) fail("admin-name must be at least 3 characters");
    if (a.password && a.password.length < 8) fail("password must be at least 8 characters");
    rows = [{
      schoolName: a.name, town: a.town ?? "", region: GH_REGIONS.includes(a.region ?? "") ? a.region! : "Greater Accra",
      adminName: a["admin-name"], email: a.email.toLowerCase(), phone: a.phone ?? "",
      planCode: a.plan, subdomain: a.subdomain,
    }];
    passwords = [a.password ?? genPassword()];
  }

  let ok = 0;
  const failures: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    try {
      const r = await onboardOne(row, passwords[i]);
      const url = r.prov.dns?.fullDomain ?? (row.subdomain ? `${row.subdomain} (DNS pending)` : "(main app origin)");
      console.log(`
✔ ${row.schoolName}
    login    ${row.email}
    password ${r.password}   ← shown once, hand over securely
    plan     ${r.plan.name} (trial to ${r.prov.trialEnd.toISOString().slice(0, 10)})
    db       ${r.prov.dbName} · slug ${r.prov.slug}
    url      ${url}`);
      ok++;
    } catch (err) {
      const msg = String((err as Error)?.message ?? err);
      console.error(`✗ ${row.schoolName} (${row.email}): ${msg}`);
      failures.push(`${row.schoolName}: ${msg}`);
    }
  }

  console.log(`\nOnboarded ${ok}/${rows.length} school(s).`);
  if (failures.length) { console.log("Failed:"); failures.forEach((f) => console.log(`  - ${f}`)); }
  await control.$disconnect();
  await mainClient.$disconnect();
  process.exit(failures.length ? 1 : 0);
}

main().catch((e) => fail(String((e as Error)?.message ?? e)));
