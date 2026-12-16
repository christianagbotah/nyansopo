# Wave 139 — help content, screenshots & the closing gate

**Date:** 2026-12-16 · **Branch:** main · **Status:** shipped

- 4 Help Center guides with real screenshots captured live at 1440×900:
  biometric terminals (staff), device-user mapping (mappings tab), the
  camera wall (campus, incl. RTSP transcode guidance), the Command
  Center (getting started). VLM-verified each capture shows the real
  screen, not a loading state.
- DEPLOY.md: campus-hardware section — bridge env (BIOMETRIC_SERVICE_KEY,
  MAIN_APP_URL, POLL_SECONDS, ZK_TRANSPORT), the HTTP-push ingest contract
  for bridge-less devices, simulator note, CCTV RTSP→HLS transcode step.
- CHANGELOG: campus-intelligence era section.
- Turbopack memory limit 1664→2048 — the app-shell graph outgrew 1664 on
  cold compiles (boot-die OOM loop); verified the cold compile completes
  at 2048 with the browser closed. .next wiped twice: the first wipe hit
  a corrupted turbo-tasks database from an OOM-killed compile (Rust
  panic "database failed") — full wipe + clean boot resolved it.

## Screenshot procedure (for future waves)

1. Warm routes with curl BEFORE opening the browser (module chunks
   compile on browser request — curl can't warm those).
2. One browser pass: sign in → navigate → capture → close.
3. VLM-verify the capture shows the real module, not a loading screen.
4. pkill lingering chrome after agent-browser close (the daemon keeps
   ~400MB resident otherwise).
