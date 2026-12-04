# Wave 82 — Security hardening (production blocker #1 of 3 closed)

Date: 2026-12-01 · Commit: (this commit) · Session survived TWO sandbox rollbacks (#10, #11)

## Why
The production-readiness audit (this session) confirmed three hard blockers:
1. **Plaintext passwords** — `/api/auth` compared `user.password !== password` verbatim.
2. **Forgeable identity** — every API call trusted the client-asserted `x-user-id`
   header (the gateway injects nothing; `src/lib/api.ts` sent it from the store).
3. **No edge hardening** — no rate limiting, no security headers, `x-powered-by` on.

## What shipped

### Passwords: scrypt with transparent migration (`src/lib/password.ts`)
- node:crypto scrypt, OWASP-referenced params (N=2^16, r=8, p=1, 32-byte key),
  self-describing stored format `scrypt$N$r$p$saltB64$keyB64` (params ride the row,
  future bumps verify against each row's own params). `maxmem` raised explicitly
  (node default 32 MiB < 128·N·r).
- Legacy plaintext rows: constant-time compare, and **transparently upgraded to a
  hash on the next successful login** (`data.password = hashPassword(...)` in the
  login route). `scripts/hash-passwords.ts` bulk-hashes (idempotent, skips
  `scrypt$`-prefixed rows). No schema change; `User.password` is a plain String.

### Sessions: HMAC-signed HTTP-only cookie (`src/lib/session-token.ts`)
- Login mints `nyansapo_session = uid.expMs.hmacSHA256-b64url`; 7-day TTL;
  HttpOnly, SameSite=Lax, Secure only behind `x-forwarded-proto: https`.
- `getUser` (session.ts) verifies cookie signature + expiry (constant-time), then
  loads the user. The `x-user-id` header path survives **only when
  `AUTH_TRUST_HEADER=1`** — set in the `dev` script (package.json) so sandbox demo
  sessions keep working; production (`start`) never sets it → cookie-only.
- Secret: `SESSION_SECRET` env wins; otherwise a random per-process secret
  (unforgable; production logs a loud warning that restarts drop sessions).
- `DELETE /api/auth` clears the cookie; `store.logout()` fires it best-effort.

### Rate limiting + edge headers
- `src/lib/rate-limit.ts`: in-memory fixed-window limiter (stack policy: local
  memory), IP = first `x-forwarded-for` hop. Login: 10 attempts / 5 min / IP,
  429 + `Retry-After`.
- `next.config.ts`: `poweredByHeader: false` + `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: SAMEORIGIN` (not DENY — print iframes), `Referrer-Policy:
  strict-origin-when-cross-origin`, `Permissions-Policy` (camera/mic off,
  geolocation self), HSTS only in production.
- Failed + successful logins both land in the audit trail (action LOGIN,
  entity "auth", summary carries the IP). Generic 401 copy — no user enumeration.
- `.env.example`: SESSION_SECRET / AUTH_TRUST_HEADER / PUBLIC_APP_BASE_URL documented.

## Verified (curl + browser)
- Wrong password → 401 generic. Correct → 200 + HttpOnly cookie; audit row written.
- **Cookie-only** authenticated `/api/context` → 200 (the production path).
- Header-only → 200 in sandbox (AUTH_TRUST_HEADER=1 active). No credentials → 401.
- **Forged cookie** (bad HMAC) → 401.
- Security headers present on `/`; `x-powered-by` gone.
- Transparent upgrade: cashier row reverted to plaintext → login 200 → row now
  `scrypt$…`. Bulk script: 16 hashed, 0 remaining.
- Browser (agent-browser): demo-dropdown login → dashboard fully populated
  (126 learners, ₵225k/₵352k, 89% attendance), reload keeps session, Sign out
  clears cookie (server DELETE confirmed), re-login mints fresh cookie.
  Screenshot: agent-ctx/w82-dashboard-cookie-session.png.
- Brute force: 12 rapid attempts → 401×5 then 429 + `retry-after: 143`.
  (Dev restarted after the test to clear the in-memory window for sandbox users.)
- `bun run lint` clean. Two rollbacks mid-session recovered via playbook;
  safety-net auto-commit `732abe6` carried the W82 files through rollback #11.

## Production-readiness ledger
- Blocker 1 (passwords) — **CLOSED**.
- Blocker 2 (sessions) — **CLOSED** (cookie auth live; header trust now a
  sandbox-only opt-in flag).
- Blocker 3 (edge hardening) — **PARTIAL**: rate limiting + headers done;
  remaining for wave 83: prisma migrate baseline, offsite backups, exercised
  `bun run build`+standalone, monitoring, demo-credential policy for go-live.
