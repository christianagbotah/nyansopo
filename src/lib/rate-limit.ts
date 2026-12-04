import { NextRequest } from "next/server";

/* ── Wave 82 · In-memory fixed-window rate limiter ──────────────────────
 * First line of defence for the endpoints attackers touch without a
 * session: login brute-force, public lookups. Single-instance deployment
 * (stack policy: local memory, no Redis), so an in-process Map is the
 * honest tool — exact, zero infra, swept once a minute.
 * ──────────────────────────────────────────────────────────────────── */

type Window = { count: number; resetAt: number };

const windows = new Map<string, Window>();
let lastSweep = 0;

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, w] of windows) if (w.resetAt < now) windows.delete(key);
}

export type RateVerdict = {
  ok: boolean;
  remaining: number;
  retryAfterS: number;
};

/** Count one hit against `key`. Limit N per window; the N+1th within the
 *  same window is rejected with the seconds until the window resets. */
export function rateLimit(key: string, limit: number, windowMs: number): RateVerdict {
  const now = Date.now();
  sweep(now);
  const w = windows.get(key);
  if (!w || w.resetAt < now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterS: 0 };
  }
  w.count += 1;
  if (w.count > limit) {
    return { ok: false, remaining: 0, retryAfterS: Math.max(1, Math.ceil((w.resetAt - now) / 1000)) };
  }
  return { ok: true, remaining: limit - w.count, retryAfterS: 0 };
}

/** Client IP behind the gateway (Caddy sets X-Forwarded-For; first hop wins). */
export function clientIp(req: NextRequest | Request): string {
  const h = req.headers;
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return h.get("x-real-ip") ?? "local";
}
