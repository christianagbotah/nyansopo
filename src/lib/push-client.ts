"use client";
// ── wave 142 — Pocket Alerts client wiring ──────────────────────────────
// Permission → service-worker registration → pushManager.subscribe →
// POST /api/push. The same worker that caches the offline shell carries the
// push handlers; in dev the page registers "/sw.js?mode=push" (PUSH_ONLY:
// no fetch interception, no caching — see sw.js), in production "/sw.js".
// A focused window receives the alert as a postMessage (the page toasts it
// and no OS banner shows); an unfocused browser gets the OS notification.

export type PocketAlertMessage = {
  type: "pocket-alert";
  title: string;
  body: string;
  url: string;
  tag: string;
  severity: "info" | "warning" | "danger";
  at: number;
};

const LAST_KEY = "nyansapo-pocket-last";

export function pocketLastAlert(): PocketAlertMessage | null {
  try {
    const raw = localStorage.getItem(LAST_KEY);
    return raw ? (JSON.parse(raw) as PocketAlertMessage) : null;
  } catch {
    return null;
  }
}

function swUrl(): string {
  // dev gets the push-only registration (no fetch interception at all)
  return process.env.NODE_ENV === "production" ? "/sw.js" : "/sw.js?mode=push";
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}

export function pocketAlertsSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** Full enable flow. Throws Error with a user-readable message on failure —
 *  the bell surfaces it in a toast. */
export async function enablePocketAlerts(publicKey: string, schoolId: string): Promise<{ endpoint: string }> {
  if (!pocketAlertsSupported()) throw new Error("This browser does not support push notifications");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Notification permission was not granted — allow notifications for this site and try again");
  let reg = await navigator.serviceWorker.getRegistration();
  if (!reg) reg = await navigator.serviceWorker.register(swUrl());
  // wait for the worker to be active enough to accept a subscription
  await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  const sub =
    existing ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as unknown as BufferSource,
    }));
  const json = sub.toJSON();
  const endpoint = (json.endpoint as string) ?? "";
  const keys = (json.keys as { p256dh?: string; auth?: string }) ?? {};
  const res = await fetch("/api/push", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      action: "subscribe",
      schoolId,
      subscription: { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } },
      userAgent: navigator.userAgent.slice(0, 200),
    }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error ?? "Could not save the subscription");
  }
  return { endpoint };
}

export async function disablePocketAlerts(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub) {
      await fetch("/api/push", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "unsubscribe", endpoint: sub.endpoint }),
      }).catch(() => {});
      await sub.unsubscribe().catch(() => {});
    }
  } catch { /* best effort */ }
}

/** Wire the worker → page channel: focused-window pocket alerts arrive as a
 *  postMessage; each one is remembered (last-alert badge) and toasted by the
 *  caller. Returns an unsubscribe function. */
export function onPocketAlert(handler: (a: PocketAlertMessage) => void): () => void {
  const listener = (event: MessageEvent) => {
    const data = event.data;
    if (data && data.type === "pocket-alert") handler(data as PocketAlertMessage);
  };
  navigator.serviceWorker.addEventListener("message", listener);
  return () => navigator.serviceWorker.removeEventListener("message", listener);
}

export async function rememberPocketAlert(a: PocketAlertMessage): Promise<void> {
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify(a));
  } catch { /* private mode */ }
}
