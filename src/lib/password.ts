import {
  randomBytes,
  scrypt as scryptCb,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

/* ── Wave 82 · Password hashing — closing the plaintext gap ─────────────
 * Before this module every staff password sat in the users table verbatim
 * (the login route compared `user.password !== password`). One DB leak and
 * the whole school's credentials walk out the door.
 *
 * Design:
 *   · scrypt (node:crypto, zero new deps) with OWASP-referenced params
 *     N=2^16, r=8, p=1 → ~64 MiB per hash, comfortable for a school's
 *     low-concurrency login rate.
 *   · Stored format is self-describing:  scrypt$N$r$p$saltB64$keyB64
 *     — future parameter bumps verify with the row's own params.
 *   · Legacy plaintext rows (all seeds before wave 82) are detected by the
 *     missing `scrypt$` prefix, compared in constant time, and transparently
 *     upgraded to a hash on the next successful login (or in bulk via
 *     scripts/hash-passwords.ts). No schema change, no forced reset.
 * ──────────────────────────────────────────────────────────────────── */

const scrypt = promisify(scryptCb) as (
  password: string | Buffer,
  salt: Buffer,
  keylen: number,
  opts: { N: number; r: number; p: number; maxmem: number }
) => Promise<Buffer>;

const N = 1 << 16; // 65536
const R = 8;
const P = 1;
const KEYLEN = 32;
/** node default maxmem (32 MiB) is below 128·N·r — must be raised explicitly. */
const MAXMEM = 128 * N * R * 2; // 128 MiB headroom

export const PASSWORD_PREFIX = "scrypt$";

/** Hash a plaintext password into the self-describing stored format. */
export async function hashPassword(plain: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(plain.normalize("NFKC"), salt, KEYLEN, {
    N, r: R, p: P, maxmem: MAXMEM,
  });
  return `${PASSWORD_PREFIX}${N}$${R}$${P}$${salt.toString("base64")}$${key.toString("base64")}`;
}

/** True when the stored value is already a scrypt hash (vs legacy plaintext). */
export function isHashed(stored: string): boolean {
  return typeof stored === "string" && stored.startsWith(PASSWORD_PREFIX);
}

/**
 * Verify a login attempt against a stored value — hash or legacy plaintext.
 * Both branches are constant-time; the plaintext branch exists only so that
 * pre-wave-82 accounts can still sign in and be upgraded in the same request.
 */
export async function verifyPassword(stored: string, plain: string): Promise<boolean> {
  if (!stored) return false;
  if (isHashed(stored)) {
    const [, nStr, rStr, pStr, saltB64, keyB64] = stored.split("$");
    const n = Number(nStr), r = Number(rStr), p = Number(pStr);
    if (!Number.isFinite(n) || !Number.isFinite(r) || !Number.isFinite(p)) return false;
    let salt: Buffer, expected: Buffer;
    try {
      salt = Buffer.from(saltB64, "base64");
      expected = Buffer.from(keyB64, "base64");
    } catch {
      return false;
    }
    if (!salt.length || !expected.length) return false;
    const key = await scrypt(plain.normalize("NFKC"), salt, expected.length, {
      N: n, r, p, maxmem: Math.max(128 * n * r * 2, MAXMEM),
    });
    return key.length === expected.length && timingSafeEqual(key, expected);
  }
  // legacy plaintext — constant-time compare so user enumeration via
  // response timing gains nothing
  const a = Buffer.from(plain.normalize("NFKC"));
  const b = Buffer.from(stored);
  return a.length === b.length && timingSafeEqual(a, b);
}
