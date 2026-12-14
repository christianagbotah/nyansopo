import { tenantRoute } from "@/lib/tenant-route";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/* ── Health probe (replaces the create-next-app hello-world stub) ──────
 * GET /api → a real readiness signal: PostgreSQL round-trip + process
 * uptime. Used by uptime checks and the ops runbook; unauthenticated by
 * design (no data leaves the server beyond ok/db/uptime/version). */

export const dynamic = "force-dynamic";

async function GET_impl() {
  const started = Date.now();
  let dbOk = false;
  try {
    await db.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch {
    dbOk = false;
  }
  const body: Record<string, unknown> = {
    ok: dbOk,
    db: dbOk,
    dbLatencyMs: Date.now() - started,
    uptimeS: Math.round(process.uptime()),
    env: process.env.NODE_ENV ?? "development",
  };
  return NextResponse.json(body, { status: dbOk ? 200 : 503 });
}
export const GET = tenantRoute(GET_impl);
