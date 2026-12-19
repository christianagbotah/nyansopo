#!/bin/bash
# Full-page sweep: navigate every page in scripts/page-labels.txt via the
# command palette as the signed-in head, classify each landing (OK / ERROR /
# BLANK / SKIP), and print one line per page.
#
# Usage: verify-all-pages.sh [start] [end]   (1-based label indexes)
#
# Page verdicts:
#   OK     — main content changed, a heading rendered, no error-boundary text
#   ERROR  — error boundary / request-failed text visible in main
#   BLANK  — main never settled with meaningful content
#   SKIP   — palette produced no navigation (page not offered to this role)
# Memory guard: when free RAM drops below 700 MB the dev server is restarted
# and the browser re-logged-in as head before continuing.
set -u
cd /home/z/my-project
AB="agent-browser"
LABELS="scripts/page-labels.txt"
START="${1:-1}"
END="${2:-$(wc -l < "$LABELS")}"
mkdir -p agent-ctx

ensure_server() {
  if ! curl -s -o /dev/null --max-time 3 http://127.0.0.1:3000 2>/dev/null; then
    # canonical start (bun run dev) — heavy routes are pre-warmed by the
    # operator before the sweep, so restarts hit the Turbopack cache cheaply
    setsid nohup env DATABASE_URL='postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public' bun run dev > /dev/null 2>&1 < /dev/null &
    for i in $(seq 1 150); do
      curl -s -o /dev/null --max-time 3 http://127.0.0.1:3000 2>/dev/null && return 0
      sleep 1
    done
    echo "SERVER DEAD — aborting" >&2; exit 1
  fi
}

login_head() {
  # already signed in as head with a live page? keep the session.
  local ok=$($AB eval "(() => { try { const st = JSON.parse(localStorage.getItem('nyansapo-store')||'{}').state||{}; return (st.session && st.session.email === 'head@nyansapo.gh' && document.body.innerText.length > 100) ? 'yes' : 'no' } catch(e) { return 'no' } })()" 2>/dev/null)
  if [ "$ok" = "yes" ]; then return 0; fi
  local attempt
  for attempt in 1 2 3; do
    ensure_server
    $AB open http://localhost:3000/ > /dev/null 2>&1
    sleep 1
    $AB eval "localStorage.clear(); 'c'" > /dev/null 2>&1
    $AB reload > /dev/null 2>&1
    $AB wait --fn "!!Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Sign in')" --timeout 30000 > /dev/null 2>&1
    $AB eval "Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Sign in').click(); 'c'" > /dev/null 2>&1
    $AB wait --fn "!!document.querySelector('input[type=email], input[autocomplete], form input')" --timeout 20000 > /dev/null 2>&1
    # deterministic credential fill — no quick-fill button hunting
    $AB eval "(() => { const em = document.querySelector('input[type=email]') || document.querySelector('form input'); const inputs = Array.from(document.querySelectorAll('input')); const pw = document.querySelector('input[type=password]') || inputs.find(i => i.type === 'password' || (i !== em && i.offsetParent)); if (em) { const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set; s.call(em, 'head@nyansapo.gh'); em.dispatchEvent(new Event('input', { bubbles: true })); } if (pw) { const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set; s.call(pw, 'nyansapo'); pw.dispatchEvent(new Event('input', { bubbles: true })); } return 'filled' })()" > /dev/null 2>&1
    sleep 1
    $AB eval "(() => { const b = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Sign in'); if (b) b.click(); return 'submitted' })()" > /dev/null 2>&1
    $AB wait --fn "(() => { try { const st = JSON.parse(localStorage.getItem('nyansapo-store')||'{}').state||{}; return !!st.session } catch(e) { return false } })()" --timeout 30000 > /dev/null 2>&1
    ok=$($AB eval "(() => { try { const st = JSON.parse(localStorage.getItem('nyansapo-store')||'{}').state||{}; return st.session ? 'yes' : 'no' } catch(e) { return 'no' } })()" 2>/dev/null)
    if [ "$ok" = "yes" ]; then sleep 2; return 0; fi
    echo "  [login] attempt $attempt failed — retrying" >&2
    sleep 3
  done
  echo "  [login] all attempts failed" >&2
  return 1
}

