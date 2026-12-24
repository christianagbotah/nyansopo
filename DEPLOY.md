# DEPLOY.md — Nyansapo production runbook

Target: any Docker-capable host (VPS). One stack: PostgreSQL 17 + the app
(Next 16 standalone) + optional Caddy edge with automatic HTTPS.

## Architecture in one paragraph

Database-per-school SaaS: a **control DB** (`nyansapo_control`) holds plans,
tenant rows and the email→tenant login index; every customer school lives in
its **own physical database** (`nyansapo_t_<slug>`), cloned from a maintained
`nyansapo_template`. The platform demo reuses the main `nyansapo` database.
Schemas are versioned: `prisma/schema.prisma` (school DBs) has a migration
baseline; `prisma/control.prisma` (3 app-owned tables) is explicitly
push-managed. Every container boot runs `scripts/migrate-all.mjs`, which
brings ALL databases (control, main, template, every tenant) up to date —
baseline-resolving pre-migration databases first. It is safe to re-run.

## First deploy

```bash
# on the VPS
git clone https://github.com/christianagbotah/nyansapo && cd nyansapo
cp deploy/env.production.example .env.production
# fill POSTGRES_PASSWORD + SESSION_SECRET (both: openssl rand -base64 32)
# set PUBLIC_APP_BASE_URL to the public origin (used in SMS deep links)
# NB: docker compose reads .env by default — always pass --env-file
# .env.production so the stack sees your production values
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
docker compose --env-file .env.production -f docker-compose.prod.yml logs -f app   # watch migrations finish
curl -s localhost:3000/api/health | grep '"ok":true'
```

## Edge + tenant subdomains (optional)

```bash
# set NYANSAPO_DOMAIN / NYANSAPO_TENANT_SUFFIX / CLOUDFLARE_API_TOKEN
# in .env.production, then:
docker compose --env-file .env.production -f docker-compose.prod.yml --profile edge up -d
```

Caddy terminates TLS (Let's Encrypt). Tenant subdomains are created by the
app itself through the Cloudflare API (`src/lib/cloudflare.ts`); Caddy serves
the wildcard zone with a DNS-01 certificate.

## First sign-up (bootstrap the platform)

No seed ships in production — data comes from real use:

1. Visit `https://<domain>` and use the **Sign up / Create school** flow
   (`/api/onboard`). It provisions: control-plane Tenant row, the school's
   own database (cloned from the template), proprietor account, GES calendar,
   and starts the trial (runs to the end of the current GES term).
2. Platform plans/pricing live in the control DB — enter them once via the
   SaaS admin surface or `prisma/seed-control.ts` **against the control DB
   only** (it never touches school data).

## Upgrades

```bash
git pull
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
# the entrypoint migrates every database before the new server accepts traffic
```

Rollback: `git checkout <previous tag>` + same command. Data volumes are
untouched by rebuilds.

## Backups (run daily from cron)

```bash
# full logical dump of the cluster's Nyansapo databases
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U nyansapo nyansapo > /var/backups/nyansapo/$(date +%F).sql
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U nyansapo nyansapo_control > /var/backups/nyansapo/control-$(date +%F).sql
# tenant DBs: list from control plane
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T postgres \
  psql -U nyansapo -d nyansapo_control -tAc 'SELECT "dbName" FROM "Tenant"'
```

Restore drill: restore the dump into a scratch database and run
`bun scripts/migrate-all.mjs` against it — the baseline resolver reconciles
any schema drift.

## Monitoring

- `GET /api/health` → 200 `{ok:true,...}` / 503 when the DB is unreachable.
  Wire uptime checks and the Docker HEALTHCHECK to it.
- Audit trail lives in each school DB (`src/lib/audit.ts`).
- Boot-time env gate: the server refuses to start in production with a weak
  `SESSION_SECRET`, a missing `CONTROL_DATABASE_URL`, or
  `AUTH_TRUST_HEADER=1` (impersonation hole). Failures print an actionable
  list — fix the env, do not bypass.

## Native shells

- **Desktop (Electron)**: `desktop/main.js` loads `NYANSAPO_SERVER_URL` or
  `http://localhost:3000`. For staff installs point it at the deployed
  origin. Build installers with `desktop/electron-builder.yml`.
- **Mobile (Capacitor)**: `capacitor.config.ts` `server.url` selects the
  deployed origin at build time — set it before `npx cap add android` /
  `npx cap sync`. It must point at THIS deployment, never a foreign site.
- CI builds installers from tags (see `.github/workflows/`).

## Campus hardware — biometric terminals & cameras

**Biometric attendance bridge** (`mini-services/biometric-sync`, port 3010):

- ZKTeco-style terminals (iClock / SpeedFace / K40 family) speak the ZK
  protocol on TCP/UDP 4370. The bridge polls each registered terminal
  every 45s and pushes punches to the app's ingest API with the device's
  own ingest key — the register updates itself (first punch = clock-in,
  GES 08:00 rule, afternoon punch = clock-out).
- Run it beside the app on the school's network (the terminal IP must be
  reachable from it): `cd mini-services/biometric-sync && bun install && bun run start`.
