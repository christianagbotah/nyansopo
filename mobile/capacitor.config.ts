import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Nyansapo native mobile shell.
 *
 * The webview loads the hosted Nyansapo server (same app, same auth, same
 * offline service worker) — this project only adds the native layer:
 * store presence, push surface, splash, icon, status-bar styling.
 *
 * Configure the target server at sync time:
 *   dev (Android emulator loopback):  bun run cap:sync   (defaults below)
 *   release:  NYANSAPO_SERVER_URL=https://your-host bun run cap:sync
 *             and set server.cleartext to false in this file.
 */
const serverUrl = process.env.NYANSAPO_SERVER_URL || 'http://10.0.2.2:3000';

const config: CapacitorConfig = {
  appId: 'com.nyansapo.school',
  appName: 'Nyansapo',
  webDir: 'www',
  backgroundColor: '#faf7f0',
  android: {
    allowMixedContent: false,
  },
  ios: {
    contentInset: 'never',
  },
  server: {
    url: serverUrl,
    cleartext: true,
  },
};

export default config;
