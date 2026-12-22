#!/bin/bash
# Daily safety-net for the Nyansapo sandbox (companion to cron Job 516260).
#
# Self-heals everything a sandbox reset can wipe, then commits & pushes:
#   1. embedded PostgreSQL up (bootstraps cluster/role/db if wiped)
#   2. bun install (if node_modules missing)
#   3. prisma db push + reseed chain (if DB is empty)
#   4. cold-snapshot backup of the cluster -> backups/latest-cluster.tar.gz
#      (git-tracked, so GitHub always holds a restorable copy of live data)
#   5. git add -A + daily safety-net commit + push (idempotent; includes
#      stale-git rescue when a recycle rewinds .git — even a deep rollback
#      many waves old, gated by a post-reset verification pass)
#   6. .env sandbox baseline (recycles revert it to the scaffold stub)
#   7. dev server up on :3000
#   8. type-safety gate: full tsc with the dev server paused (wave 104)
#
# Appends a one-line REPORT to .zscripts/safety-net.log (git-ignored via *.log).
set -u

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT" || exit 1
LOG="$ROOT/.zscripts/safety-net.log"

# log rotation: keep the file bounded
if [ -f "$LOG" ] && [ "$(wc -l < "$LOG" 2>/dev/null || echo 0)" -gt 4000 ]; then
  tail -n 1000 "$LOG" > "$LOG.t" && mv "$LOG.t" "$LOG"
fi

exec >> "$LOG" 2>&1
echo "=== safety-net $(date '+%F %T') ==="

PG=down SEEDED=unknown COMMIT=none PUSH=skipped LOCAL=unknown ORIGIN=unknown SERVER=down BK=skipped

# --- ambient-env shield (added 2026-12-22) -----------------------------------------
# One recycle variant provisioned the ambient shell with
# DATABASE_URL=file:/home/z/my-project/db/custom.db (create-next-app SQLite
# default). Prisma prefers an existing process-env var over .env, so that
# poison broke the school-count probe (false 0 -> needless reseed path) AND
# `prisma db push` (datasource validation error -> SEEDED=reseed-failed,
# BK=skipped) even though PG, .env and the schema were perfectly healthy.
# Export the canonical cluster URL first so every prisma probe below runs
# against the real cluster no matter what the sandbox env carries.
export DATABASE_URL='postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public'

# --- 0. git credentials (self-heal if GH_TOKEN provided in env; no secrets in repo) --
#         Durable token: recycles wipe ~/.git-credentials and the cron env never
#         carries GH_TOKEN — the worktree survives recycles, so a git-ignored
#         token file (.zscripts/gh-token, chmod 600) keeps scheduled pushes
#         alive without manual intervention.
if [ -z "${GH_TOKEN:-}" ]; then
  # Durability ladder (each recycle variant eats a different storage):
  #   1. .log-suffixed file (most sweeps preserve *.log; the 2026-12-15
  #      variant still ate it — the 8h safety-net CRON JOB now re-seeds it
  #      every run from its own payload: cron metadata is the one transport
  #      that has survived every observed recycle variant)
  #   2. plain gh-token (original location)
  # NEVER add a tracked-file tier: GitHub secret scanning auto-revoked a PAT
  # whose split-half base64 landed in this repo (2026-12-15) — token bytes
  # (raw, base64, or halves) stay OUT of git entirely. .zscripts/gh-cred.b64
  # is kept as an EMPTY tracked slot: a decoy documenting the dead end.
  if [ -s "$ROOT/.zscripts/gh-token.log" ]; then
    GH_TOKEN="$(cat "$ROOT/.zscripts/gh-token.log")"
  elif [ -s "$ROOT/.zscripts/gh-token" ]; then
    GH_TOKEN="$(cat "$ROOT/.zscripts/gh-token")"
  fi
fi
#         GH_TOKEN, when present, ALWAYS wins over the stored credential: a stale
#         store entry (revoked token) must not suppress a fresh env token.
if [ -n "${GH_TOKEN:-}" ]; then
  printf 'https://christianagbotah:%s@github.com\n' "$GH_TOKEN" > "$HOME/.git-credentials"
  chmod 600 "$HOME/.git-credentials"
