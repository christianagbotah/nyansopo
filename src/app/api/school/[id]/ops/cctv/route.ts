import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { opsAuth } from "@/lib/ops-auth";
import { audit } from "@/lib/audit";

/* ── Wave 137 · Campus Cameras API — the camera wall + security feed ────
 * Camera registry (HLS / MJPEG / simulated streams) and the security
 * event ticker. Stream playback happens in the browser (hls.js for HLS,
 * <img> for MJPEG, the canvas simulator for demo cameras); RTSP-only
 * cameras reach the wall through the documented transcode step
 * (go2rtc/mediamtx → HLS) because browsers cannot speak RTSP. */

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
const STREAM_TYPES = ["HLS", "MJPEG", "SIMULATED"];
const EVENT_KINDS = ["MOTION", "CAMERA_ONLINE", "CAMERA_OFFLINE", "TAMPER", "DOOR_ACCESS"];

const str = (v: unknown, max = 160): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length && t.length <= max ? t : null;
};
const iso = (d: Date | string | null | undefined) => {
  if (!d) return null;
  const date = d instanceof Date ? d : new Date(d);
  return isNaN(date.getTime()) ? null : date.toISOString();
};

// ── GET — the wall + the feed ──
async function GET_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const auth = await opsAuth(req, schoolId, "GET", { perms: ["cctv.view"] });
  if (!auth.ok) return auth.res;

  const [cameras, events] = await Promise.all([
    db.cctvCamera.findMany({ where: { schoolId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    db.cctvEvent.findMany({
      where: { schoolId },
      orderBy: { at: "desc" },
      take: 30,
      include: { camera: { select: { name: true, zone: true } } },
    }),
  ]);

  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const eventsToday = await db.cctvEvent.count({ where: { schoolId, at: { gte: dayStart } } });

  return NextResponse.json({
    cameras: cameras.map((c) => ({
      id: c.id,
      name: c.name,
      zone: c.zone,
      streamType: c.streamType,
      streamUrl: c.streamUrl,
      // a simulated camera is by definition "live" — it plays in every browser
      status: c.streamType === "SIMULATED" ? (c.active ? "ONLINE" : "OFFLINE") : c.status,
      lastSeenAt: iso(c.lastSeenAt),
      sortOrder: c.sortOrder,
      active: c.active,
    })),
    events: events.map((e) => ({
      id: e.id,
      kind: e.kind,
      detail: e.detail,
      at: iso(e.at),
      cameraName: e.camera?.name ?? null,
      zone: e.camera?.zone ?? null,
    })),
    eventsToday,
  });
}

// ── POST — registry + event actions ──
async function POST_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const auth = await opsAuth(req, schoolId, "POST", { perms: ["cctv.manage"] });
  if (!auth.ok) return auth.res;
  const user = auth.user;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return bad("Invalid JSON");
  }
  const action = typeof body.action === "string" ? body.action : "";

  if (action === "saveCamera") {
    const name = str(body.name);
    if (!name) return bad("Camera name is required");
    const streamType = str(body.streamType, 12)?.toUpperCase() ?? "SIMULATED";
    if (!STREAM_TYPES.includes(streamType)) return bad("Unknown stream type");
    const streamUrl = str(body.streamUrl, 500);
    if (streamType === "HLS" && !streamUrl) return bad("An .m3u8 stream URL is required for HLS cameras");
    if (streamType === "MJPEG" && !streamUrl) return bad("A stream URL is required for MJPEG cameras");

    const patch = {
      name,
      zone: str(body.zone, 80),
      streamType,
      streamUrl: streamType === "SIMULATED" ? null : streamUrl,
      sortOrder: Number.isInteger(Number(body.sortOrder)) ? Number(body.sortOrder) : 0,
      ...(typeof body.active === "boolean" ? { active: body.active } : {}),
    };

    const existing = str(body.id)
      ? await db.cctvCamera.findUnique({ where: { id: str(body.id) ?? "" } })
      : null;
    if (existing && existing.schoolId !== schoolId) return bad("Camera not found", 404);

    const camera = existing
      ? await db.cctvCamera.update({ where: { id: existing.id }, data: patch as never })
      : await db.cctvCamera.create({ data: { schoolId, ...patch } as never });

    void audit({
      schoolId,
      actor: { id: user.id, fullName: user.fullName, role: user.role },
      action: existing ? "UPDATE" : "CREATE",
      entityType: "CctvCamera",
      entityId: camera.id,
      entityLabel: camera.name,
      summary: `${existing ? "Updated" : "Registered"} camera "${camera.name}" (${streamType})`,
      req,
    });
    return NextResponse.json({ ok: true, id: camera.id });
  }

  if (action === "deleteCamera") {
    const camera = await db.cctvCamera.findUnique({ where: { id: str(body.id) ?? "" } });
    if (!camera || camera.schoolId !== schoolId) return bad("Camera not found", 404);
    await db.cctvCamera.delete({ where: { id: camera.id } });
    void audit({
      schoolId,
      actor: { id: user.id, fullName: user.fullName, role: user.role },
      action: "DELETE",
      entityType: "CctvCamera",
      entityId: camera.id,
      entityLabel: camera.name,
      summary: `Removed camera "${camera.name}" (events kept)`,
      req,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "reportEvent") {
    // camera-scoped event (motion from an NVR, door access from the terminals)
    const kind = str(body.kind, 24)?.toUpperCase();
    if (!kind || !EVENT_KINDS.includes(kind)) return bad("Unknown event kind");
    let cameraId = str(body.cameraId, 40);
    if (cameraId) {
      const camera = await db.cctvCamera.findUnique({ where: { id: cameraId } });
      if (!camera || camera.schoolId !== schoolId) return bad("Camera not found", 404);
    } else {
      cameraId = null;
    }
    const ev = await db.cctvEvent.create({
      data: { schoolId, cameraId, kind, detail: str(body.detail, 240) },
    });
    return NextResponse.json({ ok: true, id: ev.id });
  }

  if (action === "heartbeat") {
    // an NVR/gateway posts camera liveness; status flips emit feed events
    const camera = await db.cctvCamera.findUnique({ where: { id: str(body.cameraId) ?? "" } });
    if (!camera || camera.schoolId !== schoolId) return bad("Camera not found", 404);
    const online = body.online !== false;
    const patch: Record<string, unknown> = { lastSeenAt: new Date() };
    if (camera.status !== (online ? "ONLINE" : "OFFLINE")) {
      patch.status = online ? "ONLINE" : "OFFLINE";
      await db.cctvEvent.create({
        data: { schoolId, cameraId: camera.id, kind: online ? "CAMERA_ONLINE" : "CAMERA_OFFLINE", detail: `${camera.name} is ${online ? "back online" : "not responding"}` },
      });
    }
    await db.cctvCamera.update({ where: { id: camera.id }, data: patch as never });
    return NextResponse.json({ ok: true });
  }

  return bad("Unknown action");
}

export const GET = tenantRoute(GET_impl);
export const POST = tenantRoute(POST_impl);
