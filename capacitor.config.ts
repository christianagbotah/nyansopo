import type { CapacitorConfig } from "@capacitor/cli";

/* ── Nyansapo Capacitor shell (wave 98 · hardened for production) ────────────
 * Nyansapo is a server-driven PWA: the Android/iOS shells are thin native
 * wrappers around the LIVE app — the web app IS the product, the shell adds
 * what the web can't have:
 *
 *   · a real Play Store / App Store install target (the "app Ghana answers on")
 *   · native network detection (works where browser online/offline events lie —
 *     Android webviews often miss them while backgrounded)
 *   · app-resume flush: coming back from the background syncs the queue
 *     immediately (pwa-bootstrap listens through lib/native.ts)
 *
 * Sync behaviour is identical in shell and browser — the same action queue
 * flushes through /api/sync with the same device identity, so a tablet
 * registered in the Sync Center stays exactly that device either way.
 *
 * PRODUCTION ORIGIN — resolution order:
 *   1. NYANSAPO_APP_ORIGIN env at `cap sync`/build time (CI sets this)
 *   2. the deployed app origin (https://nyansapo.lightworldtech.com)
 * NEVER point this at a site you do not control: the shell exposes the
 * whole school console through it.
 *
 * NOTE on webDir: Capacitor's CLI demands a folder to copy into the native
 * asset bundle. With `server.url` set the shell loads the remote app instead,
 * so the bundled copy is only a fallback for first paint — `public` is enough.
 * `npx cap add android` / `npx cap add ios` produce the native projects.
 */

const APP_ORIGIN = (process.env.NYANSAPO_APP_ORIGIN || "https://nyansapo.lightworldtech.com").replace(/\/+$/, "");
const APP_HOST = (() => {
  try { return new URL(APP_ORIGIN).hostname; } catch { return "nyansapo.lightworldtech.com"; }
})();

const config: CapacitorConfig = {
  appId: "gh.lightworldtech.nyansapo",
  appName: "Nyansapo",
  webDir: "public",
  server: {
    url: APP_ORIGIN,
    cleartext: false,
    // the live app and its sibling hosts — no dev injection over the air
    allowNavigation: [APP_HOST, `*.${APP_HOST}`, "lightworldtech.com", "*.lightworldtech.com"],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    contentInset: "never",
  },
};

export default config;
