import { PrismaClient } from '@prisma/client'
import { getRequestTenant } from '@/lib/tenant-als'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// wave 59: query-level logging removed — the log stream was the top memory
// driver of the dev server (OOM-killed at ~2.3GB RSS → gateway 502s). Errors
// still surface through Next's route handlers; the audit trail covers ops.
const mainDb =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ['error', 'warn'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = mainDb

/** The main (platform demo / association) database client — exported for the
 *  tenancy runtime, which enters it as the request client when a session's
 *  tenant IS the platform demo database. */
export const mainClient = mainDb

/* ── Wave 111 · tenant-aware `db` ────────────────────────────────────────
 * `db` stays THE one database handle for the whole codebase, but every access
 * now resolves through the request's tenancy context: when the session belongs
 * to a customer school (database-per-tenant, see lib/tenant.ts), model calls
 * route to that school's own PrismaClient; otherwise the main database serves
 * (platform demo, association oversight, legacy schools). Requests without a
 * tenant context behave exactly as before the wave.
 * ──────────────────────────────────────────────────────────────────── */
export const db = new Proxy(mainDb, {
  get(_target, prop) {
    const ctx = getRequestTenant();
    const target = ctx ? ctx.client : mainDb;
    const value = Reflect.get(target as object, prop, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
}) as PrismaClient;
