/* ── Wave 90 · Production readiness check — run before going live ─────────
 * Usage: bun run check:prod   (exit 1 with actionable messages when unready)
 * ──────────────────────────────────────────────────────────────────────── */

let failed = 0;
const bad = (msg: string) => { console.error("✗ " + msg); failed++; };
const ok = (msg: string) => console.log("✓ " + msg);

const secret = process.env.SESSION_SECRET ?? "";
if (!secret) bad("SESSION_SECRET is not set — sessions reset on every restart. Generate one: openssl rand -base64 32");
else if (secret.includes("sandbox-dev") || secret.length < 24) bad("SESSION_SECRET looks like a dev/weak value — use a fresh 32+ char random secret in production");
else ok("SESSION_SECRET set (" + secret.length + " chars)");

if (process.env.AUTH_TRUST_HEADER === "1" && process.env.ALLOW_INSECURE_TRUST_HEADER !== "1")
  bad("AUTH_TRUST_HEADER=1 is refused in production (it lets any client impersonate any user). Remove it.");
else ok("trust-header auth disabled");

if (!process.env.DATABASE_URL?.startsWith("postgresql")) bad("DATABASE_URL must point at the production Postgres cluster");
else ok("DATABASE_URL set");

if (!process.env.CONTROL_DATABASE_URL?.startsWith("postgresql")) bad("CONTROL_DATABASE_URL must point at the production control-plane database (SaaS tenants/plans/subscriptions)");
else ok("CONTROL_DATABASE_URL set");

if (process.env.SETTINGS_SECRET && process.env.SETTINGS_SECRET.length >= 16) ok("SETTINGS_SECRET set (provider-key encryption)");
else ok("SETTINGS_SECRET not set — provider keys encrypt with SESSION_SECRET-derived key (fine)");

const anyPaymentKey = ["PAYSTACK_SECRET_KEY", "FLUTTERWAVE_SECRET_KEY", "HUBTEL_CLIENT_ID"].some((k) => process.env[k]);
console.log(anyPaymentKey
  ? "ℹ payment keys present in env (DB-stored keys from Provider Settings also work)"
  : "ℹ no payment keys in env — enter them on the Provider Settings page (stored encrypted)");

process.exit(failed ? 1 : 0);
