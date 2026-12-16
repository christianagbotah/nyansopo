import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { providerKey } from "@/lib/provider-keys";

/* ── Wave 136 · Bridge poll — the campus bridge's work list ──────────────
 * GET /api/biometric/poll  (header: x-service-key = BIOMETRIC_SERVICE_KEY)
 *
 * The bridge (mini-services/biometric-sync) calls this every POLL_SECONDS
 * to learn which active devices it should pull from and how: mode (ZKTECO_TCP
 * direct to the terminal / SIMULATED), host:port, and the enrolled device
 * user IDs the simulator punches for. After pulling, it POSTs the punches
 * to /api/biometric/ingest with each device's own ingest key.
 *
 * The service key is resolved provider-style: BIOMETRIC_SERVICE_KEY from
 * the Provider Settings store or the environment. When nothing is
 * configured the poll refuses everything — an unconfigured bridge must
 * never be able to enumerate devices. */
export async function GET(req: NextRequest) {
  const given = req.headers.get("x-service-key") ?? "";
  const expected = (await providerKey("BIOMETRIC_SERVICE_KEY")) ?? "";
  if (!expected || given !== expected) {
    return NextResponse.json({ error: "Bad service key" }, { status: 401 });
  }

  const devices = await db.biometricDevice.findMany({
    where: { active: true },
    select: {
      id: true,
      name: true,
      mode: true,
      host: true,
      port: true,
      ingestKey: true,
      lastPunchAt: true,
      schoolId: true,
    },
  });

  // enrolled device users per device — what the simulator punches for
  const mappings = await db.biometricMapping.findMany({
    select: { deviceId: true, deviceUserId: true },
  });
  const byDevice = new Map<string, string[]>();
  for (const m of mappings) {
    const list = byDevice.get(m.deviceId) ?? [];
    list.push(m.deviceUserId);
    byDevice.set(m.deviceId, list);
  }

  return NextResponse.json({
    now: new Date().toISOString(),
    devices: devices.map((d) => ({
      id: d.id,
      name: d.name,
      mode: d.mode,
      host: d.host,
      port: d.port,
      ingestKey: d.ingestKey,
      since: d.lastPunchAt?.toISOString() ?? null,
      users: byDevice.get(d.id) ?? [],
    })),
  });
}
