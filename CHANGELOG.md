# Changelog

All notable changes to **Nyansapo — the School Management Cloud for Ghana**.
Dates are UTC. The project delivers in numbered *waves* (feature increments);
this file is the curated record — the full commit log has the details.

**At release time** (deploy/README §6): copy the current era's section under a
new heading of the form `## [vX.Y.Z] — YYYY-MM-DD` at the top of this file —
release CI extracts exactly that section as the GitHub release notes.

## [v1.1.0] — 2026-12-24

Pilot-readiness release: the school can now reach the pocket, help is
inside the app for every role, a deep QA sweep closed the last functional
gaps, and the operator tooling for onboarding real schools shipped.

### Added
- **Pocket Alerts (wave 142)** — standard VAPID Web Push behind the
  notification bell's "Pocket alerts" toggle: payment collections
  (₵ amount, learner, receipt, balance — to `fees.view` users, the
  recording cashier excluded), visitor arrivals (to the visited staff
  member's portal account, alongside the existing SMS/email/bell
  channels), and emergency declarations (to every signed-in user of the
  school, overriding everything). Focused windows receive the alert as
  an in-page toast; closed/backgrounded browsers get an OS notification
  whose click focuses the app and opens the deep link. Expired
  subscriptions are pruned automatically (404/410); re-subscribing a
  device upserts in place; subscriptions bind to the session user, so a
  device can never be registered into someone else's pocket. Push-only
  service-worker mode (`/sw.js?mode=push`) keeps the worker testable in
  dev without any fetch interception (the stale-chunk hazard stays
  closed). Chrome/Edge desktop, Android Chrome, iOS 16.4+ installed PWA;
  env-configured VAPID keys (deploy/README "Pocket alerts").
- **Help Center** — 83 role-aware guides covering every module, with
  real in-app screenshots for every module root (36 new + 9 backfilled)
  and full module coverage including role quick-starts; the help
  sidesheet uses half the page on tablet/desktop.
- **Pilot onboarding CLI** (`scripts/onboard-school.ts`) — provisions
  real schools from the operator console through the exact self-service
  path (`provisionTenant`): single school or CSV batch, generated
  hand-off credentials, plan catalogue listing, env preflight that
  fails fast with an actionable message instead of a Prisma stack.

### Fixed
- **Onboarding blocker — db-push migration reconcile** (caught by the
  pilot CLI, 2026-12-24): provisioning against a template (or any
  database) built by `db push` failed with `column "failedLogins" of
  relation "User" already exists` — the reconcile marked only the init
  baseline applied, so `migrate deploy` replayed post-baseline
  migrations that were already in the pushed schema. A db-push database
  always carries the artifact's HEAD schema, so the reconcile now marks
  the full shipped migration set applied (`src/lib/tenant.ts`,
  `scripts/migrate-all.mjs`).
- **Fees audit-trail gap (F1)** — per-item POS collection and invoice
  record-payment now leave an `auditLog` row.
- **Payroll ledger (F5)** — employer SSNIT debit had no matching credit,
  silently refusing every payroll ledger posting; the double entry is
  complete again.
- **Shell polish** — AI quick-open no longer overflows 375px viewports;
  browser-extension body-level hydration noise suppressed.
- **Deploy runbook drift** — `docker compose` invocations now carry
  `--env-file .env.production` (compose reads `.env` by default, so the
  documented first deploy would have aborted on the missing
  POSTGRES_PASSWORD gate) and the env example path points at
  `deploy/env.production.example`.

### Quality assurance
- Waves 143–144: full 157-leaf navigation sweep, 13-role portal matrix,
  112-route API matrix and seed platform-operator gap fix, all green.
- Deep-test follow-up: 16-identity RBAC matrix, module smokes, browser
  E2E pass, and a core-flow regression (login, dashboards, CRUD) on a
  freshly reseeded database — all green.
- Ops hardening: watchdog defense 3 (control-plane self-heal, E2E-proven
  at 64s unattended) and recycle-recovery fixes in the dev bootstrap.

## [v1.0.0] — 2026-12-18

First production release. Nyansapo — the School Management Cloud for
Ghana — goes live: the complete school in one system, from the front
gate to the district file.

### The platform at 1.0.0
- **The founding contract, kept** — everything the legacy CI3/iEduPro
  systems did, rebuilt properly: admissions (wizard, bulk, portraits),
  fees & billing (structures, daily rates, discounts, arrears chase,
  clone-term), attendance, gradebook, BECE-style results & report cards
  (30/70, positions, best-six aggregate, 3 sheet styles + verbatim
  legacy print templates), role-scoped portals for head, teacher,
  cashier, bursar, parent, student and staff (full RBAC console).
- **Academics** — GES / Cambridge / IB curriculum framework library
  (291 strands) with framework-aligned lesson notes & SBA, results
  governance (submit → approve → lock), promotion board & rollover,
  transcripts, exam timetable & invigilation dockets, exam hall
  seating planner, online exams (all question types + live monitor),
  homework, WAEC candidacy, GES EMIS annual return, NTC/CPD licences.
