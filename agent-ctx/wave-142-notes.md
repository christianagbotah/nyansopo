# Wave 142 — Pocket Alerts (Web Push)

**Date:** 2026-12-18 · **Branch:** main · **Status:** shipped

After wave 141 the install story is real (APK + desktop installers on the
draft release) — but alerts only reached people who had the app open.
Wave 142 adds standard **VAPID Web Push**: payment collections, visitor
arrivals and emergency declarations now land on the device with Nyansapo
closed.

## What shipped

- `PushSubscription` model (tenant DB) — schoolId, userKey (User.id),
  unique endpoint, p256dh/auth keys, userAgent, lastError. One row per
  subscribed device; re-subscribing a device upserts in place.
- `src/lib/push.ts` — the delivery spine: platform VAPID keys
  (env `NYANSAPO_VAPID_*` take precedence; else generated once and
  persisted in SchoolSetting, self-consistent per tenant);
  `pushToUsers` (bounded-parallel fan-out, 404/410 endpoints pruned on
  sight, failures recorded to lastError); `pushSchool` (school users →
  effectivePermissions incl. RoleConfig overrides → permission filter →
  send); `cedis()` money formatting. Fire-and-forget by contract.
- `/api/push` — GET { publicKey, mine }; POST subscribe (binds the
  endpoint to the SESSION user — no cross-user injection), unsubscribe
  (own rows only), test (send to own devices).
- `public/sw.js` — `push` + `notificationclick` handlers, plus the
  `?mode=push` **PUSH_ONLY** registration mode: dev registers
  `/sw.js?mode=push` (no install/activate/fetch — nothing is ever cached
  in dev, the stale-Turbopack-chunk hazard stays closed) while
  production keeps the full offline worker at the same scope. Delivery:
  focused window → postMessage (page toasts, no double OS banner);
  otherwise an OS notification whose click focuses the app and opens the
  deep link. Explicit tags collapse bursts and re-alert.
- `src/lib/push-client.ts` — permission → registration →
  pushManager.subscribe → POST; `onPocketAlert` worker→page channel;
  last-alert trail in localStorage (`nyansapo-pocket-last`).
- `notification-bell.tsx` — the **Pocket alerts** strip: state-aware
  (on = "N devices subscribed" + Test + off switch; off = Turn on;
  unsupported browsers hide the strip); incoming alerts toast with the
  severity colour.
- **Event hooks** (fire-and-forget, never block the request):
  1. Payment recorded → `fees.view` users, actor excluded — ₵ amount,
     learner, invoice, receipt, balance (tag `payment`).
  2. Visitor booked → the visited staff member's portal account
     (`User.staffId`) — name, category, purpose, pass (tag `visitor`).
  3. Emergency siren → EVERY signed-in user of the school, severity
     danger (tag `emergency`); response now reports `pocketAlert`.
- `scripts/smoke-push.ts` (19 checks) + DEPLOY.md "Pocket alerts"
  (VAPID key generation, browser support matrix, shell FCM follow-up) +
  CHANGELOG pocket-alerts era + plan in wave-142-plan.md.

## Verification

- **Smoke 19/19** — including a REAL encrypted push POST over the live
  internet to an echo endpoint (`httpbin.org/post` → 200: byte-identical
  to what a browser push service forwards to the worker), 410-endpoint
  pruning (row deleted), upsert dedupe, subscribe validation gates,
  fan-out permission filtering (teacher, no `fees.view`, excluded; actor
  excluded), and cross-user unsubscribe denial.
- **Browser E2E** (headless) — push-only SW registers
  (`/sw.js?mode=push`), the bell strip renders in the off state, the
  enable-failure toast surfaces, and the worker→page channel is proven
  end-to-end by dispatching a pocket-alert message: toast + the
  localStorage last-alert trail captured (`w142-pocket-strip.png`,
  `w142-pocket-toast.png`). Zero page errors.
- Lint clean; TSC=ok via typecheck.sh (raw tsc OOMs at 2 GB again — the
  pause-dev-server script is the only honest path).

## Notes for later agents

- **The one untestable hop in-sandbox**: a real browser granting
  Notification permission. Headless chrome denies outright; headed chrome
  under Xvfb (even with a D-Bus session bus and a Preferences profile
  pre-seeded `default_content_setting_values.notifications = 1`) still
  reports "denied" — Chrome 158 on this Linux stack has no usable
  notification backend, so `pushManager.subscribe` cannot complete
  ("Failed to fetch": no push-service socket in automation builds).
  Delivery at the protocol level is proven by the smoke; the SW handlers
  are standard Web Push API code.
- The Capacitor shells (WebView) have no Web Push — an FCM plugin
  (`@capacitor/push-notifications`) is the documented follow-up; the
  server fan-out needs no change, only a second subscription source
  (FCM tokens) and a delivery branch in `pushToUsers`.
- `p256dh` must be a REAL P-256 curve point even in tests — ECE
  encryption runs locally before any HTTP; fabricated keys die with
  "Public key is not valid for specified curve" (no statusCode →
  reported as failed, not pruned). The smoke generates one via
  `webpush.generateVAPIDKeys()`.
- agent-browser's daemon spawns a NEW user-data-dir per launch — profile
  patches must target the running instance, and even then Secure
  Preferences HMACs may reset content settings. CDP attach
  (`agent-browser --cdp`) is the reliable way to drive a hand-launched
  chrome with a custom profile.
- The OOM dance bit twice during this wave (cold compile of the push
  chunk with chrome resident): pkill chrome → watchdog revives →
  curl-warm → browser against warm cache. Held both times.
