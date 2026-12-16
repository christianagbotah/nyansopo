"use client";
// ── Offline-aware API client ──────────────────────────────────
import { useStore } from "@/lib/store";
import { packRead, packWrite, packPaths } from "@/lib/offline-pack";
import { adoptLease } from "@/lib/offline-codes";
import { platformLabel } from "@/lib/native";

/* wave 98 — poison-op protection: after this many failed flush attempts an op
 * is "held" — automatic flushes (reconnect, visibility, interval) skip it so
 * one bad payload can't toast-fail forever; the Sync Center offers Retry
 * (resets attempts + force-flushes) and Discard. */
export const OPS_MAX_ATTEMPTS = 5;
export const isHeld = (op: { attempts?: number }) => (op.attempts ?? 0) >= OPS_MAX_ATTEMPTS;

export function getHeaders(): Record<string, string> {
  const uid = useStore.getState().session?.id;
  return { "content-type": "application/json", ...(uid ? { "x-user-id": uid } : {}) };
}

/* wave 131 — session-expiry gate. A 401 while the client still holds a session
 * means the server-side cookie is dead (expired TTL, rotated secret, revoked).
 * Instead of toasting "Request failed (401)" on every module and leaving the
 * user on a broken shell, expire the session once: local state clears, the
 * shell swaps to the login screen and the sign-in card explains what happened.
 * Login's own 401 (wrong password) never trips this — session is null there. */