- **Money** — MoMo collections through Hubtel, Paystack and
  Flutterwave; payment plans (installments — the Ghanaian way);
  receipts in six styles with the cedi glyph guaranteed; double-entry
  accounts, budgets, fiscal years, receivables, drive-list debtors
  board, collection-efficiency rankings, shop & inventory, coupons.
- **People** — staff registers, biometric attendance (ZKTeco terminals
  via the campus bridge), leave, duty, cover, payroll, CPD, and the
  GES staff appraisal cycle (seven weighted criteria, self-assessment,
  review, sign-off, A4 district form); guardian portals & bulk
  provisioning, Open Day, alumni, counselling, health & SHEP,
  discipline, clubs, boarding (houses → dorms → beds), transport
  fleet, conductor portal, library with fines.
- **Campus intelligence** — the head's Command Center (one screen that
  carries the whole day), the CCTV camera wall with fullscreen &
  zoom, timetabled bells + AI Emergency Command & multilingual PA,
  Early-Warning Radar, exam paper studio, report-card remark writer,
  voice studio, Ask-Nyansapo copilot on every page.
- **Channels & resilience** — WhatsApp & SMS channels (Hubtel,
  ARKESEL, Termii) for receipts, absence alerts, results & bills;
  offline data pack with a hardened sync loop; installable PWA and
  true native shells (Android APK + Windows/macOS/Linux desktop
  installers) built by release CI.
- **The SaaS** — signup wizard → tenant provisioning (database per
  school), plans & subscriptions billed on confirmed MoMo payment,
  trial enforcement, tenant subdomains, public school websites at
  `/site/{code}`, Help Center with 34 in-app guides (real
  screenshots), audit trail, platform billing console.
- **Production posture** — turn-key deploy kit (bootstrap, systemd,
  Caddy), post-deploy smoke kit (14 black-box probes), daily backups
  with restore drills, scrypt password hashing, session lockout &
  graceful expiry UX, Content-Security-Policy, rate limits, webhook
  signature verification, hot-path indexes, CI on every push (lint +
  typecheck + build + env readiness).

## Staff-development era — waves 140+ (2026-12-17)

Completing the people story: the staff side gains the appraisal cycle
that completes every GES staff file.

### Added
- **Staff Performance Appraisals (wave 140)** — the GES cycle, end to
  end: `startCycle` bulk-creates a period for every active staff member
  (idempotent per staff×period); self-assessment (seven criteria 1–5 +
  achievements/challenges/goals) from the staff's own portal tab or
  recorded by the head on their behalf; the head's review scores the
  seven GES criteria — preparation & planning (15%), professional
  competence (20%), punctuality & attendance (15%), learner performance
  (15%), professional development (10%), conduct & relationships (15%),
  school community life (10%) — weighted to a 1–5 rating and band
  (Outstanding → Needs improvement); live evidence signals (attendance
  & punctuality from the staff register incl. biometric clock-ins,
  verified NTC CPD points) shown beside the scores and snapshotted
  onto the record at review time; staff sign-off (acknowledge) closes
  the cycle; an A4 print form with signature rows for the GES district
  file; analytics (band distribution, average rating by unit, punctuality
  watch-list). Lifecycle DRAFT → SUBMITTED → REVIEWED → ACKNOWLEDGED,
  audit-trailed; ownership-checked self-service in the staff hub;
  appraisal.view/manage RBAC (Growth package and above).

## Campus-intelligence era — waves 136–139 (2026-12-16)

The school in the head's palm: hardware-grade attendance, the camera
wall, and one screen that carries the whole day.

### Added
- **Biometric teacher attendance (wave 136)** — ZKTeco-style terminals
  (fingerprint / face / card, ZK protocol TCP/UDP 4370) wired into the
  staff register: terminal registry, staff↔device-ID mapping, campus
  bridge mini-service (`mini-services/biometric-sync`, 45s poll loop,
  deterministic simulator mode), keyed ingest API (HTTP-push devices work
  without the bridge), punch log + sync journal, GES 08:00 clock-in rule,
  afternoon-only clock-outs, punchKey dedupe, audit trail.
- **Campus Cameras (wave 137)** — the CCTV wall: HLS (hls.js) / MJPEG /
  simulated canvas feeds in a responsive grid with fullscreen, security
  event ticker (motion, camera up/down, tamper, door access), camera
  manager with NVR heartbeat + RTSP transcode guidance.
- **Command Center (wave 138)** — the head's single screen: learners
  present, staff on post (with biometric auto clock-in count), fees
  collected today, device health, buses, library, visitors, actionable
  alerts with deep links, and a merged live-activity feed refreshing
  every 60s. Mobile-first; ships in every package.
- Help Center: 4 new guides (terminals, mapping, camera wall, command
  center) with real screenshots; DEPLOY.md campus-hardware section.

### Changed
- Growth package now includes biometric terminals + the camera wall
  (55 modules); landing copy updated.
- Turbopack memory limit 1664 → 2048: waves 136-138 grew the app-shell
  past 1664 on cold compiles (boot-die OOM loop, cache-wiped first
  compile verified at 2048 with the browser closed).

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
