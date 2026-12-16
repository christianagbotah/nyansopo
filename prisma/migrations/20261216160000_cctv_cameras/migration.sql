-- Wave 137 · campus cameras — the CCTV registry (HLS / MJPEG / simulated
-- streams) + the security event ticker (motion, camera up/down, tamper,
-- door access from the biometric terminals).

CREATE TABLE "CctvCamera" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "zone" TEXT,
    "streamType" TEXT NOT NULL DEFAULT 'SIMULATED',
    "streamUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OFFLINE',
    "lastSeenAt" TIMESTAMP(3),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CctvCamera_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CctvEvent" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "cameraId" TEXT,
    "kind" TEXT NOT NULL,
    "detail" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CctvEvent_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "CctvCamera" ADD CONSTRAINT "CctvCamera_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CctvEvent" ADD CONSTRAINT "CctvEvent_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CctvEvent" ADD CONSTRAINT "CctvEvent_cameraId_fkey"
    FOREIGN KEY ("cameraId") REFERENCES "CctvCamera"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "CctvCamera_schoolId_active_idx" ON "CctvCamera"("schoolId", "active");
CREATE INDEX "CctvEvent_schoolId_at_idx" ON "CctvEvent"("schoolId", "at");