function unauthorized(): Error {
  const { session, expireSession } = useStore.getState();
  if (session) expireSession();
  return new Error("Your session ended — please sign in again");
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(path, { headers: getHeaders(), cache: "no-store" });
  if (!res.ok) {
    if (res.status === 401) throw unauthorized();
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return res.json();
}

/** GET whose response feeds the offline data pack (wave 40 — read-side sync).
 *  Online: fetch + store the response for the offline screens. Offline: serve
 *  the newest packed section (same screen, newest date when today was never
 *  fetched). The swap is transparent — call sites treat it as apiGet. */
export async function apiGetCacheable<T>(path: string): Promise<T> {
  const { online } = useStore.getState();
  if (!online) {
    const hit = packRead(path);
    if (hit) {
      useStore.getState().setPackAt(hit.at);
      return hit.data as T;
    }
    throw new Error("offline — this screen has no cached data yet (open it once while online)");
  }
  const data = await apiGet<T>(path);
  const at = packWrite(path, data);
  if (at) useStore.getState().setPackAt(at);
  return data;
}

/** Refresh every packed section while online (reconnect / Sync Center warm).
 *  The read-side twin of flushQueue: writes go up (flush) then data comes
 *  down (warm). Journals a PULL SyncEvent with the device identity so the
 *  Sync Center journal shows both directions of the pipeline. */
export async function warmPack(): Promise<{ warmed: number; durationMs: number } | null> {
  const store = useStore.getState();
  if (!store.online) return null;
  const paths = packPaths();
  if (!paths.length) return null;
  const started = Date.now();
  const settled = await Promise.allSettled(
    paths.map((p) => apiGet(p).then((data) => { packWrite(p, data); }))
  );
  const warmed = settled.filter((r) => r.status === "fulfilled").length;
  const durationMs = Date.now() - started;
  useStore.getState().setPackAt(Date.now());
  // journal the pull (best-effort — a journaling failure never fails the warm)
  try {
    let deviceCode: string | undefined;
    try { deviceCode = JSON.parse(localStorage.getItem("nyansapo.device") ?? "{}").code || undefined; } catch { /* ignore */ }
    await fetch("/api/sync", {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({
        action: "pull",
        schoolId: store.currentSchoolId ?? store.session?.schoolId ?? undefined,
        device: { code: deviceCode, name: deviceName(), kind: "BROWSER" },
        sections: warmed,
        durationMs,
      }),
    });
  } catch { /* ignore */ }
  return { warmed, durationMs };
}

function deviceName(): string {
  if (typeof navigator === "undefined") return "Browser";
  const native = platformLabel();
  if (native) return native; // Capacitor shell — "Android app" beats "Chrome"
  const ua = navigator.userAgent;
  return /Android/i.test(ua) ? "Android browser" : /iPhone|iPad/i.test(ua) ? "iOS browser" : /Firefox/i.test(ua) ? "Firefox" : /Edg\//i.test(ua) ? "Edge" : /Chrome\//i.test(ua) ? "Chrome" : "Browser";
}

export type QueueableKind = "payment" | "attendance" | "marks" | "student";

/** POST that enqueues the op when offline and syncs later. */
export async function apiPostQueueable<T = any>(
  path: string,
  kind: QueueableKind,
  payload: any,
  label: string,
  syncPayload: (payload: any, clientId: string) => any
): Promise<{ queued?: boolean; data?: T }> {
  const { online, enqueue } = useStore.getState();
  if (!online) {
    const clientId = `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    enqueue({ clientId, kind, payload: syncPayload(payload, clientId), label, queuedAt: Date.now() });
    return { queued: true };
  }
  const res = await fetch(path, { method: "POST", headers: getHeaders(), body: JSON.stringify(payload) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) throw unauthorized();
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return { data: body };
}

export async function apiPost<T = any>(path: string, bodyData?: any): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: getHeaders(), body: JSON.stringify(bodyData ?? {}) });
  if (!res.ok) {
    if (res.status === 401) throw unauthorized();
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return await res.json();
}

/** Flush queued offline ops to /api/sync.
 *  wave 98: ops at OPS_MAX_ATTEMPTS are skipped unless force (manual retry) —
 *  forcing resets their attempts first; failures bump attempts + record
 *  lastError/failedAt so the queue UI can show what's stuck and why. */
export async function flushQueue(opts?: { force?: boolean }): Promise<{ synced: number; failed: number; conflicts: number; held: number; messages: string[] }> {
  const store = useStore.getState();
  if (opts?.force) {
    // manual retry: give every held op a fresh runway (it earned the attempt)
    store.queue.filter(isHeld).forEach((op) => store.patchOp(op.clientId, { attempts: 0, lastError: undefined, failedAt: undefined }));
  }
  const ops = useStore.getState().queue.filter((op) => !isHeld(op));
  const held = useStore.getState().queue.length - ops.length;
  if (!ops.length || !useStore.getState().online) return { synced: 0, failed: 0, conflicts: 0, held, messages: [] };
  store.setSyncing(true);
  try {
    // wave 39: identify this browser as a sync device — the server mints a
    // DEV-0001-style code on the first flush (CI3 register_device parity) and
    // we remember it so the Sync Center can revoke this device later.
    let deviceCode: string | undefined;
    try { deviceCode = JSON.parse(localStorage.getItem("nyansapo.device") ?? "{}").code || undefined; } catch { /* ignore */ }
    const res = await fetch("/api/sync", {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ ops, device: { code: deviceCode, name: `${deviceName()} — this workstation`, kind: "BROWSER" } }),
    });
    if (res.status === 401) {
      throw unauthorized();
    }
    if (res.status === 403) {
      const body = await res.json().catch(() => ({}));
      return { synced: 0, failed: ops.length, conflicts: 0, held: 0, messages: [body.error ?? "Flush rejected — this device is revoked"] };
    }
    const body = await res.json();
    if (body.deviceCode && body.deviceCode !== deviceCode) {
      try { localStorage.setItem("nyansapo.device", JSON.stringify({ code: body.deviceCode })); } catch { /* ignore */ }
    }
    // wave 41/42: the flush may replenish this device's offline code reserves
    // (auto-granted when payment or enrolment ops flushed and a runway was
    // low — receipts, invoices, student-index cohorts) — adopt the new blocks
    // so offline screens keep printing real codes. `leases` is the wave-42
    // array; the legacy single `lease` (RCP) rides along for older servers.
    const grants: unknown[] = [...(Array.isArray(body.leases) ? body.leases : []), ...(body.lease ? [body.lease] : [])];
    for (const g of grants) {
      try { adoptLease(g as Parameters<typeof adoptLease>[0]); } catch { /* best-effort */ }
    }
    const results: any[] = body.results ?? [];
    const okIds = results.filter((r) => r.ok).map((r) => r.clientId);
    const failed = results.filter((r) => !r.ok);
    okIds.forEach((id: string) => store.removeFromQueue(id));
    // wave 98: record the failure on the op itself (attempts, last error)
    failed.forEach((f: any) => {
      const op = useStore.getState().queue.find((q) => q.clientId === f.clientId);
      if (op) store.patchOp(op.clientId, { attempts: (op.attempts ?? 0) + 1, lastError: String(f.detail ?? "failed").slice(0, 200), failedAt: Date.now() });
    });
    if (!useStore.getState().queue.length) useStore.setState({ lastSyncAt: Date.now() });
    return {
      synced: okIds.length,
      failed: failed.length,
      conflicts: body.conflicts ?? 0,
      held,
      messages: failed.map((f: any) => `${f.clientId}: ${f.detail}`),
    };
  } finally {
    useStore.getState().setSyncing(false);
  }
}
