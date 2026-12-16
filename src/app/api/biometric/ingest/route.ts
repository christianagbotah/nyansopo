import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { applyPunches, logSync, type InboundPunch } from "@/lib/biometric";

/* ── Wave 136 · Biometric punch ingest — the device-facing API ──────────
 * Server-to-server: the campus bridge (mini-services/biometric-sync) and
 * HTTP-push capable terminals/gateways POST attendance punches here with
 * the device's ingest key (x-ingest-key). No session — the key IS the
 * credential, one per registered terminal (rotate from the admin console).
 *
 * Body:
 *   { "punches": [ { "uid": "1001", "at": "2026-12-16T07:42:00Z",
 *                    "verify": "FINGER" } ],          // verify optional
 *     "serial": "CJXX203260101" }                    // optional device report
 *
 * Responses are idempotent — re-sent device logs dedupe on punchKey, so a
 * gateway retrying after a network blip never double-marks the register. */
export async function POST(req: NextRequest) {
  const startedAt = new Date();
  const key = req.headers.get("x-ingest-key") ?? "";
  if (!key) return NextResponse.json({ error: "Missing x-ingest-key" }, { status: 401 });

  const device = await db.biometricDevice.findUnique({ where: { ingestKey: key } });
  if (!device || !device.active) {
    return NextResponse.json({ error: "Unknown or inactive device key" }, { status: 401 });
  }

  // bridge bursts: one poll cycle = one call per device — 120/5min is ample
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const rl = rateLimit(`biometric-ingest:${device.id}:${ip}`, 120, 5 * 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Too many ingest calls — retry later" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const punchesRaw = (body as { punches?: unknown })?.punches;
  if (!Array.isArray(punchesRaw) || punchesRaw.length > 2000) {
    return NextResponse.json({ error: "punches must be an array (max 2000)" }, { status: 400 });
  }

  const punches: InboundPunch[] = [];
  for (const raw of punchesRaw) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as { uid?: unknown; at?: unknown; verify?: unknown };
    const uid = typeof r.uid === "string" || typeof r.uid === "number" ? String(r.uid).trim() : "";
    if (!uid || uid.length > 32) continue;
    const at = typeof r.at === "string" ? new Date(r.at) : typeof r.at === "number" ? new Date(r.at) : null;
    if (!at || isNaN(at.getTime())) continue;
    if (at.getTime() > Date.now() + 5 * 60_000) continue; // badly-future clock → skip (device needs NTP)
    punches.push({ uid, at, verify: typeof r.verify === "string" ? r.verify : undefined });
  }

  let result;
  try {
    result = await applyPunches(device, punches);
  } catch (e) {
    await logSync(device, startedAt, { pulled: punches.length, imported: 0, skipped: 0, unmapped: 0, updatedRegisters: 0 }, "ERROR", String(e).slice(0, 300)).catch(() => null);
    await db.biometricDevice.update({ where: { id: device.id }, data: { status: "ERROR", lastSyncAt: new Date() } }).catch(() => null);
    return NextResponse.json({ error: "Ingest failed" }, { status: 500 });
  }

  await logSync(device, startedAt, result, result.unmapped ? "PARTIAL" : "OK").catch(() => null);

  if (result.imported > 0) {
    void audit({
      schoolId: device.schoolId,
      actor: { fullName: `${device.name} (terminal)`, role: "DEVICE" },
      action: "UPDATE",
      entityType: "StaffAttendance",
      entityId: device.id,
      entityLabel: device.name,
      summary: `Biometric sync imported ${result.imported} punch(es) from ${device.name}${result.unmapped ? ` — ${result.unmapped} unmapped` : ""}`,
      req,
    });
  }

  return NextResponse.json({ ok: true, ...result });
}
