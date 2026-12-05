# 92 — Tenant subdomains via Cloudflare

## Spec (from the operator)
Schools choose a name at signup (e.g. adomschool) → the system creates
`adomschool-nyansapo.lightworldtech.com` via the Cloudflare API (DNS + HTTPS);
the VPS host is already configured to serve these hosts.

## What was built

- **`School.subdomain`** (unique, nullable) — the tenant slug.
- **`src/lib/cloudflare.ts`** — the Cloudflare client: slug validation
  (3–32 chars, charset, no leading/trailing hyphen, 29 reserved words),
  full-domain builder (`<slug>-nyansapo.<zone>`, suffix/zone configurable),
  DNS create/list/delete via API v4 (idempotent: error 81057 "already
  exists" counts as success; A-record for IPv4 targets, CNAME otherwise,
  ttl 1 + proxied → Cloudflare terminates HTTPS at the edge),
  `slugFromHost()` for request-host → tenant resolution. Keys resolve
  DB-first through the wave-90 provider-keys seam.
- **Provider Settings → Domain group** (6 keys): API token (secret), Zone
  ID, Zone name, DNS target (the VPS), subdomain suffix, proxied flag.
- **APIs**:
  - `GET /api/public/subdomain?slug=` — live availability (validation +
    DB uniqueness + full-domain preview)
  - `GET /api/public/tenant` — resolves the request host
    (x-forwarded-host → host) to the school; powers per-school login
    branding
  - `POST /api/onboard` — accepts `subdomain`; validated BEFORE any tenant
    row is created; DNS created best-effort after (status persisted in
    SchoolSetting KV `subdomain.dns`: active | pending | error)
  - `/api/school/[id]/ops/subdomain` — GET status; POST set (frees the old
    DNS record on rename) / retry (after keys are fixed) / release
- **UI**: signup wizard "Your school web address" field with debounced
  live availability + full-domain preview; Setup wizard Profile step →
  "Your school web address" card (current domain, Live/DNS-pending/error
  badge, retry, release, set/change); Login shows "Welcome back to
  <School>" + motto when visited via the school's own domain.

## Verification (all green)

- Logic (19/19): slug normalize/validate (length, charset, hyphens,
  reserved www/api/…), host→slug (correct host with/without port;
  apex/foreign-domain/no-suffix/wrong-suffix/null correctly rejected),
  full-domain build.
- DB (4/4): free → reserve → duplicate rejected by the unique constraint →
  release.
- HTTP: availability (reserved/taken/available with preview); signup with
  subdomain → 200, `dns.pending` without keys (name still reserved);
  taken-slug re-check; **tenant routing: `Host:
  adomschool-nyansapo.lightworldtech.com` → "Adom School" branding
  payload**; DNS retry with a fake token → clean error path (real
  Cloudflare response, proves the API client); release frees the name.
  Test data + fake keys cleaned (10 seed schools, 0 CF keys).

## Ops notes
- On the live VPS: set the six Cloudflare keys on Provider Settings, point
  CLOUDFLARE_ZONE_TARGET at the VPS, and ensure the web server answers
  `*-nyansapo.lightworldtech.com` (already done per the operator).
- The sandbox suffered episodic near-instant file reverts this session
  (schema.prisma was clobbered repeatedly mid-edit); the final state is
  committed immediately after each mutation — wave 92 is fully pushed.
