# 89 — True native shells: Capacitor mobile + Electron desktop

## Context / honest audit

Wave 87-c shipped the installable **PWA** (manifest, sw v7, offline shell, install
prompts, icons). That is an app-like install, but NOT a native binary: no APK/IPA,
no Electron/Tauri wrapper. This wave closes that gap with real, build-ready native
projects. Compiled artifacts (APK/IPA/installers) require platform toolchains that
do not exist in this sandbox (no Android SDK, no Xcode, no reason to pull the
~100MB Electron binary just to not run it) — the projects here compile on any
machine that has them.

## What was built

### mobile/ — Capacitor (Android + iOS)

- Own package.json + lockfile (`@capacitor/core/android/ios/cli` 6.2.4), fully
  isolated from the Next.js app.
- `capacitor.config.ts`: appId `com.nyansapo.school`, appName "Nyansapo",
  backgroundColor #faf7f0 (brand background), androidScheme defaults, no mixed
  content. Server URL chosen at sync time via `NYANSAPO_SERVER_URL`
  (dev default `http://10.0.2.2:3000` = Android-emulator loopback to the host dev
  server; release: production https + `cleartext: false`).
- `android/` + `ios/` real native projects generated (`cap add android|ios`):
  Gradle/Kotlin project with `applicationId com.nyansapo.school` v1.0,
  Xcode workspace + Podfile + AppDelegate.swift.
- Assets: `assets/icon.png` (1024, lanczos-upscaled from public/icon-512.png) and
  `assets/splash.png` (2732, centered logo on brand background) composed with
  sharp, then `capacitor-assets generate` produced **87 Android** assets
  (mipmap-*, adaptive + round icons, port/land/day/night splash drawables) and
  **10 iOS** assets (AppIcon.appiconset + Splash.imageset).
- `www/` branded spinner stub (required webDir; real UI loads from server URL).
- README with dev-run, release-build, and icon-regen instructions.

### desktop/ — Electron

- Own package.json (`electron ^33`, `electron-builder ^25.6`, declared only —
  binary not installed in sandbox since it cannot run headless here).
- `main.js` (CommonJS, `node --check` clean): secure BrowserWindow
  (contextIsolation, nodeIntegration off, sandbox, spellcheck), 1280x800 /
  min 960x600, window bounds persisted in userData, single-instance lock with
  focus-restore (shared office machines), school-friendly application menu,
  external links (`target=_blank`) to system browser, branded offline retry
  screen on load failure. Server URL via `NYANSAPO_SERVER_URL`
  (default `http://localhost:3000`).
- `preload.js`: contextBridge exposing platform/versions only.
- `electron-builder.yml`: AppImage + deb (Linux), nsis (Windows), dmg (macOS),
  icon from `build/icon.png` (512).
- README with run + dist commands.

### Scope hygiene

- `eslint.config.mjs` ignores `mobile/**`, `desktop/**` (root lint covers the
  Next app; desktop main.js is deliberately CommonJS).
- `tsconfig.json` excludes `mobile`, `desktop`.
- `bun run lint` passes clean.

## Verification in-sandbox

- `cap add android|ios` succeeded; native trees + baked capacitor.config.json
  verified on disk (appId, server.url, icons).
- `node --check` on desktop main.js / preload.js.
- Lint clean; dev server up (see safety-net below).

## Ops incident healed in the same session (root cause + fix)

Between the 16:00 UTC green REPORT and this session, the sandbox `.git` metadata
was rolled back to a 2026-11-27 snapshot (HEAD = amended wave-62 `d669e98`,
stale `origin/main` = 71f823d, index stale, safety-net log gone) while the
working tree kept the latest files. The 16:00 REPORT (LOCAL=ORIGIN=24cbbe7) was
genuine at the time; the rollback happened after it.

Heal performed, zero data loss:
1. `git fetch` initially timed out at 60s — the missing delta was **923 MB**
   (waves 63-88 incl. committed binaries). Retried with a 9-minute window:
   completed, `origin/main` -> 24cbbe7.
2. 62 "deleted" files in the diff were an index illusion (untracked-on-disk,
   committed-on-remote). `git reset 24cbbe7` (mixed — HEAD+index only, working
   tree untouched) -> `git status` **completely clean**, proving tree == remote tip.
3. Safety-net re-run: PG=up, DB had been wiped by the same rollback and was
   auto-restored from the cluster snapshot (`SEEDED=restored` — verified 10
   schools / 432 students / 20 staff via SQL), fresh snapshot BK=ok,
   auto-commit pushed `5554cc0`, LOCAL==ORIGIN, SERVER=up.

## Addendum — rollback recurred, safety-net now self-heals

The `.git` metadata rolled back a SECOND time after this wave (HEAD rewound to
d669e98 again; GitHub unaffected at 287bcfe). Re-synced by fetch + mixed reset
(status clean, zero loss), and the root fix landed in the script itself:
`.zscripts/safety-net.sh` now runs a stale-git rescue on push failure — it
re-points the branch to origin/main ONLY when the working-tree content is
identical to origin/main (content check, not ancestry), so genuine unpushed
work can never be discarded. Recurrence cost drops to one longer REPORT line
instead of a DEGRADED run.
