import { AsyncLocalStorage } from "node:async_hooks";
import type { PrismaClient } from "@prisma/client";
import { setRequestTenantCtx, readRequestTenantCtx } from "@/lib/tenant-req";

/* ── Wave 111 · Request-scoped tenancy context ───────────────────────────
 * Database-per-school: once a request's session resolves to a tenant, the
 * tenant's PrismaClient is entered into this AsyncLocalStorage. `db`
 * (lib/db.ts) is a proxy that hands every model access to the tenant client
 * while the request runs — so the entire existing codebase (routes, billing,
 * audit, offline sync) transparently operates on the school's own database
 * with zero per-route changes.
 *
 * Why ALS and not a module-global "current tenant": route handlers interleave
 * (two schools' requests run concurrently); enterWith scopes the client to
 * the calling request's async execution chain only.
 * ──────────────────────────────────────────────────────────────────── */

export type TenantContext = {
  /** tenant row from the control plane (slug, plan, status, kind) */
  tenant: {
    id: string;
    slug: string;
    name: string;
    dbName: string;
    kind: string;
    status: string;
    planCode: string;
  };
  /** the PrismaClient to route `db` through (may be the main client when the
   *  tenant IS the platform demo database) */
  client: PrismaClient;
};

const als = new AsyncLocalStorage<TenantContext>();

/* Turbopack can emit more than one module instance of this file across server
 * graphs — two AsyncLocalStorage instances would silently fork tenancy (the
 * session's enterWith invisible to the route handler's reads). One process,
 * one store: keep it on globalThis like the Prisma clients. */
const g = globalThis as unknown as { __nyansapoTenantAls?: AsyncLocalStorage<TenantContext> };
export const tenantAls = (g.__nyansapoTenantAls ??= als);

/** Route the current request's `db` through a tenant's database. Call once,
 *  right after the session resolves (login route / getUser). Writes BOTH the
 *  React-cache request store (Next-guaranteed per-request scope in route
 *  handlers) and the ALS fallback. */
export function enterRequestTenant(ctx: TenantContext) {
  tenantAls.enterWith(ctx);
  setRequestTenantCtx(ctx);
}

/** The active tenant context for this request, or null (main database). The
 *  cache-store is authoritative: Next restores outer async contexts across
 *  await boundaries, which silently un-scopes the ALS inside route handlers. */
export function getRequestTenant(): TenantContext | null {
  return readRequestTenantCtx() ?? tenantAls.getStore() ?? null;
}
