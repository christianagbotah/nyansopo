# Nyansapo — Production Deployment

Everything needed to stand the platform up on a fresh Ubuntu/Debian VPS.
Tested shape: Ubuntu 24.04 LTS, 4 GB RAM, 2 vCPU.

```
deploy/
  README.md                     ← this runbook (start here)
  bootstrap.sh                  first-install script (idempotent, run as root)
  nyansapo.service              systemd unit for the app
  Caddyfile                     reverse proxy for app.lightworldtech.com
  env.production.example        every production env var, documented
```

## Architecture at a glance

```
                    ┌──────────────────────────────────────────┐
  app.lightworldtech.com   Caddy (443, auto-HTTPS)              │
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

Before running, point DNS: `app.lightworldtech.com A → <server-ip>`.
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
```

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

## 6. Release artifacts (APK / desktop installers)

CI builds them on `v*` tags: `git tag v0.1.0 && git push origin v0.1.0` →
GitHub Actions attaches the Android APK and Windows/macOS/Linux installers
to a draft release. The installers embed `NYANSAPO_APP_ORIGIN`
(repo variable; default `https://app.lightworldtech.com`) — set the repo
variable before tagging if the origin differs.

## 7. Signing notes

- Android release APK: set repo secrets `ANDROID_KEYSTORE_B64`,
  `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
  (a debug APK is attached when they are absent — fine for testing, not
  for Play Store).
- Play Store / App Store submission and iOS builds happen from a macOS
  runner with your Apple credentials — out of scope for this runbook.
