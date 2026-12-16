-- Wave 136 · biometric attendance devices (ZKTeco & compatible) —
-- terminal registry, staff↔device-user mapping, raw punch log (deduped by
-- punchKey) and the sync journal. StaffAttendance learns WHERE a row came
-- from (manual register vs biometric clock-in/out).

-- ── staff register provenance ──
ALTER TABLE "StaffAttendance" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'MANUAL';
ALTER TABLE "StaffAttendance" ADD COLUMN "deviceId" TEXT;

-- ── the terminals ──
CREATE TABLE "BiometricDevice" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'FINGERPRINT',
    "mode" TEXT NOT NULL DEFAULT 'ZKTECO_TCP',
    "location" TEXT,
    "host" TEXT,
    "port" INTEGER NOT NULL DEFAULT 4370,
    "serialNo" TEXT,
    "firmware" TEXT,
    "userCount" INTEGER NOT NULL DEFAULT 0,
    "ingestKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OFFLINE',
    "lastSyncAt" TIMESTAMP(3),
    "lastPunchAt" TIMESTAMP(3),
    "punchCount" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BiometricDevice_pkey" PRIMARY KEY ("id")
);

-- ── device user ID → staff member ──
CREATE TABLE "BiometricMapping" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "deviceUserId" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BiometricMapping_pkey" PRIMARY KEY ("id")
);

-- ── raw punch log (first punch of the day = IN, later = OUT) ──
CREATE TABLE "BiometricPunch" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "deviceUserId" TEXT NOT NULL,
    "staffId" TEXT,
    "punchedAt" TIMESTAMP(3) NOT NULL,
    "punchKey" TEXT NOT NULL,
    "verifyMode" TEXT NOT NULL DEFAULT 'FINGER',
    "direction" TEXT NOT NULL DEFAULT 'IN',
    "ingestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BiometricPunch_pkey" PRIMARY KEY ("id")
);

-- ── sync journal (what the campus bridge did, per device) ──
CREATE TABLE "BiometricSyncLog" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3),
    "pulled" INTEGER NOT NULL DEFAULT 0,
    "imported" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'OK',
    "message" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BiometricSyncLog_pkey" PRIMARY KEY ("id")
);

-- ── foreign keys ──
ALTER TABLE "BiometricDevice" ADD CONSTRAINT "BiometricDevice_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BiometricMapping" ADD CONSTRAINT "BiometricMapping_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BiometricMapping" ADD CONSTRAINT "BiometricMapping_deviceId_fkey"
    FOREIGN KEY ("deviceId") REFERENCES "BiometricDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BiometricMapping" ADD CONSTRAINT "BiometricMapping_staffId_fkey"
    FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BiometricPunch" ADD CONSTRAINT "BiometricPunch_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BiometricPunch" ADD CONSTRAINT "BiometricPunch_deviceId_fkey"
    FOREIGN KEY ("deviceId") REFERENCES "BiometricDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BiometricPunch" ADD CONSTRAINT "BiometricPunch_staffId_fkey"
    FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BiometricSyncLog" ADD CONSTRAINT "BiometricSyncLog_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BiometricSyncLog" ADD CONSTRAINT "BiometricSyncLog_deviceId_fkey"
    FOREIGN KEY ("deviceId") REFERENCES "BiometricDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StaffAttendance" ADD CONSTRAINT "StaffAttendance_deviceId_fkey"
    FOREIGN KEY ("deviceId") REFERENCES "BiometricDevice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ── indexes & uniqueness ──
CREATE INDEX "BiometricDevice_schoolId_active_idx" ON "BiometricDevice"("schoolId", "active");
CREATE UNIQUE INDEX "BiometricDevice_ingestKey_key" ON "BiometricDevice"("ingestKey");
CREATE UNIQUE INDEX "BiometricMapping_deviceId_deviceUserId_key" ON "BiometricMapping"("deviceId", "deviceUserId");
CREATE INDEX "BiometricMapping_schoolId_staffId_idx" ON "BiometricMapping"("schoolId", "staffId");
CREATE UNIQUE INDEX "BiometricPunch_punchKey_key" ON "BiometricPunch"("punchKey");
CREATE INDEX "BiometricPunch_schoolId_punchedAt_idx" ON "BiometricPunch"("schoolId", "punchedAt");
CREATE INDEX "BiometricPunch_deviceId_punchedAt_idx" ON "BiometricPunch"("deviceId", "punchedAt");
CREATE INDEX "BiometricSyncLog_schoolId_startedAt_idx" ON "BiometricSyncLog"("schoolId", "startedAt");
