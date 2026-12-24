import { db, mainClient } from "@/lib/db";
import { decryptSecret } from "@/lib/secrets";

/* ── Wave 90 · Provider credential resolution — DB first, env second ──────
 * Every integration (Paystack, Flutterwave, Hubtel, Arkesel, Termii) used to
 * read its key straight from process.env — going live meant SSH + a server
 * restart. Keys are now entered on the Provider Settings admin page, stored
 * encrypted (lib/secrets.ts), and resolved here:
 *
 *     providerKey("PAYSTACK_SECRET_KEY")  →  DB row → env var → undefined
 *
 * A 60s in-memory cache keeps hot paths (per-SMS dispatch, per-payment init)
 * off the database. `cachedProviderKey()` is the synchronous snapshot used by
 * the legacy *Configured() predicates — it reflects DB values once any code
 * path has resolved the key (or immediately when the key lives in env).
 * ──────────────────────────────────────────────────────────────────────── */

const mem = new Map<string, { value: string | undefined; at: number }>();
const TTL_MS = 60_000;

export async function providerKey(key: string): Promise<string | undefined> {
  const hit = mem.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  let value: string | undefined;
  try {
    const row = await db.providerSetting.findUnique({ where: { key } });
    if (row) value = decryptSecret(row.value) ?? undefined;
  } catch {
    /* DB unreachable (build-time import, restore in progress) — fall through to env */
  }
  if (!value) value = process.env[key] || undefined;
  mem.set(key, { value, at: Date.now() });
  return value;
}

/** Synchronous snapshot: cache when warm, env otherwise. */
export function cachedProviderKey(key: string): string | undefined {
  const hit = mem.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  return process.env[key] || undefined;
}

/** After the admin saves/clears a key, the next read must hit the DB again. */
export function invalidateProviderKeys(): void {
  mem.clear();
}

/* ── Platform-scoped keys (wave 92 DNS automation) ────────────────────────
 * The Cloudflare credential suite is PLATFORM infrastructure, not a
 * per-school setting: the operator configures it once (on the deployment's
 * main database) and every tenant school inherits it. providerKey() reads the
 * REQUEST's database (a school admin session lands in their own database),
 * so a school proprietor managing their web address would see "not configured"
 * and DNS automation would silently break for every tenant.
 *
 * platformProviderKey resolves with a fallback chain: request DB row →
 * MAIN db row → env var. Tenant DBs never hold platform keys, so the
 * chain is just "tenant override if they somehow have one, else the platform
 * value" — exactly the seam wave 90 established, now extended for
 * platform-scoped keys only.
 * ─────────────────────────────────────────────────────────────────────── */
export async function platformProviderKey(key: string): Promise<string | undefined> {
  const local = await providerKey(key);
  if (local) return local;
  try {
    const row = await mainClient.providerSetting.findUnique({ where: { key } });
    if (row) return decryptSecret(row.value) ?? undefined;
  } catch {
    /* main DB unreachable — fall through to env */
  }
  return process.env[key] || undefined;
}
