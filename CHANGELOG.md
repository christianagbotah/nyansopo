# Changelog

All notable changes to **Nyansapo — the School Management Cloud for Ghana**.
Dates are UTC. The project delivers in numbered *waves* (feature increments);
this file is the curated record — the full commit log has the details.

**At release time** (deploy/README §6): copy the current era's section under a
new heading of the form `## [vX.Y.Z] — YYYY-MM-DD` at the top of this file —
release CI extracts exactly that section as the GitHub release notes.

## Production-readiness era — waves 110–127 (2026-12-14 → 2026-12-16)

The push from "feature-complete" to "professionally deployable".

### Added
- **Deployment kit** (`deploy/`): turn-key VPS bring-up — bootstrap.sh
  (Bun + PostgreSQL 17 + Caddy + systemd + readiness gate), documented
  production env, service unit, edge config.
- **Post-deploy smoke kit** (`deploy/smoke.sh` + runbook §4b): 14 black-box
  probes over the live origin — health+DB, landing render, edge headers &
  compression, real login, session + tenant-scoped reads, public school
  site, PWA assets, branded 404. Zero = green, non-zero names the failure.
- **SEO**: dynamic `/sitemap.xml` (landing + every published school site,
  same query the page itself runs) and origin-aware `/robots.ts` with
  tokened transaction pages kept out of the index.
- **Help Center** (waves 123–124): 34 task guides inside the app (F1),
  each with a real screenshot of the exact screen it walks through.
- **Platform money ledger**: the MoMo payment *is* the activation switch —
  SaaS subscriptions activated by confirmed payment.
- **Parent Open Day + bulk guardian portal provisioning** (wave 124).

### Fixed
- **The 4.9GB `.git` diet** (wave 125): daily safety-net commits had swept
  ~20MB cluster backups into *every* daily commit (110 blobs, ~2GB+);
  history rewritten clean (160MB), `/backups/` gitignored, and the disk
  pressure loop that kept purging the dev environment closed for good.
- Self-healing PG launcher (one implementation, honest exit codes),
  recycle-proof credential storage (PAT reseeds via cron payload, never
  tracked), print-engine honesty pack (DUPLICATE on every style, no fake
  zeros, no negative terminal bills), cashier-first mobile ergonomics,
  3.7× faster dev restarts, hydration-mismatch-on-reload (zero console
  errors), zero-error TypeScript bar restored and wired into the safety net.

## SaaS control-plane era — waves 89–124 (2026-12-01 → 2026-12-14)

### Added
- **Database-per-tenant SaaS**: signup wizard → tenant provisioning →
  dedicated Postgres per customer school; session cookie resolves tenant;
  one server process serves every school.
- **SaaS billing engine**: plans, subscriptions, trials, provider keys
  from the admin UI, Platform Billing console (MRR/trial/overdue).
- **Self-service onboarding** + schema-aware bulk import + trial
  enforcement; tenant subdomains via Cloudflare (live-checked).
- **True native shells**: Capacitor Android/iOS projects + Electron-style
  desktop; tag-driven CI builds installers (release.yml).
- **CI on GitHub Actions**: lint + typecheck + production build + env
  readiness report on every push (postgres service, both schemas).
- **Security hardening era-closer (wave 82 + audit)**: scrypt password
  hashing (transparent legacy migration), signed HTTP-only session
  cookies, IP rate limits, generic login errors, webhook signature
  verification, demo credentials behind opt-in flag, platform-operator
  audit trail, edge headers (nosniff, HSTS, permissions-policy).
- **Strict legacy print templates**: the old CI3 system's exact
  tabulation sheets, ID cards and print templates as verbatim CSS ports.
- **AI suite**: Early-Warning Radar (arrears + attendance + flags), exam
  paper studio, report-card remark writer, voice studio, Ask-Nyansapo
  copilot on every page.
- **WhatsApp channel** for receipts, absence alerts, results & bills;
  multi-gateway collections (Hubtel + Paystack + Flutterwave); the cedi
  glyph guaranteed across platforms.
- **Offline & sync loop closed**: offline data pack, sync center,
  hardened flush, installable PWA polish.

### Fixed
- 360px phone-viewport sweep across all 157 pages (no horizontal
  overflow), OOM watchdog war (two-front: kernel band + safety valve),
  print-portal engine, fees statement actionability, portal navigation
  dedupe, audit-harness tooling, deep-rollback rescues after sandbox
  rollbacks.

## School-operations era — waves 20–62 (2026-11-12 → 2026-12-02)

### Added
- **Academics**: Ghana BECE-style term results & report cards (30/70
  split, positions, grade codes, best-six aggregate, 3 sheet styles),
  results governance (submit → approve → lock), promotion board & class
  rollover, transcripts, exam timetable & invigilation dockets, exam hall
  & seating planner, online exams (all question types + live monitor),
  homework & assignments, GES/Cambridge/IB curriculum framework library
  (291 strands) with framework-aligned lesson notes, SBA.
- **Guidance & welfare**: confidential Guidance & Counselling unit,
  health clinic & SHEP screenings, discipline & conduct, clubs &
  societies, early-warning flags.
- **Administration**: front-office books (appointments, visitors with
  arrival alerts), staff attendance & duty, certificates & documents
  drawer, GES EMIS annual return + NTC/CPD teacher licences, WAEC
  candidacy, alumni register, Nyansapo Office (per-school file manager),
  public school websites at `/site/{code}` with terms/privacy/DPA pages.
- **Money**: payment plans (installments — the Ghanaian way), library
  fines & overdue chase, transport fleet & compliance, budgets & fiscal
  years, double-entry accounts, benefit register, financial alerts,
  collection-efficiency rankings, drive-list debtors board.
- **Siren suite** (waves 55–62): timetabled bells with day profiles,
  custom tone uploads, AI Emergency Command + multilingual PA.
- **Ops backbone**: audit trail, backups (cold snapshot + off-site),
  cluster durability, relocatable self-bootstrapping PG, snapshot-restore
  safety net after the first live data incident.

## Legacy-parity era — waves 1–19 (2026-10-30 → 2026-11-12)

The founding contract: everything the legacy CI3/iEduPro systems did,
rebuilt properly — plus PostgreSQL 17 migration, full RBAC with
role-based portals (iEduPro admin levels 1–5), role-scoped navigation,
fee-collection portal parity, daily-fee rates & discount profiles,
Hubtel SMS + MoMo, media blob storage, real SMS gateways (ARKESEL,
TERMII), PWA, theming engine, notification centre, ⌘K command palette,
admission wizard, and the public guardian invoice statement link.

## Genesis (2026-10-30)

`Initial commit` — Nyansapo begins: admissions, fees, attendance,
gradebook, reports, transfers, GNACOPS hierarchy.
