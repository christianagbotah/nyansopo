# Embedded PostgreSQL 17 (sandbox / no-root runtime)

The app runs on **PostgreSQL 17**, not SQLite. Because the sandbox has no root
and no system PostgreSQL, we run a self-contained server from this directory.

## Layout

```
scripts/pg/
├── start-postgres.sh   # relocatable launcher (also bundled into deploys)
├── bin/                # postgres, initdb, pg_ctl (zonky embedded binaries)
├── lib/, share/        # runtime libs + timezone/share data
├── data/               # the database cluster (nyansapo superuser, trust auth)
└── sockets/            # unix socket dir; TCP listener on 127.0.0.1:5433
```

## Connection

```
DATABASE_URL=postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public
```

## Daily use

- Start: `bash scripts/pg/start-postgres.sh` — self-healing and idempotent:
  bootstraps a fresh cluster (initdb + role + app database) if `data/` was
  wiped, no-ops when the TCP port is already serving, and always prints an
  authoritative contract line: `UP: <url>` (exit 0) or `DOWN` (exit 1).
  `dev.sh` and the deploy `start.sh` both call it automatically.
  `.zscripts/pg-start.sh` is a thin delegate kept for the safety-net/watchdog
  callers — the implementation lives only here.
- Schema sync: `DATABASE_URL=... npx prisma db push`
- The stale `DATABASE_URL=file:...db/custom.db` shell env var (inherited in the
  sandbox) overrides `.env` — always export the postgres URL in ad-hoc commands.

## Re-provisioning (fresh machine)

1. Download the zonky embedded binaries jar from Maven (Aliyun mirror is
   friendlier from this region):
   `curl -L -o pg-binaries.jar https://maven.aliyun.com/repository/central/io/zonky/test/postgres/embedded-postgres-binaries-linux-amd64/17.4.0/embedded-postgres-binaries-linux-amd64-17.4.0.jar`
2. `unzip pg-binaries.jar -d pgdist && tar -xJf pgdist/postgres-linux-x86_64.txz`
   (this extracts `bin/ lib/ share/` into the current dir)
3. `./bin/initdb -D "$PWD/data" -U nyansapo --auth=trust -E UTF8 --locale=C`
4. `bash start-postgres.sh && npx prisma db push`
5. Optional demo data: `bun prisma/seed.ts && bun prisma/seed-ops.ts && bun prisma/seed-ops-extra.ts && bun prisma/seed-classes.ts && bun scripts/seed-parity-extras.ts`

## Deploy packaging

`.zscripts/database-runtime-build.sh` bundles `bin/ lib/ share/ data/` +
`start-postgres.sh` into the build artifact (as `/app/pg`); the deploy
`start.sh` boots it unless an external `DATABASE_URL` (e.g. Supabase/Neon) is
provided — in that case the external database is used and the bundled one is
ignored.

## Legacy SQLite

The original SQLite database is kept at `db/legacy-sqlite-backup.db`
(git-ignored) for reference. `scripts/migrate-to-postgres.ts` performed the
one-time data migration (17,887 rows across 61 models, verified 1:1).
`prisma/schema-sqlite-read.prisma` (+ `generated/sqlite-client`) exist only so
that script can read the old file; the live schema is `prisma/schema.prisma`.

## Recycling recovery (sandbox wiped `data/`)

The DB cluster (`scripts/pg/data/`) is NOT tracked — but manual recovery is no
longer needed. `start-postgres.sh` now bootstraps initdb + the app database by
itself (see its step 1), and the 8h safety-net (`bash .zscripts/safety-net.sh`)
restores the REAL data from the tracked snapshot `backups/latest-cluster.tar.gz`
(`scripts/pg/restore-cluster.sh`) when it finds an empty cluster. So after a
wipe, either run the safety-net (preferred — real data comes back) or just start
the app (`bash .zscripts/dev.sh`) to get a working empty cluster.

Historical note: before 2026-12-16 the launcher could not bootstrap, fell back
to a nonexistent `../pg-data` directory, and exited 0 via a trailing `tail` even
when pg_ctl failed — `dev.sh` (set -e) sailed past a dead database. Fixed by
adopting the former `.zscripts/pg-start.sh` bootstrap logic as the single
implementation (see git history for the old 12-step manual reseed chain).
