"use client";

/* ── Capacitor native bridge (wave 98) ──────────────────────────────────────
 * The same web code runs in a browser (PWA) and inside the Capacitor
 * Android/iOS shells. This module is the thin seam between them:
 *
 *   · isNative() — are we inside a shell?
 *   · initNativeNetwork(cb) — shells detect connectivity with the Capacitor
 *     Network plugin; browser online/offline events miss transitions while an
 *     Android webview is backgrounded, the native plugin does not.
 *   · initNativeResume(cb) — shells fire on app resume (foregrounded); the
 *     caller flushes the sync queue the moment the user comes back.
 *   · platformLabel() — honest device naming for the Sync Center ("Android
 *     app" beats "Chrome" for a device inside the shell).
 *
 * Everything degrades to browser behaviour on the web — no shell required.
 * All plugin calls are guarded: the plugins exist in the bundle on the web too
 * and simply report web values, but we never assume their listeners exist.
 */

type AnyPlugin = {
  addListener?: (event: string, cb: (data: any) => void) => Promise<{ remove: () => void }>;
  query?: () => Promise<any>;
  getState?: () => Promise<any>;
};

let cachedNative: boolean | null = null;

/** True when running inside a Capacitor Android/iOS shell (false on the web). */
export function isNative(): boolean {
  if (cachedNative !== null) return cachedNative;
  try {
    const cap = (globalThis as any).Capacitor;
    cachedNative = !!cap?.isNativePlatform?.();
  } catch {
    cachedNative = false;
  }
  return cachedNative;
}

/** Honest device name for the Sync Center — shells identify as apps. */
export function platformLabel(): string | null {
  if (!isNative()) return null;
  try {
    const cap = (globalThis as any).Capacitor;
    const p = String(cap?.getPlatform?.() ?? "");
    return p ? `${p[0].toUpperCase()}${p.slice(1)} app` : "Mobile app";
  } catch {
    return "Mobile app";
  }
}

/**
 * Subscribe to connectivity changes through the native Network plugin.
 * Returns an unsubscribe (or null when not in a shell / plugin unavailable —
 * the browser online/offline listeners in pwa-bootstrap remain the web path).
 */
export async function initNativeNetwork(onChange: (connected: boolean) => void): Promise<(() => void) | null> {
  if (!isNative()) return null;
  try {
    const { Network } = await import("@capacitor/network");
    const plugin = Network as unknown as AnyPlugin;
    if (!plugin.addListener) return null;
    // seed the store with the current state, then stream changes
    try {
      const status = await (Network as any).getStatus();
      onChange(!!status?.connected);
    } catch { /* seed is best-effort */ }
    const handle = await plugin.addListener("networkStatusChange", (st: any) => onChange(!!st?.connected));
    return () => handle.remove();
  } catch {
    return null;
  }
}

/** Subscribe to app resume (backgrounded → foregrounded). Web: null. */
export async function initNativeResume(onResume: () => void): Promise<(() => void) | null> {
  if (!isNative()) return null;
  try {
    const { App } = await import("@capacitor/app");
    const plugin = App as unknown as AnyPlugin;
    if (!plugin.addListener) return null;
    const handle = await plugin.addListener("appStateChange", (st: any) => {
      if (st?.isActive) onResume();
    });
    return () => handle.remove();
  } catch {
    return null;
  }
}
