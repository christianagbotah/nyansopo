/* ── Wave 90 · Provider settings registry — the single source of truth for the
 * Provider Settings admin page. The `key` doubles as the classic env-var name,
 * so resolution is uniform everywhere (lib/provider-keys.ts): encrypted DB row
 * first, env var second. OTP codes ride the same SMS gateways (Arkesel / Termii
 * / Hubtel SMS) — configure those and OTP delivery works.
 * ──────────────────────────────────────────────────────────────────────── */

export type ProviderDef = {
  key: string;
  label: string;
  group: "Payments" | "SMS & OTP";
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
];

export const PROVIDER_KEYS = new Set(PROVIDER_SETTINGS.map((p) => p.key));