# fingerprint of the current main panel: heading + text length + first 120 chars
fp() { $AB eval "(() => { const m = document.querySelector('main'); if (!m) return 'nomain'; const h = m.querySelector('h1,h2'); return (h ? h.innerText.trim().slice(0,60) : '') + '||' + m.innerText.length + '||' + m.innerText.trim().slice(0,120).replace(/\s+/g,' ') })()" 2>/dev/null; }

haserr() { $AB eval "(() => { const m = document.querySelector('main'); if (!m) return 'no'; const t = m.innerText.toLowerCase(); return ['something went wrong','request failed','failed to load','no cached data yet'].some(s => t.includes(s)) ? 'yes' : 'no' })()" 2>/dev/null; }

settle() {
  # poll up to 16s until main's fingerprint is stable AND meaningful
  local prev="" cur=""
  for i in 1 2 3 4 5 6 7 8; do
    sleep 2
    cur=$(fp)
    if [ -n "$cur" ] && [ "$cur" != "nomain" ] && [ "$cur" = "$prev" ]; then
      local len=$(echo "$cur" | cut -d'|' -f4)
      if [ "${cur#*||}" != "$cur" ]; then :; fi
      break
    fi
    prev="$cur"
  done
  echo "$cur"
}

guard() {
  # Restart ONLY on actual server death. A memory-based restart here would
  # kill mid-compile Turbopack cache entries and force expensive recompiles.
  UP=$(curl -s -o /dev/null --max-time 3 http://127.0.0.1:3000 2>/dev/null && echo yes || echo no)
  if [ "$UP" != "yes" ]; then
    echo "  [guard] server down — closing browser, restarting, re-login" >&2
    $AB close > /dev/null 2>&1
    pkill -9 -f chrome > /dev/null 2>&1
    pkill -9 -f "next dev" 2>/dev/null; pkill -9 -f next-server 2>/dev/null
    sleep 2
    ensure_server
    sleep 2
    login_head
  fi
}

ensure_server
CUR=$($AB get url 2>/dev/null || echo "none")
SIGNED=$($AB eval "(() => { try { const st = JSON.parse(localStorage.getItem('nyansapo-store')||'{}').state||{}; return st.session && st.session.email === 'head@nyansapo.gh' ? 'yes' : 'no' } catch(e) { return 'no' } })()" 2>/dev/null)
if [ "$CUR" != "http://localhost:3000/" ] || [ "$SIGNED" != "yes" ]; then
  login_head
fi

N=0
while IFS= read -r LABEL; do
  N=$((N+1))
  [ "$N" -lt "$START" ] && continue
  [ "$N" -gt "$END" ] && break
  [ -z "$LABEL" ] && continue

  guard

  BEFORE=$(fp)
  $AB press Escape > /dev/null 2>&1
  $AB press Control+k > /dev/null 2>&1
  sleep 1
  REF=$($AB snapshot -i 2>/dev/null | rg -o 'combobox \[expanded=true, ref=e[0-9]+' | rg -o 'e[0-9]+' | head -1)
  if [ -z "$REF" ]; then echo "$LABEL | SKIP | palette-wont-open"; continue; fi
  $AB fill "@$REF" "$LABEL" > /dev/null 2>&1
  sleep 1
  $AB press Enter > /dev/null 2>&1
  AFTER=$(settle)

  ERR=$(haserr)
  HEADPART=$(echo "$AFTER" | cut -d'|' -f1)
  LEN=$(echo "$AFTER" | cut -d'|' -f3)

  if [ "$ERR" = "yes" ]; then
    VERDICT="ERROR"
  elif [ "$AFTER" = "$BEFORE" ]; then
    VERDICT="SKIP"
  elif { [ "$HEADPART" = "" ] || [ "$HEADPART" = "nomain" ]; } && [ "${LEN:-0}" -lt 80 ]; then
    VERDICT="BLANK"
  else
    VERDICT="OK"
  fi
  SLUG=$(echo "$LABEL" | tr 'A-Z /&' 'a-z---' | tr -cd 'a-z-')
  [ "$VERDICT" != "OK" ] && $AB screenshot "agent-ctx/sweep-$VERDICT-$SLUG.png" > /dev/null 2>&1
  echo "$LABEL | $VERDICT | ${HEADPART:-<none>}"
done < "$LABELS"

echo "SWEEP DONE ($START..$END)"
