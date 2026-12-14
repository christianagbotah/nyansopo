import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/* ── Production readiness · conventional health endpoint ────────────────
 * GET /api/health → { ok, db, dbLatencyMs, uptimeS, env }
 * Same probe as GET /api (kept for backwards compatibility with existing
 * uptime checks), exposed on the conventional path so Docker/K8s health
 * checks, load balancers and monitoring agents have a stable target.
 * Unauthenticated by design: no data beyond ok/latency/uptime leaves.
 * ────────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  let dbOk = false;
  try {
    await db.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch {
    dbOk = false;
  }
  return NextResponse.json(
    {
      ok: dbOk,
      db: dbOk,
      dbLatencyMs: Date.now() - started,
      uptimeS: Math.round(process.uptime()),
      env: process.env.NODE_ENV ?? "development",
    },
    {
      status: dbOk ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
