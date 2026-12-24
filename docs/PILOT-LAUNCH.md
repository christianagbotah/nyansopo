# Nyansapo Pilot Launch Plan — go-live by 1 January 2027

**Deadline: pilot schools live on Nyansapo latest by 1 Jan 2027.**
Prepared 24 Dec 2026. Everything on the engineering side is done and
shipped in **v1.1.0**; the remaining critical-path items need the owner
(accounts, a server, and the pilot schools' data). Day-by-day plan below,
split by who acts.

## What ships in v1.1.0 (done, 24 Dec 2026)

- **v1.1.0 release cut** — CHANGELOG curated; tag pushed; CI builds
  Windows/macOS/Linux desktop installers + Android APK against the tag.
- **Pilot onboarding CLI** — `scripts/onboard-school.ts`: provision a
  school (dedicated database, proprietor login, GES calendar, trial)
  in ~10 seconds, single or CSV batch, credentials sheet printed once.
- **Onboarding blocker fixed** — provisioning against a db-push-built
  template failed (`column "failedLogins" already exists`); the migration
  reconcile now marks the full shipped set applied. Verified E2E:
  provision → login → permissions → cleanup.
- **Deploy runbook corrections** — `--env-file .env.production` on every
  compose command (first deploy would have aborted on the
  POSTGRES_PASSWORD gate), env example path fixed.
- Full QA since v1.0.0: 157-leaf nav sweep, 13-role portal matrix,
  112-route API matrix, 16-identity RBAC deep test, core-flow regression
  on a fresh seed — all green.

## Two supported deploy shapes

| | Bare-metal systemd (recommended) | Docker Compose |
|---|---|---|
| Runbook | `deploy/README.md` | `DEPLOY.md` |
| First install | `bash deploy/bootstrap.sh` (idempotent) | `docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build` |
| Ops surface | systemd unit + Caddy + nightly backup cron | containers + `pg_dump` cron |
| Tested shape | Ubuntu 24.04 LTS, 4 GB RAM, 2 vCPU | any Docker host |

Pick **bare-metal bootstrap** unless the school/association already has
a Docker standard. Both are documented end-to-end.

## Critical path (owner actions in bold)

| Date | Who | Action |
|---|---|---|
| **24–25 Dec** | owner | **Provision the VPS** (Ubuntu 24.04 LTS, ≥4 GB RAM, 2 vCPU, 40 GB SSD). Recommended: Hetzner CX32/Ax41, Contabo VPS S+, or DigitalOcean basic-4GB — ~GH₵ 200–400/month. |
| **24–25 Dec** | owner | **Point DNS**: `nyansapo.lightworldtech.com A → <server-ip>` (Cloudflare dashboard). |
| **25 Dec** | owner | **First install** (30 min): `git clone` + `bash deploy/bootstrap.sh`, fill `/etc/nyansapo.env` (SESSION_SECRET etc.), verify with `bash deploy/smoke.sh https://nyansapo.lightworldtech.com` — 8 probes walk the exact traffic paths. |
| **25–26 Dec** | owner | **Optional keys** (each unlocks one capability; none blocks go-live): VAPID pair for shared pocket-alert identity, Paystack/Hubtel/Flutterwave keys for live MoMo collections, SMS gateway key, Cloudflare API token for per-school subdomains. |
| **26 Dec** | both | **Pick the pilot cohort** — 2–4 schools committed for a January start (term 2 begins ~5 Jan). Collect per school: name, town, region, proprietor name/email/phone. |
| **26–27 Dec** | operator | **Onboard the cohort** (~1 min/school): `set -a; . /etc/nyansapo.env; set +a` then `bun scripts/onboard-school.ts --name ... --email ... --plan starter` (or CSV batch). Hand each proprietor their login. |
| **27–30 Dec** | schools | **Data setup per school** (proprietor + bursar, help center guides them): classes & streams, fee structures, staff register, admissions import (bulk CSV), term calendar confirmation. On-site training aid: Help Center covers every module; a 45-minute walkthrough per school is usually enough for head + bursar + cashier. |
| **29–30 Dec** | both | **Dress rehearsal**: schools run a real day — attendance, a fee collection (or simulated MoMo), end-of-day reports. Fix anything that surfaces (engineering on-call). |
| **31 Dec** | both | **Nightly backup cron verified** + restore drill on a scratch DB (`deploy/README.md` §5). This is the go/no-go gate for real student data. |
| **1 Jan 2027** | — | **Pilot live.** Term-2 operation starts when schools resume ~5 Jan. |
| later | owner | **Android release signing** (repo secrets `ANDROID_KEYSTORE_*` — debug APK is fine for pilot) and Play Store submission; per-school subdomains; biometric terminal on-site validation. |

## Risk register (what can still bite)

1. **VPS not provisioned by 25 Dec** → everything downstream slips a day
   per day. This is the only hard owner dependency for 1 Jan.
2. **Schools unreachable over holidays** (24 Dec–3 Jan is peak travel)
   → onboard whichever 2 schools you can reach; the cohort can grow any
   time — provisioning is instant and per-school.
3. **Live MoMo collections not configured by go-live** → start with
   receipt-based (cash) collections; switch on Paystack/Hubtel mid-term
   — no data migration needed.
4. **Term-2 timing** → schools resume ~5 Jan; a 1 Jan technical go-live
   with 2–4 schools gives 4 days of buffer before first real use.

## Operator quick reference (on the VPS)

```bash
# onboarding a pilot school
set -a; . /etc/nyansapo.env; set +a
cd /opt/nyansapo
bun scripts/onboard-school.ts --list
bun scripts/onboard-school.ts \
  --name "Lifeline International School" --admin-name "Kofi Mensah" \
  --email proprietor@lifeline.edu.gh --town "Adenta" \
  --region "Greater Accra" --plan starter

# health / logs / restart
curl -s localhost:3000/api/health
journalctl -u nyansapo -f          # or: docker compose ... logs -f app
systemctl restart nyansapo

# backups
systemctl start nyansapo-backup    # or the pg_dump cron in DEPLOY.md
```

Pilot schools always start on a trial (to end of current GES term);
subscription activation is an operator action in the platform console.
