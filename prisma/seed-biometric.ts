/* ── Wave 136 · Biometric demo seed — terminals + staff mappings ──────────
 * Idempotent: ensures two SIMULATED terminals for the demo school and maps
 * device user IDs (1001, 1002, …) onto the staff register. Punches are NOT
 * seeded here — the campus bridge (mini-services/biometric-sync) generates
 * them through the real pipeline: poll → simulate → ingest → register,
 * which exercises exactly the path a physical ZKTeco terminal takes.
 *
 * Run: bun prisma/seed-biometric.ts   (also part of scripts/reseed-chain.sh) */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient({ datasources: { db: { url: "postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public" } } });

async function ensureDevice(schoolId: string, name: string, kind: string, location: string) {
  const existing = await db.biometricDevice.findFirst({ where: { schoolId, name } });
  if (existing) return existing;
  return db.biometricDevice.create({ data: { schoolId, name, kind, mode: "SIMULATED", location, status: "OFFLINE" } });
}

async function main() {
  const school = await db.school.findFirst({ where: { name: { contains: "Golden" } } });
  if (!school) { console.log("no demo school — skipping"); return; }

  const staff = await db.staff.findMany({
    where: { schoolId: school.id, active: true },
    orderBy: { fullName: "asc" },
  });
  if (!staff.length) { console.log("no staff — skipping"); return; }

  // two terminals: fingerprint at the staff entrance, face at the main gate
  const entrance = await ensureDevice(school.id, "Staff Entrance Terminal", "FINGERPRINT", "Staff Room Door");
  const gate = await ensureDevice(school.id, "Main Gate Face Terminal", "FACE", "Main Gate");

  // map the first 12 staff (1001..) on the entrance terminal, first 6 (2001..) on the gate
  let mapped = 0;
  for (let i = 0; i < staff.length; i++) {
    const s = staff[i];
    if (i < 12) {
      await db.biometricMapping.upsert({
        where: { deviceId_deviceUserId: { deviceId: entrance.id, deviceUserId: String(1001 + i) } },
        update: { staffId: s.id },
        create: { schoolId: school.id, deviceId: entrance.id, deviceUserId: String(1001 + i), staffId: s.id },
      });
      mapped++;
    }
    if (i < 6) {
      await db.biometricMapping.upsert({
        where: { deviceId_deviceUserId: { deviceId: gate.id, deviceUserId: String(2001 + i) } },
        update: { staffId: s.id },
        create: { schoolId: school.id, deviceId: gate.id, deviceUserId: String(2001 + i), staffId: s.id },
      });
    }
  }
  console.log(`biometric seed complete — 2 terminals, ${mapped} staff mapped (entrance + gate) for ${school.name}`);
}

main().finally(() => db.$disconnect());
