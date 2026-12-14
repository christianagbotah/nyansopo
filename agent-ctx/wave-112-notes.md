# Wave 112 — SaaS tenancy hardening: the day the database-per-school promise actually became true

Date: 2026-12-11 · Session: "go on" (SaaS multi-tenant wave 111+ continuation)
Commits: wave 112 (afef482), wave 112a (safety-net bootstrap), wave 112b (package-scope leaks), wave 112c (tree reconciliation, 199 files)

## Environment after the recycle

The sandbox recycle had wiped: `.git` (rewound to wave-62 lineage), `node_modules`,
and **all PostgreSQL databases except a Dec-11-00:00 backup of the main `nyansapo` DB**
(the cluster tar predates the control-plane wave, so `nyansapo_control`,
`nyansapo_template`, tenant DBs were gone). Recovery steps that worked:

1. `bash .zscripts/pg-start.sh` — bootstrapped a fresh PG 17 cluster (initdb)
2. `bash scripts/pg/restore-cluster.sh` — restored main DB (10 schools). NOTE: it
   reports `fail empty-data (schools=0)` when `@prisma/client` isn't installed
   (the catch swallows MODULE_NOT_FOUND as 0) — `bun install` first.
3. `.env` reset to `postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public`
4. Watchdog loop restarted (`nohup bash .zscripts/watchdog-loop.sh &`)

## THE BUG (found by live probe, `/api/debug-als` — deleted after)

Wave 111 believed ambient tenancy survived `getUser()` into route handlers via a
React `cache()` store (`tenant-req.ts`). It does not. Probe results:

- `AsyncLocalStorage.enterWith` inside a callee (getUser) does **not** scope the
  caller's continuation — the handler's own `db.*` calls fell back to the main DB.
  Verified: tenant session's `/api/context` returned `schools: 0` (tenant school id
  filtered against the MAIN database) while getUser's internal queries DID hit the
  tenant DB (the user was found — the account exists only in the tenant DB).
- React `cache()` is **unavailable inside callees** on this Next 16.1.3/Turbopack
  runtime (`cacheAvailableAtEntry: true`, `insideCallee.cache: false`) — so the
  wave-111 cache-store channel never received the context at all.

## THE FIX — `src/lib/tenantRoute` (tenant-route.ts)

`tenantRoute(handler)` resolves the session tenant as an explicit VALUE
(`resolveSessionTenant`: cookie → verifySessionToken → control plane → tenant
client, SUSPENDED refused) and runs the handler inside
`AsyncLocalStorage.run(ctx, fn)` — the context exists **before** the first line of
handler code, so Node's own async semantics scope every await/helper/lib `db` call
inside. No route body changed.

Deployment: `scripts/wrap-tenant-routes.mjs` — TypeScript-compiler-API codemod
(AST, not regex: brace counting lost to a 1,284-line catch-all). Rewrites
`export async function GET(...)` → `async function GET_impl(...)` +
`export const GET = tenantRoute(GET_impl);` in a single back-to-front pass over
original offsets. Idempotent; `--unwrap` reverses. **91 route files / 157
handlers wrapped.** Deliberately excluded (11): `auth` + `onboard` (enter tenancy
themselves, verified working), `public/*` + `webhooks/*` (no session).

Codemod lessons (both bugs hit and fixed in-session):
- offsets must be applied back-to-front against the ORIGINAL text, or multi-verb
  files splice into their own bodies (safely aborted before writing)
- the rename must slice the whole `export async function NAME` head, not just
  `export `, or the signature head glues (`GET_implasync function GET(`)
- `tenantRoute`'s generic must type its ctx as `any` or strictFunctionTypes pushes
  every export to `unknown` (209 validator errors → 0)

## Control-plane bootstrap — `prisma/seed-control.ts` (`bun run seed:control`)

Idempotent: creates `nyansapo_control`, pushes `prisma/control.prisma`, seeds the
**package → module matrix** (the user's core ask) and the DEMO tenant row:

| Package | ₵/student/term | Modules | Notable contents |
|---|---|---|---|
| Starter | 6.00 | 21 | dashboard, students, admissions, classes, attendance, gradebook, reports, results, exams, fees, homework, timetable, portal, messages, sms, certificates, daily, rbac, settings, billing, setup |
| Growth | 12.00 | 52 | + finance, budget, payroll, inventory, library, transport, boarding, discipline, health, clubs, staffduty, frontoffice, momo, accounts, cashier, conductor, staffhub, curriculum, ai, office, website, siren, campus, staffcpd, counsel, shop, alumni, audit, sync, waec, branches |
| Association | 25.00 | 56 | + association, radar, emis, providers |

Demo tenant row: `kind=DEMO, dbName=nyansapo, slug=demo` — demo users are NOT in
UserIndex, so they fall through to the main client with plan=null (everything).
`scripts/pg/init-control.sh` (whitelisted past `/scripts/pg/*` gitignore) wraps
seed-control + template warm-up for the safety-net's step 3a-2 (which referenced
this script since wave 111 without it existing — CONTROL=failed every cycle).

## Browser E2E (agent-browser, all verified)

1. Landing → "Start free trial" → wizard: 3 packages render from control plane
2. Signed up "Bright Future Academy" → **nyansapo_t_e2everify2 provisioned**, auto-login
3. Sidebar = exactly the 21 Starter modules (no payroll/inventory/finance/AI/siren/website…)
4. Trial banner: "Starter trial — 4 days left · Trial ends 15 Dec" (GES term-end aware)
5. Platform Billing console: plans/subscriptions/invoices tabs, per-student pricing
6. Post-signup setup wizard completed (profile → web address → calendar → import)
7. Write isolation: classroom created via tenant session landed ONLY in
   `nyansapo_t_e2everify`; main DB untouched (0 matches)
8. Demo regression: national@nyansapo.gh → 10 schools, plan=null, everything unlocked

## Leaks found & fixed (wave 112b)

- `Branch Console` + `Provider Settings` pushed into the sidebar for every
  GROUP_OWNER regardless of package → now plan-gated (billing stays universal)
- AI launcher trio (header button / copilot sparkles / floating copilot) visible
  for Starter → all three respect the package scope now
- Growth package gains `branches` (52) to match its "Unlimited students & branches" bullet

## Still open (next waves)

- Server-side module gating: opsAuth enforces subscription expiry (402) but not
  per-module plan membership; UI-hide is the only module gate at the API layer
- Operator console for the control plane (tenant list, suspend/activate/upgrade,
  trial-end sweeps — control Tenant.status is only consulted for SUSPENDED today)
- `nyansapo` (main DB) still hosts the 10 demo schools + platform staff; migration
  of any real customer school from the pre-SaaS era into its own DB is a script
  away but not needed until one exists
- **Push blocker stands**: both GitHub tokens dead → waves 112/112a/112b/112c are
  local commits (verified `git log`); rescue = fetch → reset onto origin/main
  (wave-109 `8e4a057`) → replay → push, the moment a fresh token arrives

## Verification artifacts

- `TSC=ok` (full-project typecheck via `.zscripts/typecheck.sh`)
- lint clean on all touched files (pre-existing generated-client noise untouched)
- cluster backup taken AFTER the SaaS layer existed: `backups/latest-cluster.tar.gz`
  22.4 MB (includes nyansapo_control, nyansapo_template, nyansapo_t_e2everify)
- probe route deleted; codemod kept (idempotent re-runnable)
