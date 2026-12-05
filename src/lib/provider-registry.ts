/* ── Wave 90 · Provider settings registry — the single source of truth for the
 * Provider Settings admin page. The `key` doubles as the classic env-var name,
 * so resolution is uniform everywhere (lib/provider-keys.ts): encrypted DB row
 * first, env var second. OTP codes ride the same SMS gateways (Arkesel / Termii
 * / Hubtel SMS) — configure those and OTP delivery works.
 * ──────────────────────────────────────────────────────────────────────── */

export type ProviderDef = {
  key: string;
  label: string;
  group: "Payments" | "SMS & OTP" | "WhatsApp" | "Domain";
  placeholder: string;
  kind: "secret" | "id";
  hint?: string;
};

export const PROVIDER_SETTINGS: ProviderDef[] = [
  // ── Payments ──
  { key: "PAYSTACK_SECRET_KEY", label: "Paystack — Secret key", group: "Payments", placeholder: "sk_live_… / sk_test_…", kind: "secret", hint: "Dashboard → Settings → API Keys" },
  { key: "PAYSTACK_PUBLIC_KEY", label: "Paystack — Public key", group: "Payments", placeholder: "pk_live_… / pk_test_…", kind: "id" },
  { key: "FLUTTERWAVE_SECRET_KEY", label: "Flutterwave — Secret key", group: "Payments", placeholder: "FLWSECK-…", kind: "secret", hint: "Dashboard → Settings → API" },
  { key: "FLUTTERWAVE_PUBLIC_KEY", label: "Flutterwave — Public key", group: "Payments", placeholder: "FLWPUBK-…", kind: "id" },
  { key: "HUBTEL_CLIENT_ID", label: "Hubtel — Payments client ID", group: "Payments", placeholder: "Sales API client id", kind: "id", hint: "Hubtel Merchant Account → API" },
  { key: "HUBTEL_CLIENT_SECRET", label: "Hubtel — Payments client secret", group: "Payments", placeholder: "Sales API client secret", kind: "secret" },
  { key: "HUBTEL_MERCHANT_ACCOUNT_NUMBER", label: "Hubtel — Merchant account number", group: "Payments", placeholder: "e.g. 2015849", kind: "id" },
  { key: "HUBTEL_WEBHOOK_SECRET", label: "Hubtel — Webhook secret (optional)", group: "Payments", placeholder: "shared secret appended to callback URL", kind: "secret" },
  // ── SMS & OTP ──
  { key: "SMS_HUBTEL_CLIENT_ID", label: "Hubtel SMS — Client ID", group: "SMS & OTP", placeholder: "Programmable SMS client id", kind: "id", hint: "Hubtel Messaging → Programmable SMS" },
  { key: "SMS_HUBTEL_CLIENT_SECRET", label: "Hubtel SMS — Client secret", group: "SMS & OTP", placeholder: "Programmable SMS client secret", kind: "secret" },
  { key: "SMS_ARKESEL_API_KEY", label: "Arkesel — API key", group: "SMS & OTP", placeholder: "Arkesel API key", kind: "secret", hint: "app.arkesel.com → API" },
  { key: "SMS_TERMII_API_KEY", label: "Termii — API key", group: "SMS & OTP", placeholder: "Termii API key", kind: "secret", hint: "termii.com → Settings → API Keys" },
  // ── WhatsApp (wave 96 — the channel Ghana answers on) ──
  { key: "WHATSAPP_META_TOKEN", label: "WhatsApp Cloud API — Access token", group: "WhatsApp", placeholder: "EAAG… permanent system-user token", kind: "secret", hint: "Meta Business Manager → System Users → generate token with whatsapp_business_messaging" },
  { key: "WHATSAPP_META_PHONE_ID", label: "WhatsApp Cloud API — Phone number ID", group: "WhatsApp", placeholder: "e.g. 1029384756", kind: "id", hint: "WhatsApp → Configuration → Phone number ID (not the raw phone number)" },
  { key: "WHATSAPP_VERIFY_TOKEN", label: "WhatsApp — Webhook verify token", group: "WhatsApp", placeholder: "any string you choose, e.g. nyansapo-wa-hook", kind: "secret", hint: "Set the SAME value in Meta's webhook subscription — powers /api/webhooks/whatsapp delivery receipts" },
  { key: "WHATSAPP_TWILIO_SID", label: "Twilio WhatsApp — Account SID", group: "WhatsApp", placeholder: "AC…", kind: "id", hint: "Twilio Console → Account info" },
  { key: "WHATSAPP_TWILIO_TOKEN", label: "Twilio WhatsApp — Auth token", group: "WhatsApp", placeholder: "Twilio auth token", kind: "secret" },
  { key: "WHATSAPP_TWILIO_FROM", label: "Twilio WhatsApp — From number", group: "WhatsApp", placeholder: "whatsapp:+233xxxxxxxxx (the Twilio-enabled sender)", kind: "id" },
  // ── Domain (tenant subdomains) ──
  { key: "CLOUDFLARE_API_TOKEN", label: "Cloudflare — API token", group: "Domain", placeholder: "API token with Zone · DNS · Edit", kind: "secret", hint: "Cloudflare → My Profile → API Tokens" },
  { key: "CLOUDFLARE_ZONE_ID", label: "Cloudflare — Zone ID", group: "Domain", placeholder: "Zone ID of lightworldtech.com", kind: "id", hint: "Cloudflare → domain → Overview (right column)" },
  { key: "CLOUDFLARE_ZONE_NAME", label: "Cloudflare — Zone name", group: "Domain", placeholder: "lightworldtech.com", kind: "id" },
  { key: "CLOUDFLARE_ZONE_TARGET", label: "Cloudflare — DNS target (the VPS)", group: "Domain", placeholder: "host.lightworldtech.com or 41.x.x.x", kind: "id", hint: "Tenant subdomains point here (A record for an IP, CNAME for a hostname)" },
  { key: "CLOUDFLARE_SUBDOMAIN_SUFFIX", label: "Subdomain suffix", group: "Domain", placeholder: "-nyansapo", kind: "id", hint: "adomschool + -nyansapo → adomschool-nyansapo.lightworldtech.com" },
  { key: "CLOUDFLARE_PROXIED", label: "Proxy through Cloudflare (HTTPS)", group: "Domain", placeholder: "true", kind: "id", hint: "Orange cloud — Cloudflare terminates HTTPS automatically" },
];

export const PROVIDER_KEYS = new Set(PROVIDER_SETTINGS.map((p) => p.key));
