import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { opsAuth } from "@/lib/ops-auth";
import { audit } from "@/lib/audit";
import { applyPunches, logSync, type InboundPunch } from "@/lib/biometric";

/* ── Wave 136 · Attendance Devices console API ───────────────────────────
 * The admin surface for biometric terminals (ZKTeco-style + simulators):
 * device registry CRUD, connectivity tests, manual "Sync now" (through the
 * campus bridge at BIOMETRIC_BRIDGE_URL), staff↔device-user mappings and the
 * raw punch / sync journals. The automatic path (bridge scheduler →
 * /api/biometric/poll → /api/biometric/ingest) needs none of this — these
 * routes are the human console on top. */

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

const BRIDGE = process.env.BIOMETRIC_BRIDGE_URL ?? "http://127.0.0.1:3010";
const DEVICE_KINDS = ["FINGERPRINT", "FACE", "CARD", "MULTI"];
const DEVICE_MODES = ["ZKTECO_TCP", "SIMULATED"];

const str = (v: unknown, max = 120): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length && t.length <= max ? t : null;
};
const iso = (d: Date | string | null | undefined) => {
  if (!d) return null;
  const date = d instanceof Date ? d : new Date(d);
  return isNaN(date.getTime()) ? null : date.toISOString();
};

async function bridgeCall(path: string, body: unknown, timeoutMs = 12_000): Promise<{ ok: true; data: any } | { ok: false; error: string }> {
  try {
    const res = await fetch(`${BRIDGE}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data?.error ?? `bridge HTTP ${res.status}` };
    return { ok: true, data };
  } catch (e: any) {
    return { ok: false, error: e?.name === "TimeoutError" ? "bridge timeout" : "campus bridge not reachable" };
  }
}

// ── GET /api/school/[id]/ops/biometric — the console board ──
async function GET_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const auth = await opsAuth(req, schoolId, "GET", { perms: ["biometric.view"] });
  if (!auth.ok) return auth.res;

  const [devices, recentPunches, syncLogs, staff] = await Promise.all([
    db.biometricDevice.findMany({
      where: { schoolId },
      orderBy: { createdAt: "asc" },
      include: {
        _count: { select: { mappings: true, punches: true } },
      },
    }),
    db.biometricPunch.findMany({
      where: { schoolId },
      orderBy: { punchedAt: "desc" },
      take: 40,
      include: {
        staff: { select: { fullName: true, staffCode: true, role: true } },
        device: { select: { name: true } },
      },
    }),
    db.biometricSyncLog.findMany({
      where: { schoolId },
      orderBy: { startedAt: "desc" },
      take: 15,
      include: { device: { select: { name: true } } },
    }),
    db.staff.findMany({
      where: { schoolId, active: true },
      select: { id: true, fullName: true, role: true, staffCode: true, category: true, position: true },
      orderBy: { fullName: "asc" },
    }),
  ]);

  // today's punch stats per device (the live tile numbers)
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const [punchesToday, mappings] = await Promise.all([
    db.biometricPunch.count({ where: { schoolId, punchedAt: { gte: dayStart } } }),
    db.biometricMapping.findMany({ where: { schoolId }, include: { staff: { select: { fullName: true, staffCode: true, role: true } } } }),
  ]);

  // unmapped device users (punched in the last 14 days, no staff link)
  const since = new Date(Date.now() - 14 * 86_400_000);
  const unmappedRows = await db.biometricPunch.groupBy({
    by: ["deviceId", "deviceUserId"],
    where: { schoolId, staffId: null, punchedAt: { gte: since } },
    _count: { _all: true },
    _max: { punchedAt: true },
  });

  return NextResponse.json({
    devices: devices.map((d) => ({
      id: d.id,
      name: d.name,
      kind: d.kind,
      mode: d.mode,
      location: d.location,
      host: d.host,
      port: d.port,
      serialNo: d.serialNo,
      userCount: d.userCount,
      ingestKey: d.ingestKey,
      status: d.status,
      lastSyncAt: iso(d.lastSyncAt),
      lastPunchAt: iso(d.lastPunchAt),
      punchCount: d.punchCount,
      active: d.active,
      mappings: d._count.mappings,
      createdAt: iso(d.createdAt),
    })),
    punchesToday,
    punches: recentPunches.map((p) => ({
      id: p.id,
      deviceName: p.device?.name ?? "—",
      deviceUserId: p.deviceUserId,
      staffName: p.staff?.fullName ?? null,
      staffCode: p.staff?.staffCode ?? null,
      punchedAt: iso(p.punchedAt),
      verifyMode: p.verifyMode,
      direction: p.direction,
    })),
    syncLogs: syncLogs.map((l) => ({
      id: l.id,
      deviceName: l.device?.name ?? "—",
      startedAt: iso(l.startedAt),
      finishedAt: iso(l.finishedAt),
      pulled: l.pulled,
      imported: l.imported,
      skipped: l.skipped,
      status: l.status,
      message: l.message,
    })),
    mappings: mappings.map((m) => ({
      id: m.id,
      deviceId: m.deviceId,
      deviceUserId: m.deviceUserId,
      staffId: m.staffId,
      staffName: m.staff?.fullName ?? "",
      staffCode: m.staff?.staffCode ?? null,
      staffRole: m.staff?.role ?? null,
    })),
    staff,
    unmapped: unmappedRows.map((u) => ({
      deviceId: u.deviceId,
      deviceUserId: u.deviceUserId,
      punches: u._count._all,
      lastSeen: iso(u._max.punchedAt),
    })),
  });
}

// ── POST /api/school/[id]/ops/biometric — console actions ──
async function POST_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const auth = await opsAuth(req, schoolId, "POST", { perms: ["biometric.manage"] });
  if (!auth.ok) return auth.res;
  const user = auth.user;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return bad("Invalid JSON");
  }
  const action = typeof body.action === "string" ? body.action : "";

  /* ── device registry ── */
  if (action === "createDevice") {
    const name = str(body.name);
    if (!name) return bad("Device name is required");
    const mode = str(body.mode, 20)?.toUpperCase() ?? "ZKTECO_TCP";
    if (!DEVICE_MODES.includes(mode)) return bad("Unknown device mode");
    const kind = str(body.kind, 20)?.toUpperCase() ?? "FINGERPRINT";
    if (!DEVICE_KINDS.includes(kind)) return bad("Unknown device kind");
    const host = str(body.host, 100);
    const port = Number(body.port ?? 4370);
    if (mode === "ZKTECO_TCP" && !host) return bad("Terminal IP/host is required for TCP devices");
    if (!Number.isInteger(port) || port < 1 || port > 65535) return bad("Invalid port");

    const device = await db.biometricDevice.create({
      data: { schoolId, name, kind, mode, host: mode === "ZKTECO_TCP" ? host : null, port, location: str(body.location, 120) },
    });
    void audit({
      schoolId, actor: { id: user.id, fullName: user.fullName, role: user.role }, action: "CREATE",
      entityType: "BiometricDevice", entityId: device.id, entityLabel: device.name,
      summary: `Registered biometric terminal "${device.name}" (${mode})`, req,
    });
    return NextResponse.json({ ok: true, id: device.id, ingestKey: device.ingestKey });
  }

  if (action === "updateDevice") {
    const device = await deviceAtSchool(schoolId, str(body.id));
    if (!device) return bad("Device not found", 404);
    const patch: Record<string, unknown> = {};
    const name = str(body.name);
    if (name) patch.name = name;
    const kind = str(body.kind, 20)?.toUpperCase();
    if (kind) { if (!DEVICE_KINDS.includes(kind)) return bad("Unknown device kind"); patch.kind = kind; }
    const mode = str(body.mode, 20)?.toUpperCase();
    if (mode) {
      if (!DEVICE_MODES.includes(mode)) return bad("Unknown device mode");
      patch.mode = mode;
      patch.host = mode === "ZKTECO_TCP" ? str(body.host, 100) ?? device.host : null;
    } else if (body.host !== undefined) {
      patch.host = str(body.host, 100);
    }
    if (body.port !== undefined) {
      const port = Number(body.port);
      if (!Number.isInteger(port) || port < 1 || port > 65535) return bad("Invalid port");
      patch.port = port;
    }
    if (body.location !== undefined) patch.location = str(body.location, 120);
    if (typeof body.active === "boolean") patch.active = body.active;
    await db.biometricDevice.update({ where: { id: device.id }, data: patch as never });
    return NextResponse.json({ ok: true });
  }

  if (action === "deleteDevice") {
    const device = await deviceAtSchool(schoolId, str(body.id));
    if (!device) return bad("Device not found", 404);
    await db.biometricDevice.delete({ where: { id: device.id } });
    void audit({
      schoolId, actor: { id: user.id, fullName: user.fullName, role: user.role }, action: "DELETE",
      entityType: "BiometricDevice", entityId: device.id, entityLabel: device.name,
      summary: `Removed biometric terminal "${device.name}" (punches kept, registers keep their clock-ins)`, req,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "rotateKey") {
    const device = await deviceAtSchool(schoolId, str(body.id));
    if (!device) return bad("Device not found", 404);
    const key = crypto.randomUUID().replace(/-/g, "").slice(0, 24);
    await db.biometricDevice.update({ where: { id: device.id }, data: { ingestKey: key } });
    void audit({
      schoolId, actor: { id: user.id, fullName: user.fullName, role: user.role }, action: "UPDATE",
      entityType: "BiometricDevice", entityId: device.id, entityLabel: device.name,
      summary: `Rotated the ingest key for "${device.name}"`, req,
    });
    return NextResponse.json({ ok: true, ingestKey: key });
  }

  /* ── bridge actions ── */
  if (action === "test") {
    const device = await deviceAtSchool(schoolId, str(body.id));
    if (!device) return bad("Device not found", 404);
    const users = await db.biometricMapping.findMany({ where: { deviceId: device.id }, select: { deviceUserId: true } });
    const r = await bridgeCall("/test", {
      device: { mode: device.mode, host: device.host, port: device.port },
      users: users.map((u) => u.deviceUserId),
    }, 10_000);
    if (!r.ok) {
      await db.biometricDevice.update({ where: { id: device.id }, data: { status: "ERROR" } }).catch(() => null);
      return NextResponse.json({ error: `Connection test failed — ${r.error}`, hint: "Is the campus bridge (mini-services/biometric-sync) running?" }, { status: 502 });
    }
    await db.biometricDevice.update({
      where: { id: device.id },
      data: {
        status: "ONLINE",
        serialNo: str(r.data.serial, 60) ?? device.serialNo,
        firmware: str(r.data.firmware, 60) ?? device.firmware,
        userCount: Number.isInteger(r.data.userCount) ? r.data.userCount : device.userCount,
      },
    }).catch(() => null);
    return NextResponse.json({ ok: true, serial: r.data.serial ?? null, userCount: r.data.userCount ?? null });
  }

  if (action === "syncNow") {
    const startedAt = new Date();
    const device = await deviceAtSchool(schoolId, str(body.id));
    if (!device) return bad("Device not found", 404);
    const users = await db.biometricMapping.findMany({ where: { deviceId: device.id }, select: { deviceUserId: true } });
    const r = await bridgeCall("/sync", {
      device: { id: device.id, name: device.name, mode: device.mode, host: device.host, port: device.port },
      users: users.map((u) => u.deviceUserId),
      since: device.lastPunchAt?.toISOString() ?? null,
    }, 20_000);

    if (!r.ok) {
      await logSync(device, startedAt, { pulled: 0, imported: 0, skipped: 0, unmapped: 0, updatedRegisters: 0 }, "ERROR", r.error).catch(() => null);
      await db.biometricDevice.update({ where: { id: device.id }, data: { status: "ERROR" } }).catch(() => null);
      return NextResponse.json({ error: `Sync failed — ${r.error}`, hint: "Is the campus bridge (mini-services/biometric-sync) running?" }, { status: 502 });
    }

    const punches: InboundPunch[] = Array.isArray(r.data.punches)
      ? r.data.punches
          .map((p: any) => ({
            uid: String(p?.uid ?? "").trim(),
            at: new Date(p?.at),
            verify: typeof p?.verify === "string" ? p.verify : undefined,
          }))
          .filter((p: InboundPunch) => p.uid && !isNaN(p.at.getTime()))
      : [];

    const result = await applyPunches(device, punches);
    await logSync(device, startedAt, result, result.unmapped ? "PARTIAL" : "OK").catch(() => null);
    return NextResponse.json({ ok: true, ...result });
  }

  /* ── mappings ── */
  if (action === "saveMapping") {
    const deviceId = str(body.deviceId);
    const deviceUserId = str(body.deviceUserId, 32);
    const staffId = str(body.staffId);
    if (!deviceId || !deviceUserId || !staffId) return bad("Device, device user ID and staff member are required");
    const device = await deviceAtSchool(schoolId, deviceId);
    if (!device) return bad("Device not found", 404);
    const staff = await db.staff.findUnique({ where: { id: staffId }, select: { id: true, schoolId: true, fullName: true } });
    if (!staff || staff.schoolId !== schoolId) return bad("Staff member not found at this school", 404);

    const row = await db.biometricMapping.upsert({
      where: { deviceId_deviceUserId: { deviceId, deviceUserId } },
      update: { staffId },
      create: { schoolId, deviceId, deviceUserId, staffId },
      include: { staff: { select: { fullName: true } } },
    });
    void audit({
      schoolId, actor: { id: user.id, fullName: user.fullName, role: user.role }, action: "UPDATE",
      entityType: "BiometricMapping", entityId: row.id, entityLabel: `${deviceUserId} → ${staff.fullName}`,
      summary: `Mapped device user ${deviceUserId} on "${device.name}" to ${staff.fullName}`, req,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "deleteMapping") {
    const row = await db.biometricMapping.findUnique({ where: { id: str(body.id) ?? "" }, include: { device: true } });
    if (!row || row.schoolId !== schoolId) return bad("Mapping not found", 404);
    await db.biometricMapping.delete({ where: { id: row.id } });
    void audit({
      schoolId, actor: { id: user.id, fullName: user.fullName, role: user.role }, action: "DELETE",
      entityType: "BiometricMapping", entityId: row.id, entityLabel: `${row.deviceUserId} → unlinked`,
      summary: `Unmapped device user ${row.deviceUserId} from "${row.device?.name ?? "terminal"}"`, req,
    });
    return NextResponse.json({ ok: true });
  }

  return bad("Unknown action");
}

async function deviceAtSchool(schoolId: string, id: string | null) {
  if (!id) return null;
  const d = await db.biometricDevice.findUnique({ where: { id } });
  return d && d.schoolId === schoolId ? d : null;
}

export const GET = tenantRoute(GET_impl);
export const POST = tenantRoute(POST_impl);