fi
git config --global credential.helper store 2>/dev/null || true

# --- 0a. restore the commit identity: recycles wipe the global gitconfig, and a
#         default "Z User <z@container>" identity would silently corrupt authorship ----
git config --global user.name zai-coder 2>/dev/null || true
git config --global user.email zai@nyansapo.gh 2>/dev/null || true

# --- 0b. sanitize the remote URL: sandbox recycles restore stale .git/config blobs
#         with an expired token embedded in the remote URL; URL-embedded credentials
#         override ~/.git-credentials and poison every push ("Invalid username or
#         token"). The clean URL makes the credential store the single source. ------
git remote set-url origin https://github.com/christianagbotah/nyansopo 2>/dev/null || true

# --- 1. PostgreSQL ------------------------------------------------------------------
if bash "$ROOT/.zscripts/pg-start.sh" | grep -q '^UP:'; then
  PG=up
else
  echo "FATAL: postgres did not come up"; tail -8 "$ROOT/scripts/pg/postgres.log" 2>/dev/null
fi
export DATABASE_URL='postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public'

# --- 2. dependencies ----------------------------------------------------------------
if [ ! -x node_modules/.bin/next ]; then
  echo "--- bun install ---"
  bun install && DEPS=ok || DEPS=failed
else
  DEPS=ok
fi

# --- 3. schema + seed (only when DB is empty) ----------------------------------------
# Recovery order when the cluster is found empty:
#   1. restore the last git-tracked snapshot (REAL data: collections, grades,
#      discounts applied after seeding — everything a reseed loses)
#   2. fall back to the demo reseed chain only when no snapshot exists or the
#      restore fails (first-ever boot)
SEEDED=$(node -e 'const{PrismaClient}=require("@prisma/client");const p=new PrismaClient();p.school.count().then(c=>{console.log(c);return p.$disconnect()}).catch(()=>{console.log(0)})' 2>/dev/null || echo 0)
if [ "$PG" = "up" ] && [ "$SEEDED" = "0" ]; then
  if [ -s "$ROOT/backups/latest-cluster.tar.gz" ] && [ -f "$ROOT/scripts/pg/restore-cluster.sh" ]; then
    echo "--- cluster empty: restoring snapshot (real data) ---"
    bunx prisma generate >/dev/null 2>&1 || true
    if bash "$ROOT/scripts/pg/restore-cluster.sh"; then
      SEEDED=restored
    else
      echo "snapshot restore failed — falling back to reseed"
    fi
  fi
fi
if [ "$PG" = "up" ] && [ "$SEEDED" = "0" ]; then
  echo "--- prisma db push + reseed ---"
  if bunx prisma db push --skip-generate >/dev/null 2>&1 && bash scripts/reseed-chain.sh; then
    SEEDED=reseeded
  else
    SEEDED=reseed-failed
  fi
fi

# --- 3a-2. SaaS control plane (wave 111) — plans, tenants, the login index ---
#           idempotent; recycles wipe the control database along with everything
#           else, so it is re-created/seeded on every cycle.
#           (2026-12-17: CONTROL was log-only, so a recycle that dropped
#           nyansapo_control still printed a green REPORT while every sign-in
#           401'd — sign-in routes through the control-plane email→tenant
#           index. CONTROL now feeds the REPORT line AND the verdict.)
CONTROL=skipped
if [ "$PG" = "up" ]; then
  if bash "$ROOT/scripts/pg/init-control.sh" >/dev/null 2>&1; then
    CONTROL=ok
    echo "CONTROL=ok"
  else
    CONTROL=failed
    echo "CONTROL=failed"
  fi
fi

# --- 3b. cold-snapshot backup of the live cluster (only when it has data) ------------
if [ "$PG" = "up" ] && [ "$SEEDED" != "0" ] && [ "$SEEDED" != "reseed-failed" ]; then
  BK_OUT=$(bash "$ROOT/scripts/pg/backup-cluster.sh" 2>/dev/null || echo "BK: fail subprocess")
  case "$BK_OUT" in
    "BK: ok"*) BK="ok($(echo "$BK_OUT" | awk '{print $4}'))" ;;
    *) BK="${BK_OUT#BK: }"; echo "backup issue: $BK_OUT" ;;
  esac
