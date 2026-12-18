# Wave 142 — Pocket Alerts (Web Push for the PWA)

**Date:** 2026-12-18 · **Branch:** main · **Status:** planned → building

After wave 141 the install story is real (APK + installers on the draft
release) — but the product has no push channel: alerts (payments, visitors,
emergencies) are only seen when somebody opens the app. Wave 142 adds
standard **Web Push** so a signed-in user's device is alerted with the app
closed.

## Design

- **Transport**: VAPID Web Push (`web-push` npm). Browser-side: Chromium /
  Android Chrome / installed PWA (iOS 16.4+ installed-to-homescreen).
  The Capacitor shell (WebView) cannot do Web Push — FCM plugin is a
  documented follow-up, not this wave.
- **Keys**: env `NYANSAPO_VAPID_PUBLIC_KEY` / `NYANSAPO_VAPID_PRIVATE_KEY`
  take precedence; fallback generates a keypair once and persists it in
  SchoolSetting (self-consistent per tenant; documented that production
  deployments should set env keys before rollout).
- **Schema**: `PushSubscription` (tenant DB): schoolId, userKey (User.id),
  endpoint (unique), p256dh, auth, userAgent, lastError.
- **API** `/api/push` (session-auth): GET → { publicKey, mine }; POST
  action subscribe | unsubscribe | test. Subscribe binds the endpoint to
  the *session* user — no cross-user injection.
- **SW**: `/sw.js` gains `push` + `notificationclick` handlers and a
  `?mode=push` PUSH_ONLY registration mode (skips install/activate/fetch
  entirely) — dev registers the push-only variant, killing the stale-chunk
  hazard that keeps SW off in dev today, while production keeps the full
  offline SW at the same scope.
- **Delivery UX**: focused client → postMessage (page toasts, stores
  `nyansapo-pocket-last`); else OS notification; click → focus/open url.
- **Fan-out** (`pushSchool`): school users (ACTIVE) → effectivePermissions
  (role defaults + overrides + RoleConfig) → permission filter → send.
  404/410 endpoints are pruned automatically.
- **Triggers (fire-and-forget, never block the request)**:
  1. Payment recorded → `fees.view` users (actor excluded) — amount,
     learner, receipt, balance.
  2. Visitor booked → the linked portal account of the staff member being
     visited (SMS/email/bell precedent continues).
  3. Emergency siren → EVERY user of the school (danger, overrides).

## Verification

- `scripts/smoke-push.ts`: key stability, subscribe/re-subscribe dedupe,
  test-send against a live echo endpoint (real encrypted push over HTTP),
  404-endpoint pruning, fan-out permission filtering.
- Browser E2E: SW registers in push-only mode, permission flow, subscribe
  wiring, in-page pocket-alert toast on a real push, zero page errors.
- Lint + TSC (typecheck.sh) + safety-net green; CI green on push.
