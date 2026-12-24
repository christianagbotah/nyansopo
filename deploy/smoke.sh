#!/usr/bin/env bash
# ────────────────────────────────────────────────────────────────────────
# Nyansapo post-deploy smoke test — wave 126
#
# Black-box HTTP verification of a LIVE deployment: after bootstrap.sh (or
# any update), run this against the public origin BEFORE announcing the
# school system is live. It exercises the exact paths real traffic takes:
# health, landing render, edge headers, compression, a real login, the
# session context, a school-scope dashboard read, a public school site
# and the installable PWA assets.
#
# Usage:
#   bash deploy/smoke.sh                                    # against the default origin
#   bash deploy/smoke.sh https://app.example.com            # any origin (also staging)
#   bash deploy/smoke.sh https://… head@nyansapo.gh pw      # any account
#   SMOKE_ORIGIN=… SMOKE_EMAIL=… SMOKE_PASSWORD=… bash deploy/smoke.sh
#
# Defaults match the demo seed (head@nyansapo.gh / nyansapo); on a real
# production deployment pass your own head/admin credentials — they are
# used for this run only and never stored.
#
# Requirements: bash + curl (python3 optional, widens two probes).
# Exit code: 0 only if every probe passes; 1 otherwise. Print-friendly.
# ────────────────────────────────────────────────────────────────────────
set -u

ORIGIN="${SMOKE_ORIGIN:-${1:-https://nyansapo.lightworldtech.com}}"
EMAIL="${SMOKE_EMAIL:-${2:-head@nyansapo.gh}}"
PASSWORD="${SMOKE_PASSWORD:-${3:-nyansapo}}"

ORIGIN="${ORIGIN%/}"                       # tolerate trailing slash
# edge probes (compression, HSTS) only make sense through the deployed
# Caddy edge — a direct dev/staging origin over plain HTTP would false-fail.
case "$ORIGIN" in
  http://localhost*|http://127.0.0.1*) EDGE=0 ;;
  https://*)                            EDGE=1 ;;
  *)                           EDGE=0 ;;
esac
PASS=0
FAIL=0
SKIPPED=0
FAILED_PROBES=""

# ── plumbing ─────────────────────────────────────────────────────────────
CURL="curl -sS --max-time 30 --connect-timeout 10"
JAR="$(mktemp)"
trap 'rm -f "$JAR"' EXIT

# http_code <url> [extra curl args…] — curl prints 000 itself on failure;
# no `|| echo 000` fallback (that concatenated into "000000").
probe() { $CURL -w '%{http_code}' "$@" || true; }

ok()   { PASS=$((PASS + 1)); printf '  PASS  %s\n' "$1"; }
bad()  { FAIL=$((FAIL + 1)); FAILED_PROBES="$FAILED_PROBES$1; "; printf '  FAIL  %s\n' "$1"; }
skip() { SKIPPED=$((SKIPPED + 1)); printf '  SKIP  %s\n' "$1"; }
head() { printf '\n%s\n' "$1"; }

# json_get <file> <key> — small, dependency-free JSON string/number read.
json_get() { # $1=json file $2=key
  if command -v python3 >/dev/null 2>&1; then
    python3 -c "import json,sys; d=json.load(open(sys.argv[1])); v=d.get(sys.argv[2]); print('' if v is None else v)" "$1" "$2" 2>/dev/null
  else
    # crude fallback: first-level "key":"value" / "key":number
    sed -n 's/.*"'"$2"'"[[:space:]]*:[[:space:]]*"\{0,1\}\([^",}]*\)"\{0,1\}.*/\1/p' "$1" | head -1
  fi
}

echo "──────────────────────────────────────────────────────────"
echo " Nyansapo smoke test"
echo " origin : $ORIGIN"
echo " account: $EMAIL"
echo " time   : $(date -u '+%Y-%m-%d %H:%M:%SZ')"
echo "──────────────────────────────────────────────────────────"

# ── 1 · health endpoint ───────────────────────────────────────────────────
head "1 · Health endpoint (GET /api/health)"
BODY="$(mktemp)"
CODE=$(probe -o "$BODY" "$ORIGIN/api/health")
if [ "$CODE" = "200" ]; then
  ok "GET /api/health → 200"
  DBOK="$(json_get "$BODY" db)"
  if [ "$DBOK" != "True" ] && [ "$DBOK" != "true" ] && [ "$DBOK" != "1" ]; then
    # cold-start grace: the first DB touch right after a boot can fail while
    # the Prisma engine initialises — one retry before declaring the DB down
    sleep 3
    CODE=$(probe -o "$BODY" "$ORIGIN/api/health")
    DBOK="$(json_get "$BODY" db)"
  fi
  LAT="$(json_get "$BODY" dbLatencyMs)"
  if [ "$DBOK" = "True" ] || [ "$DBOK" = "true" ] || [ "$DBOK" = "1" ]; then
    ok "database reachable (dbLatencyMs=${LAT}ms)"
  else
    bad "health returned ok but db reported down — Postgres not reachable from the app"
  fi
else
  bad "GET /api/health → $CODE (expected 200) — app not serving or crashing"
fi
rm -f "$BODY"

# ── 2 · landing renders ───────────────────────────────────────────────────
head "2 · Landing page (GET /)"
BODY="$(mktemp)"
CODE=$(probe -o "$BODY" "$ORIGIN/")
if [ "$CODE" = "200" ] && grep -q "Nyansapo" "$BODY"; then
  ok "GET / → 200 and renders the Nyansapo landing"
else
  bad "GET / → $CODE (expected 200 with Nyansapo markup)"
fi
rm -f "$BODY"