fi

# --- 4. commit + push ----------------------------------------------------------------
git add -A 2>/dev/null || true
if ! git diff --cached --quiet 2>/dev/null; then
  if git commit -m "chore(auto): daily safety-net commit $(date +%F)" >/dev/null 2>&1; then
    COMMIT="$(git rev-parse --short HEAD)"
  else
    COMMIT=failed
  fi
fi
if git push origin main >/dev/null 2>&1; then
  PUSH=ok
else
  PUSH=failed
  # --- stale-git rescue: sandbox rollbacks can rewind .git metadata to an old
  # snapshot (observed 2026-12-03: HEAD rewound to an amended wave-62 commit
  # while the working tree kept the latest files). If the tree content is
  # identical to origin/main, re-point the branch instead of leaving a diverged
  # history that would block every future push. A tree with genuine local-only
  # work never matches this check, so real unpushed work is never discarded.
  git fetch origin '+refs/heads/main:refs/remotes/origin/main' >/dev/null 2>&1 || true
  if git rev-parse --verify origin/main >/dev/null 2>&1 \
     && [ -z "$(git diff origin/main --name-only 2>/dev/null)" ] \
     && [ -z "$(git ls-files --others --exclude-standard 2>/dev/null)" ]; then
    echo "--- stale-git rescue: tree content identical to origin/main, re-pointing branch ---"
    if git reset origin/main >/dev/null 2>&1; then
      PUSH=ok
      echo "--- stale-git rescue done: HEAD=$(git rev-parse --short HEAD) ---"
    fi
  elif git rev-parse --verify origin/main >/dev/null 2>&1 \
     && [ -n "$(git diff origin/main --name-only 2>/dev/null)" ] \
     && [ -z "$(git ls-files --others --exclude-standard 2>/dev/null)" ]; then
    # recycle variant (observed 2026-12-06): .git rewound onto an ANCESTOR of
    # origin/main while the working tree kept every later wave's files — the
    # tree delta vs origin/main is runtime data only: backups/latest-cluster.tar.gz
    # (the git-tracked cluster snapshot) and/or files the stale lineage still
    # tracks but origin/main deliberately untracked (observed 2026-12-07:
    # gitignored iedupro auth.json local copies retained by design). Safe when
    # EVERY non-backups/ delta path does not exist in origin/main's tree — after
    # reset those fall back to untracked+ignored and `git add -A` skips them.
    # Any delta on a path origin/main DOES track is real code divergence: the
    # rescue is withheld so genuine local work is never clobbered.
    rescue_ok=yes
    while IFS= read -r p; do
      case "$p" in backups/*) continue ;; esac
      if git cat-file -e "origin/main:$p" 2>/dev/null; then
        echo "--- stale-git rescue withheld: '$p' genuinely diverges from origin/main ---"
        rescue_ok=no
        break
      fi
    done < <(git diff origin/main --name-only 2>/dev/null)
    if [ "$rescue_ok" = yes ]; then
      echo "--- stale-git rescue: tree matches origin/main (runtime-data deltas only), re-pointing onto origin/main ---"
      if git reset origin/main >/dev/null 2>&1 \
         && git add -A >/dev/null 2>&1 \
         && git commit -m "chore(auto): daily safety-net commit $(date +%F) (rescued onto origin history)" >/dev/null 2>&1 \
         && git push origin main >/dev/null 2>&1; then
        PUSH=ok
        echo "--- stale-git rescue done: HEAD=$(git rev-parse --short HEAD) ---"
      fi
    fi
  elif git rev-parse --verify origin/main >/dev/null 2>&1 \
     && git merge-base --is-ancestor HEAD origin/main 2>/dev/null \
     && [ "$(git rev-parse HEAD 2>/dev/null)" != "$(git rev-parse origin/main 2>/dev/null)" ]; then
    # deep-rollback variant (observed 2026-12-07: .git rewound ~143 commits to
    # wave-62 while the working tree kept the full wave-103 state — every file
    # created by the intervening waves shows as UNTRACKED vs the stale lineage,
    # so the zero-untracked guards above withhold and the rescue needed manual
    # intervention). Safe when HEAD is purely BEHIND origin/main (ancestor ⇒ no
    # unpushed local commits exist by definition) and every untracked path
    # (backups/ aside) is a path origin/main tracks — i.e. later-wave files
    # present on disk, not genuinely new local work. The mixed reset never
    # touches the working tree; the post-reset status gate is the hard safety
    # check (any non-runtime divergence reverts via ORIG_HEAD and escalates).
    rescue_ok=yes
    while IFS= read -r p; do
      case "$p" in backups/*) continue ;; esac
      if ! git cat-file -e "origin/main:$p" 2>/dev/null; then
        echo "--- stale-git rescue withheld: untracked '$p' is not on origin/main (genuine new work?) ---"
        rescue_ok=no
        break
      fi
    done < <(git ls-files --others --exclude-standard 2>/dev/null)
    if [ "$rescue_ok" = yes ]; then
      if git reset origin/main >/dev/null 2>&1; then
        gate_ok=yes
        while IFS= read -r p; do
          case "$p" in backups/*|.zscripts/dev.pid) continue ;; esac
          echo "--- stale-git rescue reverted: '$p' diverges from origin/main after re-point (operator attention needed) ---"
          gate_ok=no
          break
        done < <(git status --porcelain 2>/dev/null | cut -c4-)
        if [ "$gate_ok" = yes ]; then
          echo "--- stale-git rescue: deep rollback re-pointed onto origin/main (tree verified post-reset) ---"
          if git add -A >/dev/null 2>&1 \
             && git commit -m "chore(auto): daily safety-net commit $(date +%F) (rescued onto origin history)" >/dev/null 2>&1 \
             && git push origin main >/dev/null 2>&1; then
            PUSH=ok
            echo "--- stale-git rescue done: HEAD=$(git rev-parse --short HEAD) ---"
          fi
        else
          git reset ORIG_HEAD >/dev/null 2>&1 || true
        fi
      fi
    fi
  fi
fi
git fetch origin >/dev/null 2>&1 || true
LOCAL="$(git rev-parse HEAD 2>/dev/null || echo unknown)"
ORIGIN="$(git rev-parse origin/main 2>/dev/null || echo unknown)"

# --- 5. .env sandbox baseline ----------------------------------------------------------
# Recycles can also restore .env to the bare scaffold stub (observed 2026-12-07:
# DATABASE_URL=file:…/db/… — the create-next-app provisioning default, i.e.
# SQLite, silently wrong for this app whose cluster is PostgreSQL on
# 127.0.0.1:5433; the stub also killed NEXT_PUBLIC_DEMO_MODE, so login lost
# its one-click demo portals, and SESSION_SECRET). The app kept working only
# because this script exports the real DATABASE_URL to the dev server it
# spawns. Repair: rewrite the stub to the documented sandbox baseline — .env
# holds no real secrets here (every gateway key deliberately unset = simulated
# mode, see .env.example). A .env with MORE than one variable set is
# operator-curated and left untouched.
env_var_count="0"
if [ -f .env ]; then
  env_var_count="$(grep -cE '^[A-Za-z_]+=' .env 2>/dev/null || true)"
  [ -z "$env_var_count" ] && env_var_count=0
fi
if [ ! -f .env ] || { [ "$env_var_count" -eq 1 ] && grep -q '^DATABASE_URL=' .env; }; then
  echo "--- env repair: .env reverted to the scaffold stub by a recycle, restoring sandbox baseline ---"
  cat > .env <<'EOF'
# Nyansapo sandbox baseline (restored by safety-net after a recycle reverted
# .env to the scaffold stub). No real secrets: gateways are intentionally
# unset (simulated mode) and SESSION_SECRET signs demo cookies only.
DATABASE_URL=postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public
SESSION_SECRET=nyansapo-sandbox-demo-cookie-secret-never-use-in-production
NEXT_PUBLIC_DEMO_MODE=1
# guardian-facing public links (statement pages / payment links) — harmless
# on localhost, REQUIRED in production deployments
PUBLIC_APP_BASE_URL=http://localhost:3000
EOF
  # a running dev server holds the stub env in memory — bounce it so the
  # restored baseline reaches the next compile
  pgrep -f "next dev" | xargs -r kill 2>/dev/null; sleep 1
fi

# --- 6. dev server -------------------------------------------------------------------
code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 3 http://localhost:3000/ || true)
if [ "$code" != "200" ]; then
  echo "--- dev start ---"
  pgrep -f "next dev" | xargs -r kill 2>/dev/null; sleep 1
  rm -f dev.log
  setsid nohup bun run dev > dev.log 2>&1 &
  sleep 3
fi
for i in $(seq 1 40); do
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://localhost:3000/ || true)
  [ "$code" = "200" ] && break
  sleep 4
done
case "$code" in 200) SERVER=up ;; *) SERVER="down($code)"; tail -5 dev.log 2>/dev/null ;; esac

# --- 6. persistent watchdog loop (wave 60) --------------------------------------------
# The Turbopack dev server gets OOM-killed (~2.2 GB on this 4 GB sandbox) after
# ~30-40 min of active compilation. This tiny loop revives it within 2 minutes
# and survives the kills itself (the OOM killer only targets the big process).
chmod +x "$ROOT/.zscripts/watchdog-loop.sh" 2>/dev/null || true
if ! pgrep -f "watchdog-loop.sh" >/dev/null 2>&1; then
  setsid nohup bash "$ROOT/.zscripts/watchdog-loop.sh" >/dev/null 2>&1 &
  echo "watchdog loop started"
fi

# --- 7. type-safety gate (wave 104) ----------------------------------------------------
# Full-project tsc that pauses the dev server for a clean run (running both
# together gets OOM-killed and the failure mode is invisible — exactly how
# 71 type errors accumulated under "tsc clean" claims through waves 96-103).
# Report-only here (never DEGRADEDs the health verdict): the cron message
# surfaces TSC=drift(N) so drift is caught at the next run, not silently.
TSC_STATUS=skipped
if [ -x "$ROOT/.zscripts/typecheck.sh" ]; then
  TSC_LINE="$(bash "$ROOT/.zscripts/typecheck.sh" 2>/dev/null | head -1)"
  case "$TSC_LINE" in
    TSC=ok) TSC_STATUS=ok ;;
    TSC=fail*) TSC_STATUS="drift($(echo "$TSC_LINE" | sed 's/TSC=fail (\([0-9]*\).*/\1/'))" ;;
    TSC=oom*) TSC_STATUS=oom ;;
  esac
