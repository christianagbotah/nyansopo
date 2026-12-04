# Wave 83 — AI Early-Warning Radar

## What it is
The head teacher's at-risk console. The dormant deterministic risk engine
(`src/lib/risk.ts` — previously dead code: nothing ever computed RiskScore
rows, so the Students API `risk` field and AI-insights highRisk list were
always empty) is now wired live and extended:

- **Engine (deterministic, explainable)** — per ACTIVE learner of the
  current term: fee arrears ratio (written-off excluded), attendance rate
  (SICK/EXCUSED days excluded from the denominator), active StudentFlags,
  current-term TermResult average, term-over-term grade drop (prior term =
  same academic year, previous sequence), discipline INCIDENT cases in the
  last 30 days. New factor-aware recommendation: the dominant driver dictates
  the first action (arrears > attendance > trend > grades > conduct > flags).
- **Scores persisted** (MODERATE+ rows per term) so Students ▸ detail,
  `[resource]` overview counts and the AI-insights snapshot read live data.
- **AI layer (grounded, with fallbacks)** — POST `action:"narrate"` returns a
  cohort reading + one concrete action per top-12 learner, STRICT JSON from
  GLM over verified signals only; `action:"draft-sms"` drafts a ≤320-char
  guardian SMS with the learner's own figures and school sign-off. Both fall
  back to deterministic text if the SDK fails or JSON parsing fails.

## Files
- `src/lib/risk.ts` — engine v2 (factor-aware, +conduct/+trend factors)
- `src/app/api/school/[id]/ops/early-warning/route.ts` — GET (radar+persist),
  POST narrate / draft-sms; opsAuth GET perms ["ai.use"], POST rate-limited
  15/min/user via wave-82 `rateLimit`
- `src/components/modules/early-warning.tsx` — module UI
- Registrations: store.ts `ModuleId "radar"` · app-shell.tsx (Radar icon,
  SCHOOL_NAV Academic after Results, dynamic import, render switch) ·
  page-index.ts `pg-radar` · rbac.ts `radar: ["ai.use"]`

## UI
StatCards (scanned / critical / high / on-watch) · AI cohort reading card
(source badge: AI·grounded vs engine fallback) · level filter + search ·
ranked table (learner, RiskPill score, signal chips, first action = AI
action else engine, guardian SMS) · SMS dialog (editable draft, char count,
guardian phone, copy, deep-link to SMS Centre) · max-h scroll table with
sticky header, nice-scroll.

## Verified live (browser + curl, 2026-12-02)
- GET: 126 scanned → 4 CRITICAL / 27 HIGH / 32 MODERATE / 63 LOW; top
  learner Fiifi Nyarko 83 (arrears ₵2,810, 80% att., 64% avg, 1 case)
- factor-aware engine text confirmed ("Immediate guardian conference
  required — agree a signed payment plan…; watch the register…")
- narrate: narrativeSource "ai", 12 grounded actions (e.g. "Schedule
  emergency conference with Fiifi's guardian … GHS 2,810 arrears.")
- draft-sms: grounded AI SMS (₵2,460 + 80% att.) with guardian phone
- browser: demo head login → radar module → AI reading rendered → SMS dialog
  (213 chars · AI draft) → copy toast → Critical filter (4 rows) → search
  (Fiifi → 1 row) → zero console errors → desktop + mobile screenshots
  (`agent-ctx/w83-radar-*.png`) · lint clean

## Ops notes from this session (3 rollbacks + 1 discovery)
- Rollbacks #12/#13 rewound HEAD to wave-62 twice; #13 also rewound the
  LOCAL remote-tracking ref, so `git reset --hard origin/main` without a
  fresh `git fetch` lands on wave-62 and silently discards tracked-file
  edits. **Always `git fetch origin` immediately before any reset** (reapplied
  store/app-shell edits after losing them once; untracked new files survive).
- The same rollback wiped node_modules + the PG cluster (auto-restored by
  safety-net) and killed the dev server/watchdog; `setsid nohup
  watchdog-loop.sh` restarts the revival loop.
- **Session 401 bug found & fixed**: per-process random SESSION_SECRET +
  Turbopack hot reload = login and API route bundles can hold different
  module instances (different secrets) → fresh cookies rejected. Fix: stable
  sandbox `SESSION_SECRET` added to the `dev` script in package.json.
- Wave-83 code reached origin via safety-net auto-commits (18fb57a, 0741d10);
  this commit adds notes + screenshots.