- Env: `BIOMETRIC_SERVICE_KEY` (must match the app's — set it in the
  app's environment or Provider Settings), `MAIN_APP_URL` (default
  `http://127.0.0.1:3000`), `POLL_SECONDS` (default 45),
  `ZK_TRANSPORT` (`udp` default; `tcp` if the site blocks UDP).
- HTTP-push devices (no bridge needed): anything that can POST
  `{"punches":[{"uid":"1001","at":"2026-12-16T07:42:00Z","verify":"FINGER"}]}`
  to `/api/biometric/ingest` with the device's `x-ingest-key` header works
  directly. Keys rotate from the Attendance Devices console.
- Simulator mode (`mode: SIMULATED`) exercises the identical pipeline with
  deterministic punches — use it for training and staging before hardware
  arrives. On-site validation with a physical terminal is the documented
  first-deploy step (the sandbox cannot speak to hardware).

**CCTV cameras** — the Campus Cameras wall plays browser-native streams:
HLS (`.m3u8`) via hls.js and MJPEG directly. RTSP-only cameras need a
transcode step on the school network — `go2rtc` or `mediamtx` turns each
RTSP feed into HLS in one config line. Camera liveness can be reported by
any NVR/gateway via the `heartbeat` action (status flips write the
security feed). Keep streams on the school LAN; the registry stores only
the URL.

## Pocket alerts (Web Push — wave 142)

Signed-in users can switch on **Pocket alerts** from the notification
bell: payment collections, visitor arrivals and emergency declarations
reach the device even with the app closed. Transport is standard VAPID
Web Push — Chrome/Edge desktop, Android Chrome, and iOS 16.4+ when the
app is installed to the homescreen. The Capacitor shells (WebView) have
no push API yet — an FCM plugin is the planned follow-up for those.

**Keys (do this before rollout):** generate a VAPID keypair once and put
it in the environment so every tenant shares one sender identity:

```bash
npx web-push generate-vapid-keys   # once, then:
# NYANSAPO_VAPID_PUBLIC_KEY=...
# NYANSAPO_VAPID_PRIVATE_KEY=...
```

If the variables are absent the server generates a keypair per tenant
database and persists it (subscriptions keep working, but each tenant
gets a distinct sender identity) — fine for evaluation, set the env vars
for production. Rotating keys invalidates existing subscriptions; users
simply re-enable pocket alerts on the bell.

## Troubleshooting

| Symptom | First check |
| --- | --- |
| app container restart-loop | `logs app` — env gate lists the missing/weak variable |
| `migrate ... failed on <db>` | cluster reachable? `docker compose exec postgres pg_isready` |
| 503 from `/api/health` | DB down or migrations still running on first boot |
| sign-up fails at provisioning | Cloudflare token (subdomain) or template DB — entrypoint logs show the template migration step |
