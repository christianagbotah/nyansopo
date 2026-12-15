#!/bin/bash
# Start (or bootstrap) the embedded PostgreSQL 17 for Nyansapo on 127.0.0.1:5433.
#
# Canonical, relocatable, SELF-HEALING launcher — every path derives from this
# script's own location, so the same file works in the sandbox repo (scripts/pg/)
# and in packaged artifacts (/app/pg/). If the data dir was wiped (sandbox
# recycles do this), it bootstraps the whole cluster (initdb + role + database)
# before starting, then blocks until the TCP port accepts connections.
#
# Contract: prints "UP: postgresql://nyansapo@127.0.0.1:5433/nyansapo" and
# exits 0 on success; prints "DOWN" and exits 1 otherwise. Callers must rely on
# the exit code / UP line — never on a trailing log tail.
#
# History: the pre-2026-12-16 version fell back to a sibling "$PGHOME/../pg-data"
# directory that never existed in any layout, could not bootstrap a wiped
# cluster, and exited 0 via a trailing `tail` even when pg_ctl failed — a cold
# `dev.sh` start after a recycle sailed past a dead database (observed
# 2026-12-15 16:47). This version adopts the proven .zscripts/pg-start.sh
# logic as the single implementation; the .zscripts wrapper now delegates here.
set -u

PGHOME="$(cd "$(dirname "$0")" && pwd)"
DATA="$PGHOME/data"
LOG="$PGHOME/postgres.log"
export LD_LIBRARY_PATH="$PGHOME/lib:${LD_LIBRARY_PATH:-}"

url_ok() { timeout 3 bash -c 'cat < /dev/null > /dev/tcp/127.0.0.1/5433' 2>/dev/null; }

# --- 1. bootstrap cluster if wiped ----------------------------------------------------
if [ ! -f "$DATA/PG_VERSION" ]; then
  echo "--- initdb (fresh cluster) ---"
  rm -rf "$DATA"
  "$PGHOME/bin/initdb" -D "$DATA" -U nyansapo --auth=trust -E UTF8 --locale=C || { echo "DOWN"; exit 1; }
  # auxiliary dirs + perms (defensive; initdb normally creates these itself)
  mkdir -p "$DATA"/pg_notify "$DATA"/pg_stat "$DATA"/pg_stat_tmp \
           "$DATA"/pg_snapshots "$DATA"/pg_tblspc "$DATA"/pg_twophase \
           "$DATA"/pg_logical/snapshots "$DATA"/pg_logical/mappings
  chmod 700 "$DATA"
  # zonky binaries ship no psql — single-user mode creates the app database
  echo "CREATE DATABASE nyansapo OWNER nyansapo;" \
    | "$PGHOME/bin/postgres" --single -D "$DATA" postgres || { echo "DOWN"; exit 1; }
fi

# --- 2. already up? (TCP check is authoritative — pg_ctl status lies after restores) ---
if url_ok; then
  echo "UP: postgresql://nyansapo@127.0.0.1:5433/nyansapo"
  exit 0
fi

# --- 3. start -------------------------------------------------------------------------
rm -f "$DATA/postmaster.pid" 2>/dev/null
mkdir -p "$PGHOME/sockets"
"$PGHOME/bin/pg_ctl" -D "$DATA" -l "$LOG" -o "-p 5433 -k $PGHOME/sockets" start || true

# --- 4. wait for TCP --------------------------------------------------------------------
for i in $(seq 1 30); do
  url_ok && { echo "UP: postgresql://nyansapo@127.0.0.1:5433/nyansapo"; exit 0; }
  sleep 1
done

echo "DOWN"
tail -5 "$LOG" 2>/dev/null
exit 1