# ── 3 · edge hardening + compression ──────────────────────────────────────
head "3 · Edge (headers + compression)"
HDRS="$($CURL -D - -o /dev/null -H 'Accept-Encoding: gzip' "$ORIGIN/" || true)"
if printf '%s' "$HDRS" | grep -qi '^x-content-type-options: *nosniff'; then
  ok "X-Content-Type-Options: nosniff present"
else
  bad "X-Content-Type-Options header missing — check Caddy header block / next.config.ts"
fi
if [ "$EDGE" = "1" ]; then
  if printf '%s' "$HDRS" | grep -qi '^strict-transport-security:'; then
    ok "Strict-Transport-Security present (HTTPS deployment)"
  else
    bad "no HSTS header on an HTTPS origin — Caddy header block not active"
  fi
  # wave 133 — CSP ships only when NODE_ENV=production (next.config.ts),
  # so an HTTPS origin (always the production server) must carry it.
  if printf '%s' "$HDRS" | grep -qi '^content-security-policy:.*frame-ancestors'; then
    ok "Content-Security-Policy present with frame-ancestors"
  else
    bad "no Content-Security-Policy on the production origin — next.config.ts edge block or Caddy stripped it"
  fi
  if printf '%s' "$HDRS" | grep -qi '^content-encoding: *\(gzip\|zstd\)'; then
    ok "response body compressed (gzip/zstd)"
  else
    bad "no Content-Encoding on / with Accept-Encoding: gzip — Caddy 'encode' not active"
  fi
else
  skip "HSTS + CSP + compression probes (edge-only — run against the https origin)"
fi

# ── 4 · real login ────────────────────────────────────────────────────────
head "4 · Authentication (POST /api/auth)"
BODY="$(mktemp)"
CODE=$(probe -o "$BODY" -c "$JAR" \
  -H 'Content-Type: application/json' \
  -X POST -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" \
  "$ORIGIN/api/auth")
if [ "$CODE" = "200" ] && grep -q 'nyansapo_session' "$JAR"; then
  ok "login as $EMAIL → 200, session cookie issued"
else
  MSG="$(json_get "$BODY" error)"
  bad "login → $CODE${MSG:+ ($MSG)} — wrong credentials, suspended account, or auth route broken"
fi
rm -f "$BODY"

# ── 5 · session context + a school-scoped read ────────────────────────────
if grep -q 'nyansapo_session' "$JAR" 2>/dev/null; then
  head "5 · Session data (GET /api/context, school dashboard)"
  BODY="$(mktemp)"
  CODE=$(probe -o "$BODY" -b "$JAR" "$ORIGIN/api/context")
  if [ "$CODE" = "200" ]; then
    ok "GET /api/context → 200 (session valid)"
    SCHOOL_ID="$(python3 -c "import json,sys; d=json.load(open(sys.argv[1])); s=d.get('schools') or []; print(s[0]['id'] if s else '')" "$BODY" 2>/dev/null || true)"
    if [ -n "$SCHOOL_ID" ]; then
      CODE2=$(probe -o /dev/null -b "$JAR" "$ORIGIN/api/school/$SCHOOL_ID/dashboard")
      if [ "$CODE2" = "200" ]; then
        ok "GET /api/school/{id}/dashboard → 200 (tenant routing + RBAC working)"
      else
        bad "school dashboard → $CODE2 (expected 200)"
      fi
    else
      skip "no schools on this account — school dashboard probe not run"
    fi
  else
    bad "GET /api/context → $CODE (session cookie not accepted)"
  fi
  rm -f "$BODY"
fi

# ── 6 · public school site ────────────────────────────────────────────────
head "6 · Public school site (GET /site/GEA)"
BODY="$(mktemp)"
CODE=$(probe -o "$BODY" "$ORIGIN/site/GEA")
if [ "$CODE" = "200" ] && grep -q "Golden Excellence" "$BODY"; then
  if grep -q "not published yet" "$BODY"; then
    ok "GET /site/GEA → 200, site route works (site exists but is not published yet — normal on fresh installs)"
  else
    ok "GET /site/GEA → 200, published site renders"
  fi
else
  bad "GET /site/GEA → $CODE (expected 200)"
fi
rm -f "$BODY"

# ── 7 · installable PWA assets ────────────────────────────────────────────
head "7 · PWA assets"
for ASSET in /manifest.webmanifest /sw.js /offline.html /icon-192.png /icon-512.png; do
  CODE=$(probe -o /dev/null "$ORIGIN$ASSET")
  if [ "$CODE" = "200" ]; then ok "GET $ASSET → 200"
  else bad "GET $ASSET → $CODE (expected 200)"; fi
done

# ── 8 · branded 404 ──────────────────────────────────────────────────────
head "8 · Unknown route (branded 404)"
CODE=$(probe -o /dev/null "$ORIGIN/definitely-not-a-page")
if [ "$CODE" = "404" ]; then
  ok "unknown route → 404 (not a 500, not a silent 200)"
else
  bad "unknown route → $CODE (expected 404)"
fi

# ── summary ───────────────────────────────────────────────────────────────
head "Result"
echo "  passed: $PASS · failed: $FAIL · skipped: $SKIPPED"
if [ "$FAIL" -gt 0 ]; then
  echo "  FAILED probes: ${FAILED_PROBES%; }"
  echo
  echo "  ✗ Smoke test FAILED — fix the probes above before going live."
  echo "    Logs: journalctl -u nyansapo -n 100  ·  /var/log/caddy  ·  deploy/README §5"
  exit 1
fi
echo "  ✓ Smoke test PASSED — the deployment answers like production should."
echo "    Next: create your real head account, change every default password,"
echo "    and keep daily backups (deploy/README §5)."
exit 0
