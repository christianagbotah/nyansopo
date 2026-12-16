/* ── Wave 137 · CCTV demo seed — the camera wall + security events ───────
 * Idempotent: four simulated cameras (gate, corridor, assembly hall,
 * playground) for the demo school plus a small history of security
 * events so the ticker has content. Real cameras register from the
 * console (HLS/MJPEG URLs); the simulated feeds render in-browser.
 *
 * Run: bun prisma/seed-cctv.ts   (also part of scripts/reseed-chain.sh) */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient({ datasources: { db: { url: "postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public" } } });

const CAMS: { name: string; zone: string; sortOrder: number }[] = [
  { name: "Main Gate", zone: "Perimeter", sortOrder: 1 },
  { name: "Block A Corridor", zone: "Block A", sortOrder: 2 },
  { name: "Assembly Hall", zone: "Main Building", sortOrder: 3 },
  { name: "Playground", zone: "Yard", sortOrder: 4 },
];

const EVENTS: { cam: string; kind: string; detail: string; minutesAgo: number }[] = [
  { cam: "Main Gate", kind: "DOOR_ACCESS", detail: "Staff entrance terminal unlocked the gate for late arrivals", minutesAgo: 14 },
  { cam: "Playground", kind: "MOTION", detail: "Movement detected outside break hours", minutesAgo: 38 },
  { cam: "Main Gate", kind: "MOTION", detail: "Vehicle at the gate", minutesAgo: 52 },
  { cam: "Block A Corridor", kind: "MOTION", detail: "Learners returning to class after break", minutesAgo: 71 },
  { cam: "Assembly Hall", kind: "CAMERA_ONLINE", detail: "Assembly Hall is back online", minutesAgo: 96 },
  { cam: "Assembly Hall", kind: "CAMERA_OFFLINE", detail: "Assembly Hall stopped responding (power dip)", minutesAgo: 104 },
  { cam: "Main Gate", kind: "DOOR_ACCESS", detail: "Morning gate open — face terminal clock-ins", minutesAgo: 300 },
];

async function main() {
  const school = await db.school.findFirst({ where: { name: { contains: "Golden" } } });
  if (!school) { console.log("no demo school — skipping"); return; }

  for (const c of CAMS) {
    const existing = await db.cctvCamera.findFirst({ where: { schoolId: school.id, name: c.name } });
    if (!existing) {
      await db.cctvCamera.create({
        data: { schoolId: school.id, name: c.name, zone: c.zone, streamType: "SIMULATED", status: "OFFLINE", sortOrder: c.sortOrder, lastSeenAt: new Date() },
      });
    } else {
      await db.cctvCamera.update({ where: { id: existing.id }, data: { lastSeenAt: existing.lastSeenAt ?? new Date() } });
    }
  }

  const camRows = await db.cctvCamera.findMany({ where: { schoolId: school.id } });
  const byName = new Map(camRows.map((c) => [c.name, c]));

  const haveEvents = await db.cctvEvent.count({ where: { schoolId: school.id } });
  if (!haveEvents) {
    for (const e of EVENTS) {
      const cam = byName.get(e.cam);
      await db.cctvEvent.create({
        data: {
          schoolId: school.id,
          cameraId: cam?.id ?? null,
          kind: e.kind,
          detail: e.detail,
          at: new Date(Date.now() - e.minutesAgo * 60_000),
        },
      });
    }
  }
  console.log(`cctv seed complete — ${camRows.length} cameras + ${EVENTS.length} security events for ${school.name}`);
}

main().finally(() => db.$disconnect());
