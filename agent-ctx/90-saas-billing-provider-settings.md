# 90 — Market-readiness wave: SaaS billing + provider keys + hardening

## Why

The gap analysis (post-wave-89) named six blockers between the product and the
Ghana market. This wave closes the four that are code:

1. **No way to charge schools** → full SaaS billing layer (greenfield — rg confirmed
   zero prior subscription/licensing code)
2. **Payment/SMS keys needed SSH + restart** → Provider Settings admin page,
   keys encrypted at rest, resolved DB-first everywhere
3. **Dev-mode auth in production paths** → trust-header refused under production
4. **DPA posture** → data-protection page on every school's public website

Plus the ops fixes discovered along the way (see Ops section).

## What was built

### SaaS billing (Nyansapo charging schools)

- **Models**: `SaasPlan` (per-student-per-term pricing, trial days, feature
  bullets), `SaasSubscription` (TRIALING→ACTIVE→PAST_DUE→EXPIRED/CANCELLED,
  period + grace window), `SaasInvoice` (NSB-YYYY-NNNNNN), `SaasPayment`
  (MOMO/PAYSTACK/FLUTTERWAVE/BANK/CASH).
- **Engine** (`src/lib/saas.ts`): auto-trial on first state read (existing
  schools never brick), Ghana term labels (GES calendar), sequential invoice
  numbers, `createTermInvoice` at plan rate × enrolled students. **Enforcement
  is SOFT** — banner only, 14-day grace, never a lockout mid-term.
- **API**: `/api/saas/state` (school-scoped read for the banner) and
  `/api/saas/billing` (platform-gated: plan.upsert, sub.activate/start-trial/
  extend-grace/cancel, invoice.create/mark-paid/void).
- **UI** (`saas-billing.tsx`): Overview (schools, active, trialing, collected,
  outstanding, overdue + start-subscription strip), Plans (cards + editor
  dialog), Subscriptions (renew / +14d grace / cancel), Invoices (record
  payment dialog, void). Shell banner for admins: trial countdown / past-due
  grace / expired, with an "Open billing" shortcut.
- **Seed** (`bun run seed:saas`): Starter ₵6 / Growth ₵12 / Association ₵25 per
  student per term + `platform@nyansapo.gh` (SYSTEM_ADMIN).

### Provider settings (payments + SMS/OTP from the UI)

- **Model**: `ProviderSetting` — key = the classic env-var name, value
  AES-256-GCM encrypted (`src/lib/secrets.ts`, scrypt-derived from
  SETTINGS_SECRET → SESSION_SECRET).
- **Resolution seam** (`src/lib/provider-keys.ts`): DB-first, env-second,
  60s cache. Every integration rewired: paystack, flutterwave, hubtel
  (payments + SMS + merchant account), sms dispatch (Arkesel/Termii),
  payment-requests provider selection, and all three webhook signature
  verifications.
- **API**: `/api/admin/providers` — list (masked + source badge), set, clear,
  test (live Paystack balance call; presence check elsewhere).
- **UI** (`provider-settings.tsx`): 12 keys in Payments (8) + SMS & OTP (4)
  groups, password inputs, Save/Test/Remove, dashboard hints, configured
  counters. **OTP delivery rides these SMS gateways** — no separate config.

### Hardening + DPA

- `AUTH_TRUST_HEADER` is now refused under `NODE_ENV=production` unless
  `ALLOW_INSECURE_TRUST_HEADER=1` is set explicitly (session.ts).
- `bun run check:prod` — pre-launch env validation (secret strength, trust
  header off, DATABASE_URL, key presence notes).
- `.env.example` documents every provider key + DB-first precedence.
- Public websites: `SiteSetting.dataProtection` column → Pages tab editor
  (with DPA Act 843 prompt structure) → "Data protection" footer link +
  static page on the public site.

## Verification (browser + API, all green)

- API via curl (API-first compile order, see Ops): billing GET (3 plans),
  state GET (auto-trial created: TRIALING, 126 students, 30 days),
  **activate → invoice NSB-2026-000001 raised at 126 × ₵12 = ₵1,512.00**,
  **mark-paid (MoMo, ref MTN-TEST-001) → invoice PAID → state ACTIVE/ok**,
  provider set (masked `test••••••••c123`) / test / clear, **encryption at
  rest confirmed (no plaintext in the DB row)**.
- Browser (proprietor): nav shows both modules; banner "Starter trial — 30
  days left / Trial ends 3 Jan"; billing Overview live (Collected ₵1,512.00
  from the API test), Plans/Subscriptions/Invoices tabs all render real rows;
  Provider Settings renders 12 keys; typed an Arkesel key → Save → "Key
  saved" toast → encrypted DB row → cleared. Screenshots: w90-*.png.
- `bun run lint` clean.

## Ops — the dev-server murder mystery (root-caused this wave)

The dev server began dying mid-"Compiling /" repeatedly. Trail of evidence:

1. Watchdog + dev died together with no logs → suspected platform resets.
2. cgroup `oom_kill` counters climbing while `memory.limit_in_bytes` = 4 GB
   and peak usage looked tiny → contradiction.
3. **dmesg smoking gun**: `oom-kill:constraint=CONSTRAINT_NONE … global_oom …
   Out of memory: Killed process (next-server) anon-rss:2844644kB` — the HOST
   (shared node) OOM-kills the compiling worker at ~2.8 GB RSS; the sandbox's
   own limits are irrelevant.
4. Compiles succeed when host pressure is low and die when it spikes — the
   wave-85 "proven floor" comments were describing a moving target.
5. **The compounding bug**: any verification flow that curled `/` first
   triggered the heavy landing compile (high baseline RSS), so the NEXT route
   compile got killed. **API-first compile order** (fresh worker → small API
   route → …) sidesteps it, and Turbopack's persistent cache accumulates
   progress across deaths.
6. Config: `turbopackMemoryLimit` 1280 → 1664 (wave-90 modules pushed the
   first compile past 1280; 2048 got host-killed), V8 back to 1024.
7. Double-start race documented: manual `bun run dev` + watchdog restart =
   two Turbopack compiles at once = guaranteed OOM. **One watchdog owns the
   lifecycle** — never start the dev server by hand alongside it.

Also fixed in-flight: a `??`/`||` mixing parse error in hubtel.ts (blocked the
whole client bundle) and a React "component-as-child" crash in
provider-settings (lucide icon returned as type, rendered as element).

## Still open (not code)

Pilot validation with real schools, live payment certification, Play Store
listing, and the multi-operator split of platform roles (noted in
platform-auth.ts) — all business/ops steps, deliberately out of scope.
