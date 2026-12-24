#!/bin/bash
# 20-schemas.sh — create DBs, prisma generate + db push, seed control plane
set -e
export PATH=/usr/local/bin:$PATH
cd /home/lightworld/webapps/nyansapo
PSQL=/usr/local/apps/pgsql18/bin/psql
SOCK="-h /home/lightworld/private/nyansapo -p 55470 -U lightworld"

for db in nyansapo nyansapo_control; do
  $PSQL $SOCK -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$db'" | grep -q 1 \
    || $PSQL $SOCK -d postgres -qc "CREATE DATABASE \"$db\" OWNER nyansapo"
  echo "db=$db ready"
done

export DATABASE_URL="postgresql://nyansapo:__PG_APP__@127.0.0.1:55470/nyansapo?schema=public"
export CONTROL_DATABASE_URL="postgresql://nyansapo:__PG_APP__@127.0.0.1:55470/nyansapo_control?schema=public"
export PG_URL_BASE="postgresql://nyansapo:__PG_APP__@127.0.0.1:55470"

bunx --bun prisma generate --schema prisma/schema.prisma
bunx --bun prisma generate --schema prisma/control.prisma
bunx prisma db push --accept-data-loss --skip-generate --schema prisma/schema.prisma
bunx prisma db push --accept-data-loss --skip-generate --schema prisma/control.prisma
bash scripts/pg/init-control.sh
echo "20-SCHEMAS-DONE"
