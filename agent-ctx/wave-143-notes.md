# Wave 143 — Production-Readiness Module Testing (Session 1)

Date: 2026-12-20 (00:30–01:45 UTC+8)
Owner request: "start testing each module and see if the app is production ready"

## What was done

1. **Ops groundwork (the hard part)**: the 4 GB sandbox cannot finish `next build`
   (Turbopack native compile memory exceeds the box — kernel OOM at ~3.0–3.2 GB
   anon-rss across 8+ attempts, webpack mode also killed). Fix: ci.yml now publishes
   the standalone production bundle as a CI artifact (`nyansapo-standalone`,
   7-day retention); `scripts/prod-server-from-ci.sh` downloads + extracts it.
   Commit 6205216 (CI green, run 50514218862).

2. **Production server under test**: CI-built standalone (`bun .next/standalone/server.js`,
   PG 5433, wave 142 = 6205216). Boot: Ready in 126 ms, landing 200 in 4.8 ms,
   server RSS 272 MB steady through the whole session (dev-mode Turbopack was 2.5 GB
   and OOM-flapping).

3. **Module sweep (session 1 — smoke)**: headless Chromium, login as head@nyansapo.gh
   (Golden Excellence Academy), navigated every nav entry via the ⌘K command palette:
   - Landing page: title + zero console errors
   - Login → console render: zero errors
   - **53/53 nav modules** render their primary view (incl. 4 Cashier tabs)
   - **5/5 public routes**: /site/GEA, /appoint/GEA, /invoice/{id}, /pay/{ref} (+API) → 200;
     /statement/{bogus} → graceful 404 "invalid"
   - **Zero console errors across ~60 navigations** (cumulative `agent-browser errors`)

4. **Deliverables**: `download/Nyansapo-Production-Readiness-Test-Tracker.xlsx`
   (Sheet 1 smoke results 62/62 PASS · Sheet 2 deep-test plan 47 items PENDING ·
   Sheet 3 session log). Evidence screenshots: `agent-ctx/w143-*.png` (19).
   Sweep helpers: `scripts/sweep-module.sh`, `scripts/verify-module.sh`,
   `scripts/verify-exact.sh`.

## Testing gotchas (recorded for future sessions)

- Nav refs shift on every module render (lazy re-render) → ref-race clicks land
  on the wrong item. Use the command palette (Ctrl+K, fill combobox ref, Enter)
  or exact-option clicks.
- cmdk ranks fuzzy: typing "Attendance" selects "Staff Attendance & Duty" first —
  exact-match option clicks required for ambiguous labels.
- PageTransition keeps the outgoing module mounted briefly → h1 extraction can
  read a stale heading; long-settle + main-region text is the truthful check.

## Next (batch 2 — deep functional tests)

47-item plan lives in the tracker (Sheet 2): fee chain, attendance marks, gradebook
publish, payroll run, MoMo link→pay→auto-apply, offline sync, RBAC per-role gating,
multi-tenant isolation, print suite, mobile/PWA viewport, load checks.
