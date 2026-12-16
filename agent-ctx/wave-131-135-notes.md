# Waves 131–135 — the production-readiness closing run

**Date:** 2026-12-16 · **Branch:** main · **Status:** shipped (through 547e0e6 + safety-net 19ca107)

## What happened

Directive: continue the production-readiness program autonomously,
push after every wave. Five waves shipped back-to-back; every wave
was browser/curl-verified before its push.

## Wave 131 — graceful session-expiry UX (87e3b63)

A 401 while the client still holds a session (7-day TTL crossed,
rotated secret) used to toast "Request failed (401)" across every
module on a dead shell. Now a central `unauthorized()` gate in the
API client expires the session once: store wipes, shell swaps to the
sign-in screen, amber notice explains the 7-day policy. Login's own
401 (wrong password) never trips it — the gate only fires while a
session is live.

**The verification lesson:** the sandbox dev script's
`AUTH_TRUST_HEADER=1` authenticates the client-asserted x-user-id
header even with a dead cookie, so "restart with a rotated secret"
didn't produce 401s. The honest test: run the server with the trust
header OFF, log in via pure cookie auth, then swap the browser's
cookie for an expired-but-validly-signed token (crafted with node
using the same HMAC format). Background poller hit the 401 →
login screen + banner appeared. Screenshot:
`agent-ctx/wave131-expired-banner.png`.

Also: dev-server restarts trigger Turbopack HMR reloads that reset
the SPA (screen not persisted → landing), so mid-session expiry must
be tested without restarting the server.

## Wave 132 — account lockout (57c1256)

Defense-in-depth under the per-IP limiter: 5 consecutive wrong
passwords lock ONE account for 15 minutes regardless of source IP.
Enumeration discipline: probes and wrong passwords always get the
generic 401; only a CORRECT password during a lock learns it's
locked (423 + minutes remaining). Lock is not extended by further
wrong attempts; success clears the counter. LOCK/UNLOCK audit rows.

- Schema: `User.failedLogins` + `User.lockedUntil`; migration
  `20261216130000_account_lockout` deployed to main AND
  `nyansapo_template` (control plane has no User table — verified).
- RBAC console: amber "locked" badge + "Unlock sign-in" helpdesk
  action; admin password reset also clears the lock (resetting a
  forgotten password implies unlocking).
- Live chain: 5 wrong → generic 401s + LOCK audited → correct pw →
  423 "locked for 13 more minutes" → unknown email → generic 401 →
  unlock via console (badge clears, toast) → sign-in 200.

**Operational gotcha:** a shell loop that runs curl twice per
iteration burns the 10/5min IP window in 5 iterations. And
`.zscripts/dev.sh` does NOT kill a running server — a failed
restart dies with EADDRINUSE and the old process keeps serving.
Kill by pid, then start.

## Wave 133 — Content-Security-Policy (7af722b)

The last missing security header. Production-only (same pattern and
reason as XFO/HSTS: frame-ancestors 'self' would block the sandbox
preview's cross-origin embed; dev needs eval for HMR). Pragmatic
baseline: object-src 'none', base-uri/form-action 'self',
connect-src 'self', frame-ancestors 'self', img/font data:; scripts
keep unsafe-inline (App Router inline hydration; nonce middleware is
the documented next step) and unsafe-eval (untested in prod builds —
drop first when tightening).

Resource audit that shaped it: fonts self-host via next/font;
website builder converts uploads to data URLs; media serves from
/api/media; websocket same-origin through the gateway; payment
checkouts are top-level navigations (CSP fetch directives don't
apply) — no third-party hosts anywhere. Verified by evaluating the
config with NODE_ENV=production (11 directives on /:path*) and by
curl on dev (header absent). `deploy/smoke.sh` now asserts CSP +
frame-ancestors on HTTPS origins; 14/14 PASS on the dev origin with
the CSP probe correctly edge-skipped.

## Wave 134 — hot-path indexes (547e0e6)

The audit found Payment (4k rows), InvoiceItem,
AttendanceSession/Record, Mark and Enrollment with ZERO secondary
indexes — every dashboard/billing/register/gradebook query a seq
scan. Twelve indexes added (migration
`20261216140000_hot_path_indexes`, main + template), compound order
matching observed where-clauses. EXPLAIN before/after captured:
all five probe queries flipped Seq Scan → Index Scan; the payments
dashboard query reads the (schoolId, paidAt) index BACKWARD for
latest-first ordering with no Sort node.

**The schema-validation catch:** the plan included
Student(schoolId, status) — but Student has no schoolId (roster
scope rides on Enrollment). `prisma db push` rejected it with
P1012 before anything shipped; the migration was corrected to drop
it. Also fixed: a MultiEdit typo that corrupted "iEduPro" in a
schema comment — review diffs after bulk edits.

## Wave 135 — final sweep

- smoke.sh 14/14 PASS
- Browser: dashboard (62% collected, live data), staff register
  module, Fees & Billing (127 invoices, ₵350k) — zero console/page
  errors. `agent-ctx/wave135-final-dashboard.png`
- safety-net REPORT fully green: PG=up, SEEDED=10, BK=ok, PUSH=ok,
  LOCAL=ORIGIN, SERVER=up, TSC=0 errors

## Production-readiness ledger (current)

CLOSED: passwords (w82) · sessions (w82) · rate limiting + headers
(w82/133) · error boundaries (w82+) · audit trail (w31+) · backups
with retention (w83+) · smoke kit (w126/133) · SEO (w127) ·
CHANGELOG + release runbook (w128) · session-expiry UX (w131) ·
account lockout (w132) · CSP (w133) · hot-path indexes (w134) ·
monitoring + deploy docs (DEPLOY.md §83)

Remaining (documented, not blocking go-live): nonce-based CSP,
dropping unsafe-eval after the first exercised prod build, Zod
coverage beyond the 2 critical routes (manual validation is
consistent elsewhere).
