# Wave 124 — the Help Center gets real screenshots

**Date:** 2026-12-15 · **Branch:** main · **Status:** shipped

## What this wave is

Wave 123 shipped the Help Center (34 task guides) with deep-links but zero
imagery. Wave 124 gives every guide a **real screenshot of the exact screen it
walks through** — captured live on the app, not mocked.

## Screenshots

- 33 PNGs in `public/help/`, one per unique (module, tab) pair the 34 guides
  target (`cashier` hosts two guides; `fees` has four tab shots + a default).
- Captured with agent-browser at a fixed **1440×900** viewport as the demo
  Head of School (two exceptions captured as Super Admin where the screen is
  Level-1-only: Backups, Users & Access).
- Naming convention is deterministic: `/help/<module>[-<tab>].png`. The
  component derives the path from `article.module`/`article.tab`
  (`helpShotPath` in `help-content.ts`) — 34 guides and 33 shots stay in
  lockstep with zero per-article upkeep.

## Reader UX

- Every guide renders a **figure**: the screenshot (16:10, lazy-loaded, real
  alt text) with a caption bar — `Real screen · <Module> [— <tab> tab]` and an
  **Enlarge** affordance.
- **Lightbox**: click opens a `sm:max-w-5xl` Dialog with the full-size shot and
  a caption footer ("Esc closes"). Alt text and sr-only DialogTitle for a11y.
- **Esc is now three-stage** (window-capture handler, see below):
  1. lightbox open → closes only the lightbox (Radix topmost-layer handles it)
  2. reader → returns to the guide list (our handler holds the drawer)
  3. list → closes the drawer (Radix Sheet)

## Bugs found & fixed along the way

1. **`DEEPLINK_MODULES` was missing `setup` and `shop`** (rbac.ts) — URL deep
   links to the Setup Wizard and the POS were silently ignored on page load
   (vs wave-61's "every module" claim).
2. **Gradebook ignored `tab=sba`** deep links (only portfolio/analytics were
   wired) — the Help Center's SBA guide landed on the wrong tab.
3. **Attendance ignored `tab=register|analytics`** — the two attendance guides
   landed on the default tab.
4. **Honesty fixes in articles**: Backups and Users & Access tabs are
   Level-1-only (`backup.manage` / `rbac.manage` are excluded from
   SCHOOL_ADMIN). Both guides now carry a "Don't see the tab?" tip naming the
   Super Admin / Proprietor account; the backups step no longer claims "the
   head/backup role sees this page".
5. **Esc vs Radix nesting**: with the lightbox added, the reader's Esc handler
   (document capture) raced Radix's layer handler (also document capture,
   registered earlier). The handler moved to **window capture** — one hop
   earlier in the capture path — so "reader → list" holds, Radix keeps its
   topmost-layer semantics for the lightbox, and the Sheet still closes from
   the list.
6. **Pre-existing type errors fixed (26)** — the repo wasn't actually
   TSC-clean: 21 navTarget-narrowing errors across 8 modules (alumni,
   association-portal, library-portal, momo-payments, shop-portal, sms-center,
   staff-portal, transport) got `navTarget?.tab &&` guards; 3 API-route errors
   (parents, rbac) used `tenant.id` instead of `tenant.tenant.id` on
   TenantContext.

## Ops notes (the dev server kept dying)

- `tsc --noEmit` OOMs at Node's default heap on this 4 GB box — run with
  `NODE_OPTIONS=--max-old-space-size=3072`.
- Repeated restarts corrupted the Turbopack cache: the server silently died
  mid-compile of `/` with no OOM and no log. **`rm -rf .next`** fixed it.
- `bash .zscripts/dev.sh` must be launched detached (`nohup … &`) — a bare `&`
  gets SIGHUP'd when the spawning shell exits, and the script's EXIT trap then
  kills the dev server it just started.
- First post-restart login burst (many `/api/*` compiles at once) can kill the
  server once; the second load is warm and stable.

## Verification (agent-browser, live)

- F1 → list (On this page / For your role) → search "SBA" → reader shows the
  Gradebook SBA screenshot + caption + deep-link; steps & tip intact.
- Lightbox opens full-width (1024px), Esc closes only the lightbox.
- Three-stage Esc verified (reader → list → close).
- `bun run lint` clean; `tsc --noEmit` → **0 errors**; zero browser
  console/page errors.
- All 33 PNGs visually inspected via the Read tool — correct screen, correct
  tab, no error toasts, no landing-page captures.
