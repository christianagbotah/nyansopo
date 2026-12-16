import { db } from "@/lib/db";

/* ── Wave 136 · Biometric punch application core ─────────────────────────
 * Shared by the device ingest API (/api/biometric/ingest — called by the
 * campus bridge and HTTP-push devices) and the admin "Sync now" action.
 *
 * Contract: a batch of punches arrives for one device (already validated
 * against the device's ingest key). Each punch is
 *   1. deduped — punchKey (device:uid:epochSec) is unique, so re-sent
 *      device logs (battery pulls, re-reads) skip silently;
 *   2. resolved — BiometricMapping(deviceId, deviceUserId) → staff member.
 *      Unmapped punches are still recorded (the punch log surfaces them so
 *      an admin can map the ID later) but do not touch the register;
 *   3. applied to the staff register — the FIRST punch of the day becomes
 *      the clock-in (GES 08:00 rule: on/before 08:00 = PRESENT, after =
 *      LATE), the LATEST punch updates the clock-out. A biometric punch
 *      never overwrites a manually marked LEAVE/OFF status; it does
 *      contradict-and-repair a manual ABSENT (the member was physically
 *      present).
 * ─────────────────────────────────────────────────────────────────────── */

export const LATE_AFTER_HOUR = 8; // GES punctuality rule — same as the manual register

export type InboundPunch = { uid: string; at: Date; verify?: string };

export type ApplyResult = {
  pulled: number;
  imported: number;
  skipped: number; // duplicates
  unmapped: number;
  updatedRegisters: number;
};

/** Normalise a device verify code onto our verify-mode vocabulary. */
export function normalizeVerify(v: unknown): "FINGER" | "FACE" | "CARD" | "PIN" | "UNKNOWN" {
  const s = typeof v === "string" ? v.trim().toUpperCase() : typeof v === "number" ? String(v) : "";
  if (["FINGER", "FINGERPRINT", "1"].includes(s)) return "FINGER";
  if (["FACE", "FACEPRINT", "15"].includes(s)) return "FACE";
  if (["CARD", "RFID", "2"].includes(s)) return "CARD";
  if (["PIN", "PASSWORD", "3"].includes(s)) return "PIN";
  return s ? "UNKNOWN" : "FINGER";
}

/** UTC-midnight Date for the calendar day a punch belongs to (Ghana = UTC+0). */
function dayOf(at: Date): Date {
  return new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
}

/** Apply one batch of punches for one device. Assumes schoolId matches device. */
export async function applyPunches(
  device: { id: string; schoolId: string; name: string },
  punches: InboundPunch[],
): Promise<ApplyResult> {
  const res: ApplyResult = { pulled: punches.length, imported: 0, skipped: 0, unmapped: 0, updatedRegisters: 0 };

  if (!punches.length) return res;

  // mappings for this device, loaded once
  const mappings = await db.biometricMapping.findMany({ where: { deviceId: device.id } });
  const uidToStaff = new Map(mappings.map((m) => [m.deviceUserId, m.staffId]));

  // chronological application — the first punch of the day must land first
  const ordered = [...punches].sort((a, b) => a.at.getTime() - b.at.getTime());

  for (const p of ordered) {
    const uid = String(p.uid).trim();
    if (!uid) { res.skipped++; continue; }
    const punchKey = `${device.id}:${uid}:${Math.floor(p.at.getTime() / 1000)}`;
    const staffId = uidToStaff.get(uid) ?? null;
    if (!staffId) res.unmapped++;

    // 1. raw punch row (dedupe) — skip the whole punch when it exists
    const existing = await db.biometricPunch.findUnique({ where: { punchKey } });
    if (existing) { res.skipped++; continue; }

    const day = dayOf(p.at);
    const isFirstOfDay = p.at.getUTCHours() < 12; // before noon → this is an arrival punch

    // direction: the register decides; the raw log keeps a simple heuristic
    await db.biometricPunch.create({
      data: {
        schoolId: device.schoolId,
        deviceId: device.id,
        deviceUserId: uid,
        staffId,
        punchedAt: p.at,
        punchKey,
        verifyMode: normalizeVerify(p.verify),
        direction: isFirstOfDay ? "IN" : "OUT",
      },
    });
    res.imported++;

    // 2. apply onto the register (mapped staff only)
    if (!staffId) continue;
    const row = await db.staffAttendance.findUnique({
      where: { staffId_date: { staffId, date: day } },
    });

    if (!row) {
      const late = p.at.getUTCHours() >= LATE_AFTER_HOUR;
      await db.staffAttendance.create({
        data: {
          schoolId: device.schoolId,
          staffId,
          date: day,
          status: late ? "LATE" : "PRESENT",
          clockIn: p.at,
          source: "BIOMETRIC",
          deviceId: device.id,
          markedByName: `${device.name} (auto)`,
          note: `Biometric punch ${p.at.toISOString().slice(11, 16)} UTC`,
        },
      });
      res.updatedRegisters++;
      continue;
    }

    // existing row — a punch fills the gaps, it never argues with a human status
    const patch: Record<string, unknown> = {};
    if (!row.clockIn) {
      patch.clockIn = p.at;
      // a manual ABSENT is contradicted by a physical punch
      if (row.status === "ABSENT") {
        patch.status = p.at.getUTCHours() >= LATE_AFTER_HOUR ? "LATE" : "PRESENT";
        patch.note = [row.note, "ABSENT repaired by biometric punch"].filter(Boolean).join(" · ");
      }
      patch.source = "BIOMETRIC";
      patch.deviceId = device.id;
    } else if (p.at.getUTCHours() >= 12) {
      // clock-out: only an AFTERNOON punch updates it — a second morning punch
      // (e.g. the same member crossing the gate terminal then the staff-room
      // terminal) must not read as an early departure (GES day ends mid-afternoon)
      if (!row.clockOut || p.at > row.clockOut) patch.clockOut = p.at;
    }
    if (Object.keys(patch).length) {
      await db.staffAttendance.update({ where: { id: row.id }, data: patch as never });
      if (row.status === "ABSENT" || !row.clockIn) res.updatedRegisters++;
    }
  }

  // device liveness + counters
  const newest = ordered[ordered.length - 1]?.at ?? null;
  await db.biometricDevice.update({
    where: { id: device.id },
    data: {
      status: "ONLINE",
      lastSyncAt: new Date(),
      ...(newest ? { lastPunchAt: newest } : {}),
      punchCount: { increment: res.imported },
    },
  });

  return res;
}

/** One journal row per sync — what the bridge/API did, per device. */
export async function logSync(
  device: { id: string; schoolId: string },
  startedAt: Date,
  r: ApplyResult,
  status: "OK" | "PARTIAL" | "ERROR",
  message?: string,
): Promise<void> {
  await db.biometricSyncLog.create({
    data: {
      schoolId: device.schoolId,
      deviceId: device.id,
      startedAt,
      finishedAt: new Date(),
      pulled: r.pulled,
      imported: r.imported,
      skipped: r.skipped,
      status,
      message: message ?? (r.unmapped ? `${r.unmapped} punch(es) from unmapped device users` : null),
    },
  });
}
