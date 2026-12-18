# Wave 141 — v1.0.0: the first production release, cut and proven

**Date:** 2026-12-18 · **Branch:** main · **Status:** shipped (draft release pending owner publish)

The release runbook (deploy/README §6, wave 128) had never been exercised —
no `v*` tag had ever been pushed. Wave 140 closed the staff story, so the
next professional step was to cut v1.0.0 and let the pipeline prove itself.

## What shipped

- `CHANGELOG.md` gains `## [v1.0.0] — 2026-12-18` — a curated whole-platform
  summary (all eras, waves 1-140): the founding contract, academics, money,
  people, campus intelligence, channels & resilience, the SaaS, production
  posture. Release CI extracts exactly this section as the draft release body.
- Tag `v1.0.0` at the release commit; draft release created by CI with
  **five artifacts** (~380MB total):
  - `nyansapo-debug.apk` 14.9MB (Android; debug-signed — signing secrets
    absent, expected per runbook; release keystore is the owner's secret)
  - `Nyansapo.Setup.1.0.0.exe` 81.8MB (Windows NSIS)
  - `nyansapo-desktop_1.0.0_amd64.deb` 75.1MB (Linux deb)
  - `Nyansapo-1.0.0.AppImage` 108MB (Linux AppImage)
  - `Nyansapo-1.0.0-arm64.dmg` 98.3MB (macOS Apple Silicon)
- Release notes body patched onto the draft via API after a race left it
  empty (below). Draft left **unpublished** — publishing is the owner's
  step 4: `gh release edit v1.0.0 --draft=false`.

## The pipeline truth-finding (five tag runs, four commits of fixes)

The runbook was written but never run — the first real execution surfaced
five distinct gaps, each fixed and proven on the next run:

1. **`@capacitor/android` missing** — `cap add android` cannot scaffold
   without the platform package in the project ("You must install it in
   your project first"). Added `@capacitor/android@^9.2.0` +
   `@capacitor/core` aligned to 9.2.0; generated `/android` `/ios`
   now gitignored (CI builds them fresh per release).
2. **npx drift to electron-builder 26** — `npx --yes electron-builder`
   resolves to latest (26.18.0) whose schema rejects the v25-era config
   (`linux.desktop` must be null in 26). Pinned `electron-builder@25.1.8`.
3. **`^25.6.0` never existed** — the v25 line ends at 25.1.8; the floor
   in `desktop/package.json` was unresolvable (never surfaced because
   desktop deps are never installed outside CI). Fixed to `^25.1.8`.
4. **electron version must be fixed, not ranged** — with no node_modules
   present, electron-builder computes the dist version only from a fixed
   project version; `^33.0.0` died with "Cannot compute electron version".
   Pinned `electron: 33.4.11`.
5. **Two CI-graph bugs**: deb/FPM needs `homepage` + `author` in
   desktop/package.json; and the notes-extraction step ran under the
   job's `working-directory: desktop` — `CHANGELOG.md` invisible, and
   `RELEASE_NOTES.md` written where the attach step didn't look. Paths
   made `${GITHUB_WORKSPACE}`-absolute. Windows NSIS was already building
   green at this point.
6. **Release-creation race** — three desktop jobs + android attach all
   create/attach to the same tag's release concurrently; the bodyless
   android attach won and the notes were lost (softprops even logged
   "Removing duplicate draft release"). Fix: every attach step now carries
   `body_path: RELEASE_NOTES.md` (android gained the extraction step);
   plus `permissions: contents: write` at workflow level — without it the
   default GITHUB_TOKEN cannot create releases ("Resource not accessible
   by integration", surfaced on run 3 where the APK *built* but could not
   upload).

## Verification

- Final run (50255347188): **all four jobs green** — android APK, windows
  NSIS, linux AppImage+deb, macos dmg. Draft release v1.0.0 with all five
  assets + curated notes body (patched via API, 3167 bytes).
- Local gates after the dependency changes: eslint clean, TSC=ok via
  `.zscripts/typecheck.sh` (the raw `bun x tsc` OOMs at 2GB — the
  sandbox-surviving script with dev server paused is the only honest path).
- CI on main green on every push (50253083427, 50255336573).

## Notes for later agents

- To publish: `gh release edit v1.0.0 --draft=false` (or the UI) — owner's
  call, per deploy/README §6 step 4.
- Android release signing: set repo secrets `ANDROID_KEYSTORE_B64`,
  `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
  and re-tag to get a release-signed APK (currently debug-signed).
- The v1.0.0 tag was re-pointed 4 times before the run went green (draft
  never published, tag not immutable — acceptable pre-publish practice);
  future releases should aim for one tag per version.
- softprops/action-gh-release concurrent attach is racy on shared tags;
  every attach step carrying body_path is the cheap deterministic cure.
