# Wave 96 — The WhatsApp channel (the app Ghana answers on)

## Context
The user's roadmap pillars (two-door graduation · posting-spine accounting ·
online/offline sync · SaaS · CI3 parity) were all complete and browser-verified
after the post-recycle recovery walkthrough. The biggest remaining
real-world gap: WhatsApp existed only as "paste statement links into WhatsApp
manually" — yet WhatsApp is the channel Ghanaian parents actually answer.
SMS stays the fallback of record; WhatsApp becomes the preferred lane.

## What was built

### Providers (`src/lib/whatsapp.ts`)
- **META** — WhatsApp Cloud API (graph.facebook.com/v21.0/{phoneId}/messages,
  messaging_product=whatsapp, preview_url on). Keys via the wave-90
  provider-keys seam (DB-encrypted first, env second).
- **TWILIO** — Twilio WhatsApp (Basic auth, From/To `whatsapp:+233…`).
- **SIMULATED** — default; a Ghana-format number "delivers" (mirrors
  lib/sms.ts), so the demo story stays fully walkable.
- `sendWhatsApp()` logs into the SAME SmsMessage table with
  `channel="WHATSAPP"`, providerRef = gateway message id, and **never debits
  SMS credits** (WhatsApp bills at the provider — debiting credits would
  double-charge).

### Routing seam: `notifyGuardian()`
WhatsApp-first when `SmsSetting.waEnabled && waPreferred` and the number is
reachable (explicit `Student.whatsappPhone`, else guardianPhone — same handset
in Ghana); ANY failure falls back to `sendSms` — a receipt never dies because
one channel hiccuped. `sendAutomated()` rides this seam, so ALL eight event
gates + automation rules (receipts, absences, results, bill reminders) got
WhatsApp-first in one wiring point. Lesson-note STAFF alerts stay pure SMS
(never rerouted onto a guardian's WhatsApp).

### Schema (additive, pushed)
- `SmsMessage.channel` (default "SMS")
- `SmsSetting.waEnabled / waProvider / waPreferred`
- `Student.whatsappPhone` (nullable; blank = same as guardianPhone)

### API
- `ops/sms` GET: setting wa fields, `waStatus` (which providers have keys),
  per-message `channel`
- `save-settings`: wa fields with preserve-on-omit (legacy callers can't
  silently flip the channel)
- `send`: `channel` param — SMS (credit-gated as before) | WHATSAPP
  (credit-free) | AUTO (WhatsApp-first + per-recipient SMS fallback; response
  counts `waSent`/`smsSent`)
- `test-whatsapp`: one honest test message, returns the logged verdict
- `students` create / `update-guardian` + sync-route offline enrolment all
  carry `whatsappPhone`
- `/api/webhooks/whatsapp`: Meta GET handshake (hub.verify_token vs
  WHATSAPP_VERIFY_TOKEN — 403 while unconfigured), POST statuses for both
  providers → SmsMessage.status updates scoped to `channel="WHATSAPP"` rows;
  malformed payloads still 200 (never wedge a provider retry queue)

### UI
- **SMS Centre → Settings**: WhatsApp card (provider select with live
  key-status hints, master switch, prefer-WhatsApp switch, test-send with
  honest failure reasons)
- **Compose**: channel picker — "Auto — WhatsApp first" (default when the
  channel is on; disabled with a "switch it on in Settings" hint when off) vs
  "SMS only"; toast reports the channel split
- **History**: green WhatsApp badge on every WhatsApp row in the shared log
- **Provider Settings**: WhatsApp group (6 keys — Cloud API token/phone-id,
  webhook verify token, Twilio sid/token/from)
- **Students**: Guardian WhatsApp field in the enrol dialog + Parents
  directory edit dialog ("same as phone if blank")

## Verified live (browser, GEA as head@nyansapo.gh)
1. Settings: switched WhatsApp on (SIMULATED) → badge ON → saved
2. Test-send to 024 400 1188 → History row `TEST · WhatsApp badge · Sent`
3. Broadcast to KG 1 — Sunflower (9 guardians) via Auto → 9/9 WhatsApp rows,
   toast channel split, zero console errors
4. **Automated path**: ₵5 cash payment on INV-2026-0065 (Eugene Bediako) →
   receipt RCP-2026-00499 → PAYMENT receipt landed `channel=WHATSAPP`
   ("We have received ₵5.00 for Eugene… Balance ₵2455.00") — then the
   payment was voided via cashier void-payment (reversal posts to the ledger
   per wave 95)
5. Guardian edit: Parents directory → WhatsApp 024 111 2233 saved →
   round-trips through GET students (kept as demo data)
6. Webhooks: GET 403 (wrong + unconfigured token), Meta JSON + Twilio form
   POSTs → `{"ok":true}`
7. Test artifacts cleaned: 10 test SmsMessage rows deleted; voided payment
   reversal in the ledger; `bun run lint` clean

## Ops notes
- Sandbox had recycled AGAIN before this wave (stale .git from Dec 4 + fresh
  working tree): working tree was byte-identical to origin/main@17d687a
  (`git add -A && git diff --cached origin/main` empty) → safe
  `git reset --hard origin/main`; env recovered via safety-net (pg cluster
  restore from snapshot, .env DATABASE_URL, bun install, prisma client
  reinstall — a /tmp-hosted script couldn't resolve `.prisma/client`, moved
  it into the project).
- next-server OOM-killed at 2.99 GB RSS during cold compiles while the
  verification browser was resident (dmesgs confirmed) — recovered by closing
  the browser, letting the watchdog revive + warm routes, then browsing.
  Operating model unchanged: warm without the browser, browse lean, close.
- Wave 93 had already closed the w92 audit residuals (parents directory,
  diet rosters, discount analytics, item-monthly + AP-aging statements,
  Tier-2 registry, credit stats, inventory/expenditure categories) — the
  parity debt list is empty.

## Files touched
`prisma/schema.prisma`, `src/lib/whatsapp.ts` (new), `src/lib/sms.ts`,
`src/lib/provider-registry.ts`, `src/app/api/school/[id]/ops/sms/route.ts`,
`src/app/api/webhooks/whatsapp/route.ts` (new),
`src/app/api/school/[id]/[resource]/route.ts`, `src/app/api/sync/route.ts`,
`src/components/modules/sms-center.tsx`, `src/components/modules/students.tsx`,
`src/components/modules/provider-settings.tsx`
