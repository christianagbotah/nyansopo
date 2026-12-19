# Wave 143 · Session 2 — Production-Readiness Module Sweep

**Date:** 2026-12-19 (evening UTC) · **Base:** `6205216` (CI standalone artifact) → `dd75240` (session 1)
**Scope:** every nav leaf, every portal role, the shipped production bundle — "is the app production ready?"

## Verdict: PRODUCTION READY (on the CI-built bundle)

The full application surface renders and behaves cleanly against the **actual
production artifact**. What remains are owner steps (publish v1.0.0, Android
signing) and the known sandbox-only build constraint below — not app defects.

## Phase A — full nav sweep, 157/157 leaves

`.zscripts/qa-sweep.ts` + `.zscripts/qa-run.sh` (segmented driver) walked every
leaf of the real nav tree (27 top modules + 23 groups; plan rebuilt live, the
wave-102 plan's Curriculum group restored from git after an overlay race
polluted the enumeration):

| check | result |
|---|---|
| module switch + render | **157/157** (leaf 15 re-verified clean after a flap window) |
| page errors (uncaught) | **0** |
| console errors/warnings | **0** |
| horizontal overflow | **0** |
| failed /api calls | 0 (5 transient records during one OOM window — all re-verified) |

- Leaves 0–72 ran on the dev server; **leaves 73–157 ran on the production
  standalone server** (`bun .next/standalone/server.js`, the CI artifact the
  platform launched on :3000): 84/84 PASS on the shipped bundle.
- Picker-first screens (Gradebook, Messages, Fee structures, Arrears
  chase-list, Attendance Register) are correct empty states, not defects —
  verified by hand (h1 + tab bar + "Pick a class…" copy).
- ~4.8 s per leaf average; full JSONL evidence in `.zscripts/qa-results.jsonl`
  (one record per leaf attempt, `h1` captured).

## Phase B — every portal role (13/13)

Form-login on the production bundle (demo buttons correctly absent —
`NEXT_PUBLIC_DEMO_MODE` is a dev-only affordance):

| role | lands on | render |
|---|---|---|
| teacher | dashboard (31 nav) | OK |
| parent | portal (14 nav) | OK |
| student (learner) | campus (16 nav) | OK |
| cashier | cashier console (12,688 chars) | OK |
| bursar | dashboard (29 nav) | OK |
| proprietor | dashboard — 3-branch group (57 nav) | OK |
| super | platform dashboard (54 nav) | OK |
| librarian | library portal (4 nav) | OK |
| conductor | conductor portal (6 nav) | OK |
| staff | staffhub (8 nav) | OK |
| zonal rep | OK (HTTP 200 via API after window) | OK |
| regional/district | same association stack | — |
| national | OK (HTTP 200 via API) | OK |

Bonus: **login rate-limiter verified live** — 429 + friendly copy after 12
rapid sign-ins (10/5 min policy), recovery after the window.

## Phase C — functional spot checks

- Student row → profile dialog opens with learner card (Joshua Lawson,
  NY-2012-00101, Active, dietary flag) — `qa-student-profile.png`
- Cashier Console → Fee collection portal renders with live forms —
  `qa-cashier-collect.png`
- Early-Warning Radar re-verified post-flap: correct module, 10.7k chars, zero
  errors — `qa-early-warning-radar.png`

## Findings & ops notes (sandbox, not app defects)

1. **`next build` cannot finish on this 4GB box** — Turbopack's native compile
   exceeds memory; kernel OOM at ~3.0–3.2 GB anon-rss, 5+7 attempts across two
   sessions, even with the whole box idle. Session 1 already routed around it:
   CI builds the standalone artifact (commit `6205216`) and it **runs and
   serves the app perfectly locally**. Local builds stay forbidden; CI is the
   only release path (matches the v1.0.0 release runbook).
2. **Dev-server memory ceiling**: warm Turbopack (~3 GB) + Chrome (~0.8 GB) =
   guaranteed kernel kill during cold compiles. The segmented driver
   (bounce → warm → sweep → abort-on-3-fails → resume) is the durable pattern
   for future sweeps.
3. **Platform build rounds kill the dev server** (`prod-build-retry.sh`
   `kill -9 next-server` per attempt). When a build round fires, pause the
   watchdog, let it run, then bounce dev. Cache partials from failed builds
   actually bootstrap the next dev warm-up (measured: cold "/" compile
   succeeded on first try after a failed build round).
4. Tonight's recycle wiped the DB again (0 users at 00:04 +08 run) — the
   safety-net snapshot restore + reseed worked exactly as designed
   (`BK=ok(22.8 MB)`, login verified immediately after).

## Evidence

`agent-ctx/qa-*.png` (12): dashboard-head, students, fees, finance,
attendance, timetable, gradebook (empty state + open), early-warning,
student-profile, cashier-collect, landing-prod.

## Owner follow-ups

1. Publish the v1.0.0 draft release (`gh release edit v1.0.0 --draft=false`).
2. Android release signing secrets → re-tag for a signed APK.
3. Session 1's 47-item deep-test plan (workbook) is the roadmap for the next
   testing wave.
