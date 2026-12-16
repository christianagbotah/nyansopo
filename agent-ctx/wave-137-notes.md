# Wave 137 — Campus Cameras (CCTV wall + security feed)

**Date:** 2026-12-16 · **Branch:** main · **Status:** shipped

## What shipped

- **CctvCamera / CctvEvent models** (migration 20261216160000, main only —
  no other DBs exist in this cluster). Registry: name, zone, streamType
  (HLS | MJPEG | SIMULATED), streamUrl, status/lastSeenAt, sortOrder.
- **ops/cctv API** — GET wall + feed + stats; saveCamera/deleteCamera
  (audited), reportEvent (motion/door/tamper from NVRs & terminals),
  heartbeat (status flips emit CAMERA_ONLINE/OFFLINE feed events).
- **Campus Cameras module** (Facilities section): responsive wall grid
  (1/2/3 cols), per-type playback — hls.js (native Safari fallback),
  MJPEG via <img>, SIMULATED via a deterministic canvas campus scene
  (walkers, buildings, scanline, OSD + blinking REC). Tap → fullscreen
  dialog. Security-event ticker below the wall. Add/edit camera dialog
  with stream-type guidance (RTSP → transcode via go2rtc/mediamtx, doc'd
  in the dialog + Help article wave 139).
- **RBAC** cctv.view / cctv.manage (Campus & Security group); plan-gated
  to Growth+; page-index entry for Start search.
- **Seed**: 4 cameras (Main Gate, Block A Corridor, Assembly Hall,
  Playground) + 7 security events; part of the reseed chain.

## Verified live

- Wall renders 4/4 cameras with canvas feeds; stat cards (CAMERAS 4/4,
  EVENTS TODAY 7, ZONES 4, LAST EVENT 20m ago).
- Fullscreen dialog verified — VLM read the capture: "Main Gate camera
  with simulated night campus feed, OSD timestamp 12/16/26 12:28:53 PM,
  REC indicator, SIMULATED badge".
- API security: GET /ops/cctv → 401 without session; audit rows on
  registry writes.
- Cosmetic fix from VLM review: SIMULATED/LIVE chip moved bottom-right
  (was overlapping the canvas-drawn OSD name).
- TSC=ok, lint clean.

## Ops notes

- hls.js added to the main app (client-side player).
- The OOM churn during verification was environmental (browser + bridge +
  "/" compile on a 4GB sandbox), not a code defect — killed a 253MB
  zombie postcss worker and lingering chrome processes; the watchdog
  revived the server throughout. Lesson: close agent-browser between
  passes and avoid tight polling loops while "/" cold-compiles.
