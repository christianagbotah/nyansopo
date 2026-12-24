#!/bin/bash
# 90-backup.sh — nightly logical dump of every Nyansapo database (root-run)
# Dumps control plane, template and every tenant DB; keeps 14 daily snapshots.
set -e
BK=/home/lightworld/private/nyansapo/backups
KEEP=14
PGBIN=/usr/local/apps/pgsql18/bin
SOCK="-h /home/lightworld/private/nyansapo -p 55470 -U lightworld"
mkdir -p "$BK"
ts=$(date +%Y%m%d)
for db in $($PGBIN/psql $SOCK -d postgres -tAc \
  "SELECT datname FROM pg_database WHERE NOT datistemplate AND datallowconn AND datname LIKE 'nyansapo%'"); do
  $PGBIN/pg_dump $SOCK -d "$db" | gzip > "$BK/$db-$ts.sql.gz"
  echo "dumped $db"
done
ls -1 "$BK"/*.sql.gz | head -3
find "$BK" -name "*.sql.gz" -mtime +${KEEP} -delete
echo "90-BACKUP-DONE ($BK)"
