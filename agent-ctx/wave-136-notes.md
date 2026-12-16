# Wave 136 — Biometric teacher attendance (ZKTeco & compatible)

**Date:** 2026-12-16 · **Branch:** main · **Status:** shipped end-to-end

## What shipped

Professional biometric attendance for teachers/staff, the way Ghanaian
schools actually buy it: a ZKTeco-style terminal (fingerprint / face /
card) at the staff entrance, wired into the cloud.

1. **Terminal registry** — BiometricDevice rows (kind FINGERPRINT/FACE/
   CARD/MULTI, mode ZKTECO_TCP or SIMULATED, host:port, per-device
   `ingestKey`), console UI under People → Attendance Devices.
2. **Campus bridge** (`mini-services/biometric-sync`, port 3010, own bun
   project, dev.sh auto-discovers it) — the school-side link: scheduler
   polls `GET /api/biometric/poll` (x-service-key = BIOMETRIC_SERVICE_KEY,
   provider-key resolvable, DB-first/env-fallback) every 45s, pulls
   punches off each terminal via the ZK wire protocol (zklib 0.2.11,
   TCP/UDP 4370 — iClock/SpeedFace/K40 family), pushes them to
   `POST /api/biometric/ingest` with the device key. /test + /sync are
   also called synchronously by the console's Test / Sync now buttons.
3. **Simulator mode** — deterministic punches (FNV-1a seeded per
   user+day+slot): ~90% arrive 06:20–07:57, stragglers 08:05–08:44, 75%
   clock out 15:30–16:45, weekends off. Re-syncs feed identical
   punchKeys → dedupe, never double-marks.
4. **Ingest core** (`src/lib/biometric.ts`) — punchKey dedupe
   (device:uid:epochSec), mapping resolution, register application:
   first punch of day = clock-in (GES 08:00 → LATE), AFTERNOON-only
   clock-out updates (a second morning punch at another terminal is not
   an early departure), biometric never overwrites a manual LEAVE/OFF,
   a manual ABSENT is repaired by a physical punch. Sync journal per
   device (pulled/imported/skipped/unmapped + status).
5. **Staff register integration** — StaffAttendance.source + deviceId;
   the register tab shows a fingerprint glyph on biometric clock-ins.
   RBAC: biometric.view/manage (Staff Operations group), plan-gated to
   Growth+ (55 modules now). Landing "Growth" copy mentions terminals.

## Verified live

- Bridge scheduler: 5 polls, both SIMULATED terminals ONLINE, 77 punches
  imported across 3 days; dedupe on re-poll (0 re-imported).
- Register rows auto-created: 07:26 → PRESENT, 08:15 → LATE, evening
  clock-outs land; second-morning-punch clock-out defect found in the
  browser-verification pass and fixed (noon rule), then re-verified.
- Console: 2/2 online, 18 punches today, 12 mapped, Test → "reachable"
  toast, Sync now journaled, punch log + sync journal render.
- Security: poll 401 without service key, ingest 401 with bogus device
  key, rate limits on both. TSC=ok, lint clean, no browser console
  errors. Screenshots: w136-devices.png / -360.png / -module.png.

## Ops notes

- `mini-services/biometric-sync/.env` (gitignored): BIOMETRIC_SERVICE_KEY
  (must match the main app's — set in root .env), MAIN_APP_URL,
  POLL_SECONDS, ZK_TRANSPORT (udp default; tcp for getAttendance-only
  firmwares per zklib's README).
- dev.sh's `start_mini_services` now auto-starts this service; logs at
  `.zscripts/mini-service-biometric-sync.log`.
- Root tsconfig excludes mini-services (own project, Bun types).
- The root .gitignore was blanket-ignoring /mini-services/ — replaced
  with per-service node_modules/.env ignores so the bridge ships.
- Hardware caveat: ZK protocol is zklib (battle-tested for getAttendance)
  but no physical terminal exists in this sandbox — on-site validation
  with a real iClock is the documented first-deploy step. Simulator mode
  exercises the identical pipeline.

## Environment incidents this wave (worth remembering)

- bun add inside mini-services hoists to the parent workspace when the
  service has no package.json yet — create package.json FIRST.
- The dev server died twice from prisma-generate mid-flight engine
  swaps (db:push while dev runs) and once from kernel OOM at ~3.1GB RSS
  (agent-browser Chrome resident). The watchdog loop is the designed
  revive; two watchdog instances racing cause restart churn — check
  `ps aux | rg watchdog` when the server flaps.
- A fresh sandbox starts with an EMPTY cluster: run
  `bash scripts/reseed-chain.sh` (now includes prisma/seed-biometric.ts)
  then `bun run seed:control`.
