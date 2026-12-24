#!/usr/bin/env bun
/* ── Production readiness · database migration runner ────────────────────
 * Brings EVERY Nyansapo database up to the current schema. Safe to re-run.
 *
 *   1. control DB  (CONTROL_DATABASE_URL, prisma/control.prisma)
 *      — 3 app-owned config tables (Plan/Tenant/UserIndex), explicitly
 *        push-managed: Prisma 6 does not support per-schema migration dirs,
 *        and this schema changes rarely.
 *   2. main/demo DB (DATABASE_URL, prisma/schema.prisma)
 *   3. template DB (nyansapo_template, same cluster)          [if present]
 *   4. every tenant DB listed in the control Tenant table     [skip main]
 *
 * Baseline handling: databases created before migrations existed (schema
 * was applied with `db push`) have tables but no _prisma_migrations
 * bookkeeping. For those, the runner marks 20261213000000_init applied
 * (it IS that schema) and deploys forward — Prisma's documented baselining.
 *
 * Usage:
 *   DATABASE_URL=... CONTROL_DATABASE_URL=... bun scripts/migrate-all.mjs
 *   (falls back to the sandbox defaults when unset)
 * ──────────────────────────────────────────────────────────────────── */

import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const prismaBin = path.join(root, "node_modules", ".bin", "prisma");
const BASELINE = "20261213000000_init";

/** Accept only real postgres URLs — the sandbox .env stub can carry the
 *  scaffold's `file:` SQLite URL, which must never win over the default. */
const envOr = (v, fallback) => {
  const t = (v ?? "").trim();
  return t.startsWith("postgresql://") || t.startsWith("postgres://") ? t : fallback;
};
const DATABASE_URL = envOr(
  process.env.DATABASE_URL,
  "postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public"
);
const CONTROL_DATABASE_URL = envOr(
  process.env.CONTROL_DATABASE_URL,
  "postgresql://nyansapo@127.0.0.1:5433/nyansapo_control?schema=public"
);
const TEMPLATE_DB = "nyansapo_template";

/** Point a base URL at a different database on the same cluster,
 *  preserving query params (?schema=public&connection_limit=…). */
function dbUrl(base, dbName) {
  return base.replace(/\/[^/?]*(\?.*)?$/, `/${dbName}$1`);
}

function probe(url) {
  // { exists, hasTables, hasHistory } — exists=false when the DB is absent
  const p = new PrismaClient({ datasources: { db: { url } }, log: ["error"] });
  return p
    .$queryRaw`SELECT (EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='School')) AS tables, (EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='_prisma_migrations')) AS history`
    .then((rows) => ({ exists: true, hasTables: rows[0].tables, hasHistory: rows[0].history }))
    .catch((e) => {
      if (String(e).includes("does not exist")) return { exists: false };
      throw e;
    })
    .finally(() => p.$disconnect());
}

function prisma(dbName, url, args, extraEnv = {}) {
  const label = args.join(" ");
  try {
    const out = execFileSync(prismaBin, args, {
      cwd: root,
      env: { ...process.env, DATABASE_URL: url, ...extraEnv },
      stdio: ["ignore", "pipe", "pipe"],
      encoding: "utf8",
      timeout: 180_000,
    });
    console.log(`  ok   [${dbName}] prisma ${label}`);
    return out;
  } catch (e) {
    const tail = String(e.stderr ?? e.stdout ?? e.message).slice(-300);
    throw new Error(`[${dbName}] prisma ${label} failed: ${tail}`);
  }
}

/** All migration directory names shipped with this deployment, in apply order. */
function shippedMigrations() {
  const dir = path.join(root, "prisma", "migrations");
  try {
    return fs
      .readdirSync(dir)
      .filter((d) => /^\d{14}_/.test(d) && fs.statSync(path.join(dir, d)).isDirectory())
      .sort();
  } catch {
    return [BASELINE];
  }
}

/** Deploy the school schema into one database, baselining pre-migration DBs. */
async function migrateSchoolDb(dbName) {
  const url = dbUrl(DATABASE_URL, dbName);
  const state = await probe(url);
  if (!state.exists) {
    console.log(`  skip [${dbName}] database does not exist`);
    return;
  }
  if (state.hasTables && !state.hasHistory) {
    // db-push-built database: its schema is this artifact's HEAD, so every
    // shipped migration is already materialized — mark the full set applied
    // (baselining only the init migration replays post-baseline migrations
    // and fails provisioning; see src/lib/tenant.ts for the full story).
    for (const name of shippedMigrations()) {
      prisma(dbName, url, ["migrate", "resolve", "--applied", name]);
    }
  }
  prisma(dbName, url, ["migrate", "deploy"]);
}

async function main() {
  const failures = [];

  // 1. control plane — explicitly push-managed (see header)
  console.log("== control DB ==");
  try {
    prisma("control", CONTROL_DATABASE_URL, [
      "db", "push", "--schema", "prisma/control.prisma", "--skip-generate", "--accept-data-loss",
    ], { CONTROL_DATABASE_URL });
  } catch (e) {
    failures.push(String(e.message));
    console.error(e.message);
  }

  // 2. main/demo DB
  console.log("== main DB ==");
  const mainDbName = (DATABASE_URL.match(/\/([^/?]+)(\?|$)/) ?? [])[1] ?? "nyansapo";
  try {
    await migrateSchoolDb(mainDbName);
  } catch (e) {
    failures.push(String(e.message));
    console.error(e.message);
  }

  // 3. template DB + 4. tenant fan-out. Source of truth is the UNION of the
  //    control-plane index and the physical cluster: a control DB restored
  //    from an older snapshot must not hide real tenant databases.
  const phys = new PrismaClient({ datasources: { db: { url: dbUrl(DATABASE_URL, "postgres") } }, log: ["error"] });
  let physical = [];
  try {
    physical = await phys.$queryRaw`SELECT datname FROM pg_database WHERE datname LIKE 'nyansapo\_t\_%' OR datname = ${TEMPLATE_DB}`;
  } catch {
    // maintenance DB not reachable — control list alone is used
  } finally {
    await phys.$disconnect().catch(() => null);
  }
  let tenantDbs = [...new Set(physical.map((r) => r.datname))];
  try {
    const ctrl = new PrismaClient({ datasources: { db: { url: CONTROL_DATABASE_URL } }, log: ["error"] });
    const rows = await ctrl.$queryRaw`SELECT "dbName" FROM "Tenant"`;
    for (const r of rows) if (r.dbName) tenantDbs.push(r.dbName);
    await ctrl.$disconnect();
  } catch (e) {
    console.error(`[control] could not list tenants: ${String(e).slice(0, 160)}`);
  }
  tenantDbs = [...new Set(tenantDbs.filter((n) => n && n !== mainDbName))];

  if (tenantDbs.includes(TEMPLATE_DB)) {
    console.log("== template DB ==");
    try {
      await migrateSchoolDb(TEMPLATE_DB);
    } catch (e) {
      failures.push(String(e.message));
      console.error(e.message);
    }
  }

  if (tenantDbs.length) {
    console.log(`== tenant DBs (${tenantDbs.length}) ==`);
    for (const dbName of tenantDbs) {
      try {
        await migrateSchoolDb(dbName);
      } catch (e) {
        failures.push(String(e.message));
        console.error(e.message);
      }
    }
  }

  if (failures.length) {
    console.error(`\nMIGRATIONS INCOMPLETE: ${failures.length} database(s) failed`);
    process.exit(1);
  }
  console.log("\nMIGRATIONS COMPLETE: all databases up to date");
}

main();
