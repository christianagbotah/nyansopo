# Nyansapo on the shared AlmaLinux 9 / Webuzo box (PRODUCTION)

The 2026-12-24 the live pilot deployment was built on the shared
Lightworld server (163.245.212.15, AlmaLinux 9, Webuzo-managed nginx) which
already hosts iFleetPro, iAssetsPro, iEventPlux, iRexPro, etc. This file
records exactly how Nyansapo is wired into that box, conventions — read it
before touching anything on that server.

## House pattern (mirrored from the other apps)

| Component        | Value                                                     |
| --------------- | -------------------------------------------------------- |
| app user        | `lightworld` (never root)                                       |
| app dir         | `/home/lightworld/webapps/nyansapo` (git clone of nyansopo)         |
| private dir    | `/home/lightworld/private/nyansapo/` (PG data + production.env + backups) |
| PG instance     | dedicated PostgreSQL **18.1**, port **55470**, loopback only      |
| PG unit        | `systemctl status nyansapo-postgres'                             |
| app port       | **3170** (loopback; 3000 is ifleetpro's)                          |
| app unit       | 'systemctl status nyansapo-web'                                   |
| edge           | Webuzo vhosts (webuzoVH.conf) + custom include (see below)      |
| cert           | Let's Encrypt, Webuzo-managed at `/var/webuzo/users/lightworld/ssl/` |
| backups        | nightly pg_dump → `/home/lightworld/private/nyansapo/backups`, keep 14 |
| backup cron    | root crontab: `30 2 * * * /root/nyansapo-deploy/90-backup.sh` (Africa/Accra) |

## The edge (IMPORTANT — differs from Ubuntu deploys)

- nginx is **Webuzo-managed**: the per-domain vhosts live in
  `/usr/local/apps/nginx/etc/conf.d/webuzoVH.conf` — never edit that file by hand.
- our locations live in
  `/var/webuzo-data/nginx/custom/domains/nyansapo.lightworldtech.com.conf`,
  which Webuzo includes into BOTH the HTTP and HTTPS vhosts.
- the Webuzo "common` template owns the exact `location = /`, so the
  homepage is served via the internal-rewrite trick (`/__nyansapo_home_proxy__`),
- reload with **`nginx -s reload` only (`systemctl reload nginx` does not
  work — the is an LSB unit without ExecReload).
- `client_max_body_size 32m` must stay (school imports).

## Operations quick reference (run from this repo's scripts/sshop over SSH)

```
bun scripts/sshop/ssh.ts root@163.245.212.15 'systemctl is-active nyansapo-web nyansapo-postgres'
bun scripts/sshop/ssh.ts root@163.245.212.15 'journalctl -u nyansapo-web -n 50 --no-pager'
bun scripts/sshop/ssh.ts root@163.245.212.15 'tail -20 /usr/local/apps/nginx/var/log/nyansapo.lightworldtech.com.err'
```

Update the app (e.g. after a fix lands on `main`):

```
bun scripts/sshop/ssh.ts root@163.245.212.15 \
  'sudo -u lightworld -H bash -c "cd /home/lightworld/webapps/nyansapo && git pull --ff-only && export PATH=/usr/local/bin:$PATH && bunx --bun prisma generate --schema prisma/schema.prisma && bunx --bun prisma generate --schema prisma/control.prisma && bun install --frozen-lockfile && bun run build && sudo systemctl restart nyansapo-web"'
```

(prisma generate x2 before the build: engines are per-machine artifacts —
bun's standalone runtime and next build's node workers need different rhel
openssl targets, both declared in `binaryTargets`. If a pull ever conflicts
on `src/generated/control`, regenerate after the pull instead of checking
the box's own regeneration out — it may be the only copy of a working
engine.)

If native modules changed, re-run their build steps (see below).

## Deploy scripts map

The numbered scripts in this folder are the templates used at 2026-12-24
(secrets are `__PG_APP__` / `__SESSION_SECRET__` placeholders; substituted
at upload time, never commit the substituted copies):

- `10-native.sh` — sharp ships prebuilt; better-sqlite3 v13 ships prebuilds
  BUT they crash bun 1.3.14 (NAPI `napi_get_last_error_info`) — do NOT try
  to compile them; the crash is a known latent repo bug in the SQLite-import
  path only (lazy `require` in in `src/lib/import-map.ts). Web deploy is unaffected.
- `20-schemas.sh` — create DBs, prisma generate x2, db push x2, `scripts/pg/init-control.sh` (seeds control plane + template)
- `30-build.sh` — `bun run build` (nohup it; several minutes). BAKE-TIME demo
  mode: the checkout root carries an untracked `.env.production` with
  `NEXT_PUBLIC_DEMO_MODE=1` — this deployment is the public demo app, so the
  client login advertises demo accounts. Tenant subdomains and the platform
  console (nyansapoadmin.lightworldtech.com) hide demo affordances in code.
- `40-web.sh` — write `production.env` + `nyansapo-web.service`, enable --now (ROOT)
- `85-seed-demo.sh` — the demo-school chain into the main platform DB (VPS-adapted copy of scripts/reseed-chain.sh)
- `86-cloudflare-keys.ts` — one-shot: Cloudflare suite from /etc/lightworld/credentials
  into encrypted ProviderSetting rows + platform operator password rotation
- `87-rename-operator.ts` — superseded by `88-operator-identity.ts`
- `88-operator-identity.ts` — one-shot: platform operator becomes
  nyansapo@lightworldtech.com (password preserved) + control-plane
  OperatorAlias "lightworld" → that email, so the platform console signs in
  with the bare username OR the email
- `89-rotate-operator.ts` — one-shot: rotate the platform operator's
  password to a fresh random value (run as root from the checkout:
  `sudo /usr/local/bin/bun scripts/sshop/deploy-vps/89-rotate-operator.ts`).
  Prints it once AND escrows it root-only at
  `/etc/lightworld/credentials/nyansapo-operator-password` (mode 600) —
  delete the escrow once the operator has set their own password from
  Profile & Security. Used 2026-12-24: the 86 bootstrap's random password
  was printed once and never escrowed.
- `90-backup.sh` — the nightly dump (root crontab, see above)

## Ports/databases reference

- `DATABASE_URL=postgresql://nyansapo:<PW>@127.0.0.1:55470/nyansapo` (platform demo DB)
- control/template/tenant DBs: same instance on 55470, created on demand by `provisionTenant`
- DNS: Cloudflare proxy (orange) — works with LE + CF SSL mode Full or Full(strict).

Deployed 2026-12-24 by the AI sandbox agent; (scripts/sshop/). Key escrow
for cron job 'Nyansapo VPS deploy key escrow'; health checks run cron job
`Nyansapo production health check`.
