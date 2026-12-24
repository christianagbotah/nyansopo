# Nyansapo — Production Deployment

Everything needed to stand the platform up on a fresh Ubuntu/Debian VPS.
Tested shape: Ubuntu 24.04 LTS, 4 GB RAM, 2 vCPU.

> **PRODUCTION NOTE (2026-12-24):** the live pilot deployment
> (`https://nyansapo.lightworldtech.com`, VPS `163.245.212.15`) runs on the
> shared AlmaLinux 9 / Webuzo box — NOT a fresh Ubuntu box — following that
> server's house pattern. See `scripts/sshop/deploy-vps/README-ALMALINUX.md`
> for how it is built and operated (dedicated PG 18 on 55470, app on 3170,
> Webuzo nginx custom-domain include, nightly backups at `/root/nyansapo-deploy`).
> The steps below still apply to any future fresh-Ubuntu deployment.

```
deploy/
  README.md                     ← this runbook (start here)
  bootstrap.sh                  first-install script (idempotent, run as root)
  smoke.sh                      post-deploy verification (run after every deploy)
  nyansapo.service              systemd unit for the app
  Caddyfile                     reverse proxy for nyansapo.lightworldtech.com
  env.production.example        every production env var, documented
```

## Architecture at a glance

```
                    ┌──────────────────────────────────────────┐
  nyansapo.lightworldtech.com   Caddy (443, auto-HTTPS)              │
                    │  proxy → 127.0.0.1:3000                   │
                    ▼                                          │
  systemd: nyansapo.service → bun .next/standalone/server.js   │
                    │                                          │
                    ▼                                          │
  PostgreSQL 17 (localhost)                                    │
    nyansapo          ← platform demo database (kind=DEMO)     │
    nyansapo_control  ← SaaS control plane (plans/tenants)     │
    nyansapo_template ← clone source for tenant provisioning   │
    nyansapo_t_<slug> ← one DEDICATED database per customer    │
```

One server process serves every school: the session cookie resolves the
tenant, and `lib/db.ts`'s proxy routes each request to that school's own
database. New signups provision their database at runtime — no restarts,
no operator action.

---

## 1. First install (root)

```bash
cd /opt && git clone https://github.com/christianagbotah/nyansopo.git
cd nyansapo
bash deploy/bootstrap.sh
```

The script is idempotent — safe to re-run. It will:
1. install Bun + PostgreSQL 17 + Caddy
2. create the `nyansapo` database role and the four core databases
3. push both Prisma schemas and seed the control plane (3 plans) + demo data
4. build the standalone production bundle
5. install + start the systemd service and the Caddy site
6. run the readiness gate (`bun run check:prod`) and print the report

Before running, point DNS: `nyansapo.lightworldtech.com A → <server-ip>`.
Caddy obtains and renews the certificate automatically.

## 2. Environment

Copy `env.production.example` → `/etc/nyansapo.env` (chmod 600) and fill
in the values. **SESSION_SECRET is mandatory** — generate with
`openssl rand -base64 32`. Never copy sandbox values; demo mode must be
OFF on any deployment holding real schools.

The systemd unit reads `/etc/nyansapo.env`; after editing:
`systemctl restart nyansapo`.

## 3. Daily operation

| What            | Command                                          |
|-----------------|--------------------------------------------------|
| service status  | `systemctl status nyansapo`                      |
| app logs        | `journalctl -u nyansapo -f`                      |
| restart app     | `systemctl restart nyansapo`                     |
| nightly backup  | `systemctl start nyansapo-backup` (see §5)       |
| readiness check | `cd /opt/nyansapo && bun run check:prod`          |

## 4. Updating a deployment

```bash
cd /opt/nyansapo
sudo -u nyansapo git pull --ff-only
sudo -u nyansapo bun install --frozen-lockfile
sudo -u nyansapo bash deploy/bootstrap.sh   # re-pushes schemas if changed
sudo systemctl restart nyansapo
bash deploy/smoke.sh                        # §4b — prove the deploy is live
```

## 4b. Verify your deployment (smoke test)

`check:prod` proves the **environment** is right; the smoke kit proves the
**deployment** actually answers. Run it after the first install, after every
update, and whenever you touch Caddy/DNS/Postgres — before announcing
anything to schools:

```bash
# against the live origin, with a real admin account:
bash deploy/smoke.sh https://nyansapo.lightworldtech.com head@your-school.edu.gh 'the-password'

# env-var form (also picks up staging origins):
SMOKE_ORIGIN=https://staging.example.com bash deploy/smoke.sh
```

It walks the exact paths real traffic takes, in ~15 seconds:

| # | Probe                                                | Catches                     |
|---|------------------------------------------------------|-----------------------------|
| 1 | `GET /api/health` — 200, db reachable, latency      | dead app / dead Postgres    |
| 2 | `GET /` — 200, Nyansapo landing renders             | blank/broken shell          |
| 3 | edge headers + compression (https origins only)     | misconfigured Caddy / no TLS|
| 4 | `POST /api/auth` — real login, session cookie       | broken auth, wrong password |
| 5 | `GET /api/context` + school dashboard (session)     | session, tenant routing, RBAC|
| 6 | `GET /site/GEA` — public school site                 | broken school websites      |
| 7 | manifest / service worker / offline / icons         | PWA install broken          |
| 8 | unknown route → 404 (not 500, not silent 200)        | error handling regressions  |

Exit code `0` = every probe passed. Any `FAIL` line names where to look
(`journalctl -u nyansapo`, Caddy logs, §5 restore). The demo credentials
(`head@nyansapo.gh`) work only where demo seed data exists — on real
deployments pass a real head/admin account.


## 5. Backups (do not skip)

`scripts/pg/backup-cluster.sh` takes a full physical snapshot of the
cluster — every tenant database included — into `backups/`. Ship it off
the server (S3/rsync) on at least a nightly schedule:

```
/etc/cron.d/nyansapo-backup:
  30 2 * * * nyansapo /opt/nyansapo/scripts/pg/backup-cluster.sh \
    && /usr/local/bin/offsite-sync /opt/nyansapo/backups/latest-cluster.tar.gz
```

Restore drill (test it once before you need it): stop the app, replace
`scripts/pg/data`, run `scripts/pg/restore-cluster.sh`, start the app.

## 6. Cutting a release (artifacts: APK / desktop installers)

CI builds native installers on `v*` tags. The full procedure:

```bash
# 1. decide the version (semver; v1.0.0 = first production go-live)
# 2. update CHANGELOG.md (move "Unreleased" items under the version + date)
# 3. tag and push
git tag v1.0.0
git push origin v1.0.0
```

GitHub Actions (`.github/workflows/release.yml`) attaches to a **draft
release**: Android APK + Windows/macOS/Linux desktop installers. The
installers embed `NYANSAPO_APP_ORIGIN` (repo variable; default
`https://nyansapo.lightworldtech.com`) — **set the repo variable before
tagging** if the origin differs.

```bash
# 4. review the draft release, then publish it
gh release edit v1.0.0 --draft=false     # or the GitHub UI
```

### Signing notes

- Android release APK: set repo secrets `ANDROID_KEYSTORE_B64`,
  `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
  (a debug APK is attached when they are absent — fine for testing, not
  for Play Store).
- Play Store / App Store submission and iOS builds happen from a macOS
  runner with your Apple credentials — out of scope for this runbook.
- Signing keys are the one secret that must NEVER live in this repo —
  store them in the platform's secret store, not files.
