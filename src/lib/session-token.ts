import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/* ── Wave 82 · Signed session cookie — replacing the trusted header ─────
 * Identity used to ride on an `x-user-id` request header the client sent
 * from its own store: any curl could claim any user id and own the school.
 *
 * Now the login route mints an HMAC-SHA256-signed, HTTP-only cookie
 * (`uid.expiry.signature`, base64url throughout). `getUser` verifies the
 * signature in constant time, checks the expiry, and only then loads the
 * user. The header path survives ONLY when the server explicitly opts in
 * with AUTH_TRUST_HEADER=1 (the sandbox dev script sets it so existing
 * demo sessions keep working); a production server never sets it.
 *
 * Secret handling: SESSION_SECRET wins when present (set it in production
 * so sessions survive restarts). Without it we mint a cryptographically
 * random per-process secret — unforgable, but sessions reset on restart,
 * and we say so loudly in the production log.
 * ──────────────────────────────────────────────────────────────────── */

export const SESSION_COOKIE = "nyansapo_session";

/** 7 days — matches a school working week; sign-in refreshes it. */
const TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const SESSION_TTL_S = TTL_MS / 1000;

let cachedSecret: Buffer | null = null;

function secret(): Buffer {
  if (cachedSecret) return cachedSecret;
  const env = process.env.SESSION_SECRET;
  if (env && env.length >= 16) {
    cachedSecret = Buffer.from(env, "utf8");
  } else {
    cachedSecret = randomBytes(32);
    if (process.env.NODE_ENV === "production") {
      console.warn(
        "[session] SESSION_SECRET is not set — using an ephemeral secret. " +
        "Sessions will reset on every server restart. Generate one with: openssl rand -base64 32"
      );
    }
  }
  return cachedSecret;
}

/** Mint a signed token for a user id, optionally scoped to a SaaS tenant
 *  (wave 111 — database-per-school). Format: `<uid>.<expMs>.<hmac-b64url>` or,
 *  when a tenant rides along, `<uid>~<tid>.<expMs>.<hmac-b64url>`. The `~`
 *  separator is safe: user ids are cuids and tenant ids are cuids — neither
 *  contains a tilde — and legacy tokens (no tenant) keep minting/verifying
 *  unchanged, so existing sessions survive the upgrade. */
export function mintSessionToken(userId: string, tenantId?: string | null): string {
  const subject = tenantId ? `${userId}~${tenantId}` : userId;
  const body = `${subject}.${Date.now() + TTL_MS}`;
  const sig = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export type SessionClaims = { userId: string; tenantId: string | null };

/** Verify a token's signature + expiry; return the user id (+ tenant id when
 *  present) or null. */
export function verifySessionToken(token: string | undefined | null): SessionClaims | null {
  if (!token) return null;
  const sigAt = token.lastIndexOf(".");
  if (sigAt <= 0) return null;
  const body = token.slice(0, sigAt);
  const sig = token.slice(sigAt + 1);
  const expected = createHmac("sha256", secret()).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const subjectEnd = body.indexOf(".");
  if (subjectEnd <= 0) return null;
  const subject = body.slice(0, subjectEnd);
  const exp = Number(body.slice(subjectEnd + 1));
  if (!Number.isFinite(exp) || exp < Date.now()) return null;
  const tilde = subject.indexOf("~");
  const userId = tilde > 0 ? subject.slice(0, tilde) : subject;
  const tenantId = tilde > 0 ? subject.slice(tilde + 1) : null;
  if (!userId) return null;
  return { userId, tenantId };
}
