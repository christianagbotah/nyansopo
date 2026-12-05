import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/session";

/* ── Wave 90 · Platform auth — gates for operator-only surfaces ──────────
 * SaaS billing and provider API keys belong to the PLATFORM OPERATOR, not to
 * any one school. Today that is the proprietor account (GROUP_OWNER — the
 * person who also runs the deployment) plus SYSTEM_ADMIN. When Nyansapo grows
 * into a multi-operator SaaS, split a dedicated PLATFORM_ADMIN role off this
 * predicate — every gate already routes through it.
 * ──────────────────────────────────────────────────────────────────────── */

export function isPlatformRole(role?: string | null): boolean {
  return role === "SYSTEM_ADMIN" || role === "GROUP_OWNER";
}

export type PlatformUser = NonNullable<Awaited<ReturnType<typeof getUser>>>;

export type PlatformAuth = { ok: true; user: PlatformUser } | { ok: false; res: NextResponse };

export async function platformAuth(req: NextRequest): Promise<PlatformAuth> {
  const user = await getUser(req);
  if (!user) return { ok: false, res: NextResponse.json({ error: "Not authenticated" }, { status: 401 }) };
  if (!isPlatformRole(user.role))
    return { ok: false, res: NextResponse.json({ error: "Platform access only" }, { status: 403 }) };
  return { ok: true, user };
}
