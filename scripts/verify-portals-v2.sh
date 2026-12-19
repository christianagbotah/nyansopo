#!/bin/bash
# 13-role portal matrix with the deterministic login recipe:
#   clear storage → landing "Sign in" → fill inputs natively → submit → verify store.
# Per role: session identity, landing module, main heading, nav size, error scan.
set -u
cd /home/z/my-project
AB="agent-browser"
BASE="http://localhost:3000"
OUT="agent-ctx/portal-matrix.txt"
mkdir -p agent-ctx
: > "$OUT"

login_role() {
  local EMAIL="$1"
  $AB eval "localStorage.clear(); 'ok'" > /dev/null 2>&1
  $AB reload > /dev/null 2>&1
  $AB wait --load networkidle > /dev/null 2>&1
  sleep 1
  $AB eval "(() => { const b = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Sign in'); if (!b) throw 0; b.click(); return 1 })()" > /dev/null 2>&1
  sleep 1
  $AB eval "(() => { const inputs = Array.from(document.querySelectorAll('input')); const em = inputs.find(i => i.type === 'email') || inputs[0]; const pw = inputs.find(i => i.type === 'password'); if (!em || !pw) throw 0; const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set; set.call(em, '$EMAIL'); em.dispatchEvent(new Event('input', {bubbles:true})); set.call(pw, 'nyansapo'); pw.dispatchEvent(new Event('input', {bubbles:true})); return 1 })()" > /dev/null 2>&1
  $AB eval "(() => { const b = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Sign in'); b.click(); return 1 })()" > /dev/null 2>&1
  $AB wait --fn "(() => { try { const st = JSON.parse(localStorage.getItem('nyansapo-store')||'{}').state||{}; return !!st.session } catch(e) { return false } })()" --timeout 30000 > /dev/null 2>&1
  sleep 3
}

probe() {
  local WHO="$1" EMAIL="$2"
  echo "──── $WHO ($EMAIL)"
  login_role "$EMAIL"
  local ID=$($AB eval "(() => { try { const st = JSON.parse(localStorage.getItem('nyansapo-store')||'{}').state||{}; return JSON.stringify({email: (st.session&&st.session.email)||'NONE', role: (st.session&&st.session.role)||'NONE', module: st.module||'?'}) } catch(e) { return '{\"email\":\"PAGE-BROKEN\"}' } })()" 2>/dev/null)
  echo "  id: $ID"
  local HEAD=$($AB eval "(document.querySelector('main h1') || document.querySelector('main h2') || {innerText:'(none)'}).innerText.slice(0,60)" 2>/dev/null)
  local NAVN=$($AB eval "document.querySelectorAll('aside nav button').length" 2>/dev/null)
  local ERR=$($AB eval "(() => { const t = document.body.innerText.toLowerCase(); return ['something went wrong','application error','unhandled'].some(s => t.includes(s)) ? 'YES' : 'no' })()" 2>/dev/null)
  echo "  head: $HEAD · navBtns=$NAVN · boundaryErrors=$ERR"
  echo "$WHO | $ID | head=$HEAD | nav=$NAVN | err=$ERR" >> "$OUT"
}

probe "super-admin"     "super@nyansapo.gh"
probe "headteacher"     "head@nyansapo.gh"
probe "proprietor"      "proprietor@nyansapo.gh"
probe "bursar"          "bursar@nyansapo.gh"
probe "cashier"         "cashier@nyansapo.gh"
probe "teacher"         "teacher@nyansapo.gh"
probe "conductor"       "conductor@nyansapo.gh"
probe "librarian"       "librarian@nyansapo.gh"
probe "staff"           "staff@nyansapo.gh"
probe "parent"          "parent@nyansapo.gh"
probe "student"         "student@nyansapo.gh"
probe "zonal-rep"       "zone.adenta@nyansapo.gh"
probe "national-gnacops" "national@nyansapo.gh"

echo "MATRIX DONE — see $OUT"
cat "$OUT"