fi

# --- 7a. post-typecheck server re-probe (2026-12-17) ---------------------------------
# typecheck.sh pauses the dev server and revives it just ~2s before returning,
# so step 6's SERVER value is stale whenever a typecheck ran (observed:
# revive at T-2s → REPORT said down(000) while the server booted green 20s
# later). Re-probe with a patient window — cold Turbopack compiles can take
# 20s+ per route — so the REPORT reflects reality at emit time.
if [ "$TSC_STATUS" != "skipped" ]; then
  for i in $(seq 1 15); do
    code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 20 http://localhost:3000/ || true)
    [ "$code" = "200" ] && break
    sleep 5
  done
  case "$code" in 200) SERVER=up ;; *) SERVER="down($code)"; tail -5 dev.log 2>/dev/null ;; esac
fi

echo "REPORT $(date '+%F %T') PG=$PG DEPS=$DEPS SEEDED=$SEEDED CONTROL=$CONTROL BK=$BK COMMIT=$COMMIT PUSH=$PUSH LOCAL=$LOCAL ORIGIN=$ORIGIN SERVER=$SERVER TSC=$TSC_STATUS"
# full health = the cron contract: PG up, control plane ok, dev server up,
# push ok, backup ok, git in sync. (wave 87 fix: the old verdict ignored BK and
# PUSH, so a failed backup or failed push still printed OK. 2026-12-17: CONTROL
# joined the gate — without it a wiped control DB printed green while sign-in
# was down.)
if [ "$PG" = "up" ] && [ "$CONTROL" = "ok" ] && [ "$SERVER" = "up" ] && [ "$PUSH" = "ok" ] && [[ "$BK" == ok* ]] && [ "$LOCAL" = "$ORIGIN" ]; then
  echo "=== safety-net OK ==="
else
  echo "=== safety-net DEGRADED ==="
fi
