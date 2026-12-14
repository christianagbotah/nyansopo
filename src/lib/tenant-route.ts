import { NextRequest } from "next/server";
import { resolveSessionTenant } from "@/lib/tenant";
import { tenantAls, type TenantContext } from "@/lib/tenant-als";

/* ── Wave 112 · Tenant-scoped route wrapper ───────────────────────────────
 * Database-per-school tenancy needs the request's Prisma calls to land in
 * the SCHOOL'S OWN database. The session layer (getUser) enters tenancy via
 * AsyncLocalStorage.enterWith — but an enterWith performed inside a callee
 * does not scope the CALLER's continuation: when getUser returns, the route
 * handler's own `db` access falls back to the main database (verified live:
 * the user query hit the tenant database while the handler's queries hit
 * main — the wave-111 probe that produced tenant-req.ts's cache() store;
 * React cache turned out to be equally unusable — it is unavailable inside
 * callees on this Next/Turbopack runtime).
 *
 * The fix that no runtime magic can undo: install the tenant context with
 * AsyncLocalStorage.run() AROUND the entire handler invocation. The context
 * exists before the first line of handler code runs, so every continuation
 * inside — awaits, helpers, lib functions that read `db` — inherits it by
 * Node's own async-context semantics. `db` (lib/db.ts) then routes every
 * model access in the request to the school's database with zero changes to
 * the 100+ route bodies.
 *
 * Mechanics: resolveSessionTenant() re-verifies the signed cookie as an
 * explicit VALUE (cookie → control plane → tenant client). No tenant claim
 * → the handler runs as-is on the main database — platform, association and
 * demo sessions behave exactly as they always have. A suspended tenant is
 * refused the same way getUser refuses it. Idempotent: a handler that
 * entered the same tenant itself (auth route) is not double-wrapped.
 * ──────────────────────────────────────────────────────────────────── */

type RouteCtx = { params?: Promise<Record<string, string | string[]>> };
// `any` on the context parameter is deliberate: the exported const must keep
// the EXACT handler type (Next's generated route validator re-checks each
// export against its route signature), so the generic must infer H from the
// handler itself — a stricter ctx type here would break assignability under
// strictFunctionTypes and push every export to `unknown`.
type AnyHandler = (req: NextRequest, ctx: any) => unknown;

export function tenantRoute<H extends AnyHandler>(handler: H): H {
  return (async (req: NextRequest, ctx: RouteCtx | undefined) => {
    const st = await resolveSessionTenant(req).catch(() => null);
    if (!st) return handler(req, ctx); // main database — platform/demo/association sessions
    if (tenantAls.getStore()?.tenant.id === st.tenant.id) return handler(req, ctx); // already entered (auth route)
    const tctx: TenantContext = { tenant: st.tenant, client: st.client };
    return tenantAls.run(tctx, () => handler(req, ctx));
  }) as H;
}
