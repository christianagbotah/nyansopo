import { cache } from "react";
import type { TenantContext } from "@/lib/tenant-als";

/* ── Wave 111 · request-scoped tenancy store (Next-native) ───────────────
 * Next.js restores an outer async context across route-handler await
 * boundaries, so an AsyncLocalStorage.enterWith performed inside getUser is
 * invisible to the handler's own continuation (verified live: the user query
 * hit the tenant database while the handler's queries hit main). React's
 * cache() IS guaranteed request-scoped by Next in route handlers — the
 * session layer writes the tenancy context here; the `db` proxy reads it for
 * every model access in the request. The AsyncLocalStorage path survives as
 * the fallback for contexts where cache() is unavailable (plain node scripts).
 * ──────────────────────────────────────────────────────────────────── */

const requestTenantStore = cache(() => ({ ctx: null as TenantContext | null }));

/** Store the active tenancy context for THIS request. Safe to call anywhere
 *  inside a request; no-op (returns false) outside one. */
export function setRequestTenantCtx(ctx: TenantContext): boolean {
  try {
    requestTenantStore().ctx = ctx;
    return true;
  } catch {
    return false;
  }
}

/** Read the active tenancy context for THIS request (null = main database). */
export function readRequestTenantCtx(): TenantContext | null {
  try {
    return requestTenantStore().ctx;
  } catch {
    return null;
  }
}
