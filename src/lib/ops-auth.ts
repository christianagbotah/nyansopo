import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUser, canOperateSchool } from "@/lib/session";
import { canAny } from "@/lib/rbac";
import { moduleGate } from "@/lib/module-gate";

export type OpsAuth =
  | { ok: true; user: NonNullable<Awaited<ReturnType<typeof getUser>>>; schoolId: string }
  | { ok: false; res: NextResponse };

export type OpsAuthOpts = {
  /** any-of permission list. POST: required (when given) on top of school-operate rights.
   *  GET: restricts school-side viewers; association officers keep their read-only
   *  oversight unless `strict` is set. */
  perms?: string[];
  /** when true, GET also requires the permission (association view is not enough). */
  strict?: boolean;
  /** wave 91 — routes that must stay writable even when the subscription is
   *  expired (currently none; kept for e.g. export/billing callbacks). */
  bypassSubscription?: boolean;
};

/* ── Wave 91 · Trial enforcement — restricted when the free period lapses ──
 * Subscription state per school, cached 60s. When enforcement is "expired"
 * (trial elapsed AND grace window passed, per lib/saas.ts) every WRITE through
 * opsAuth is refused with 402 — reads keep working so the school never loses
 * sight of its data, and the banner tells them exactly how to restore access.
 * Platform operators are never restricted. ─────────────────────────────── */
const subCache = new Map<string, { enforcement: string; at: number }>();
const SUB_TTL = 60_000;

async function subscriptionEnforcement(schoolId: string): Promise<string> {
  const hit = subCache.get(schoolId);
  if (hit && Date.now() - hit.at < SUB_TTL) return hit.enforcement;
  let enforcement = "ok";
  try {
    const { getSubscriptionState } = await import("@/lib/saas");
    const state = await getSubscriptionState(schoolId);
    enforcement = state.enforcement;
  } catch { /* billing engine unavailable — fail open */ }
  subCache.set(schoolId, { enforcement, at: Date.now() });
  return enforcement;
}

/** Auth for ops module routes: association officers may VIEW (GET), school staff may OPERATE (GET+POST),
 *  gated by RBAC permissions (iEduPro admin levels & custom grants). */
export async function opsAuth(req: NextRequest, schoolId: string, mode: "GET" | "POST", opts?: OpsAuthOpts): Promise<OpsAuth> {
  const user = await getUser(req);
  if (!user) return { ok: false, res: NextResponse.json({ error: "Not authenticated" }, { status: 401 }) };
  const school = await db.school.findUnique({ where: { id: schoolId } });
  if (!school) return { ok: false, res: NextResponse.json({ error: "School not found" }, { status: 404 }) };
  const canOperate = canOperateSchool(user, schoolId);
  const nodeView = user.nodeIds.includes(school.associationNodeId);
  const hasPerms = !opts?.perms?.length || canAny(user.permissions, opts.perms);

  if (mode === "POST") {
    if (!canOperate) return { ok: false, res: NextResponse.json({ error: "Forbidden — you cannot operate this school" }, { status: 403 }) };
    if (!hasPerms) return { ok: false, res: NextResponse.json({ error: "Forbidden — missing permission for this action" }, { status: 403 }) };
    if (!opts?.bypassSubscription && user.role !== "SYSTEM_ADMIN") {
      const enforcement = await subscriptionEnforcement(schoolId);
      if (enforcement === "expired") {
        return {
          ok: false,
          res: NextResponse.json(
            { error: "Subscription expired — the free trial period has ended. Renew in Platform Billing to restore full access. Your data stays safe and readable.", code: "SUBSCRIPTION_EXPIRED" },
            { status: 402 },
          ),
        };
      }
    }
    const gate = await moduleGate(req, user.role);
    if (gate) return { ok: false, res: gate };
    return { ok: true, user, schoolId };
  }

  const viewOk = opts?.strict
    ? canOperate && hasPerms
    : (canOperate && hasPerms) || nodeView;
  if (!viewOk) return { ok: false, res: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  const gate = await moduleGate(req, user.role);
  if (gate) return { ok: false, res: gate };
  return { ok: true, user, schoolId };
}
