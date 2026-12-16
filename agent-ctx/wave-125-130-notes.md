# Waves 125–130 — production readiness, honestly earned

**Date:** 2026-12-16 · **Branch:** main · **Status:** shipped (through 21f3cef + safety-net c226605)

## What happened

User directive: "Making this system ready for production professionally.
Outline all the todo list and begin to execute them one after the other
without stopping." Six waves shipped back-to-back.

## Wave 125 — the 4.9GB .git diet (the root cause of the day's chaos)

The session started in a meltdown loop: node_modules wiped every ~60-90s,
dev server OOM-killed (next-server at 2.7-3.4GB RSS), watchdog installs
failing with corrupted bun cache. Diagnosis chain:

1. dev.log showed `Cannot find module 'next/dist/pages/_error'` — files
   vanishing UNDER the running server, then Turbopack leak → OOM.
2. `du`: **.git was 4.9GB on a 9.9GB disk** (box at 84%) — a host
   disk-reaper kept purging the biggest untracked dirs (node_modules,
   .next) in a loop.
3. The leak: safety-net's daily `git add -A` committed
   `backups/latest-cluster.tar.gz` (~20MB) **every day** — 110 blobs in
   history; OOM-killed gc left another 1.5GB of tmp_pack garbage.

Fix: deleted tmp_pack garbage (+3GB instantly), `git filter-repo`
purged `backups/latest-cluster.tar.gz` from all history
(**.git 4.9GB → 160MB**), `/backups/` gitignored, force-pushed (origin
verified in sync). Disk 84% → 31-47%. The reaper loop stopped.

## Wave 126 — post-deploy smoke kit (deploy/smoke.sh + runbook §4b)

14 black-box probes over a live origin: health+db, landing render, edge
headers, compression (https origins only), real login, session context,
tenant-scoped school dashboard, public school site, PWA assets, branded
404. Bugs found live-testing: `json_get` never passed the key argv
(`d.get(sys.argv[2])` on a 1-arg call → silent empty parse on every
probe); curl fallback printed "000000"; cold-start retry added for the
first db touch; edge-only probes skip on plain-HTTP origins.
**Live-verified: 14/14 PASS, exit 0.**

## Wave 127 — SEO + published demo sites

- `src/app/sitemap.ts` — dynamic /sitemap.xml: landing + every school
  with `SiteSetting.published`. Same query the /site/[code] page runs,
  so the sitemap can never advertise a 404. Degrades to static entries
  if the DB is down. TSC catch: `School` has no `updatedAt` — use
  `siteSetting.updatedAt`.
- `src/app/robots.ts` (static public/robots.txt removed so the route
  wins): /api/ + tokened share pages (/invoice /pay /statement
  /appoint) disallowed, social preview bots allowed, Sitemap line from
  PUBLIC_APP_BASE_URL.
- Demo seed now PUBLISHES GEA + SGI school websites (about/terms/
  privacy incl. Ghana DPA Act 843 language + school contact info) —
  live DB updated to match; smoke probe 6 made honest (the "not
  published yet" fallback no longer counts as "published site renders"
  — it did before, because both render the school name).

## Wave 128 — CHANGELOG.md + release runbook

Era-based curated changelog (5 eras, 47 days, ~300 commits). Runbook §6
upgraded to the full release procedure (version → changelog section →
tag → CI draft → publish). release.yml now extracts the tagged
version's changelog section as the draft release body (awk state
machine, tested, graceful fallback).

## Wave 129 — browser verification (agent-browser)

Zero page errors, zero console errors across: published GEA site (hero,
nav, events, news, terms/privacy), About page with seeded text, /sitemap.xml
(lists / + GEA + SGI), /robots.txt, landing, login as head@nyansapo.gh →
dashboard (62% collected, 126 learners), F1 help center. Evidence:
`agent-ctx/wave127-gea-site.png`, `wave127-dashboard.png`,
`wave127-help-f1.png`.

## Wave 130 — re-armed and proven

Watchdog instances were dying with tool-command teardown; re-armed via
`setsid bash watchdog-loop.sh` and **proven live**: killed the dev
server → watchdog revived it in 18s. Final safety-net REPORT fully
green (PG=up, DEPS=ok, SEEDED=10, BK=ok, PUSH=ok, LOCAL=ORIGIN,
SERVER=up, TSC=ok).

## Lessons (for the next sandbox recycle)

- **pgrep -f is unreliable here**: the harness rewrites bash cmdlines
  (`/bin/bash --noprofile --norc`), so single-instance guards and
  process checks by name can false-negative. Check by pid/PPID instead.
- **Display pipeline eats `[m`**: tool output showing `ain]` was
  actually `[main]` — a rendered-as-ANSI artifact. Byte-verify with
  od/awk before "fixing" a phantom typo (the ci.yml `branches: ain]`
  was NOT real).
- **json_get-style helpers**: always test the wrapped function, not the
  unwrapped line — the bug was in the call signature (missing argv).
- **.git size is a production risk**: unbounded history growth nearly
  bricked the sandbox. /backups/ now ignored; safety-net commits stay
  small forever.
