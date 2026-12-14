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
cp .env.production.example .env.production
# fill POSTGRES_PASSWORD + SESSION_SECRET (both: openssl rand -base64 32)
# set PUBLIC_APP_BASE_URL to the public origin (used in SMS deep links)
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml logs -f app   # watch migrations finish
curl -s localhost:3000/api/health | grep '"ok":true'
```

## Edge + tenant subdomains (optional)

```bash
# set NYANSAPO_DOMAIN / NYANSAPO_TENANT_SUFFIX / CLOUDFLARE_API_TOKEN
# in .env.production, then:
docker compose -f docker-compose.prod.yml --profile edge up -d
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
docker compose -f docker-compose.prod.yml up -d --build
# the entrypoint migrates every database before the new server accepts traffic
```

Rollback: `git checkout <previous tag>` + same command. Data volumes are
untouched by rebuilds.

## Backups (run daily from cron)

```bash
# full logical dump of the cluster's Nyansapo databases
docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U nyansapo nyansapo > /var/backups/nyansapo/$(date +%F).sql
docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U nyansapo nyansapo_control > /var/backups/nyansapo/control-$(date +%F).sql
# tenant DBs: list from control plane
docker compose -f docker-compose.prod.yml exec -T postgres \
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

## Troubleshooting

| Symptom | First check |
| --- | --- |
| app container restart-loop | `logs app` — env gate lists the missing/weak variable |
| `migrate ... failed on <db>` | cluster reachable? `docker compose exec postgres pg_isready` |
| 503 from `/api/health` | DB down or migrations still running on first boot |
| sign-up fails at provisioning | Cloudflare token (subdomain) or template DB — entrypoint logs show the template migration step |
