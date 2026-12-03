# Nyansapo mobile (Capacitor)

Native Android + iOS shells around the hosted Nyansapo web app. The webview loads
the live server, so the app is always the same code, auth, and offline service
worker as the browser — the native layer adds the store binary, splash, adaptive
icons, and status-bar handling.

## Layout

- `capacitor.config.ts` — appId `com.nyansapo.school`, server URL config
- `android/` — Android Studio project (Kotlin/Gradle)
- `ios/` — Xcode project (Swift/CocoaPods)
- `assets/` — icon/splash sources; generated variants land in both projects
- `www/` — stub loader page (the real UI comes from the server URL)

## Dev run (Android emulator)

```bash
bun install
bunx cap sync          # bakes server URL (default http://10.0.2.2:3000 = host loopback)
bunx cap open android  # Android Studio -> Run
```

The dev server must be listening on host port 3000.

## Release build

```bash
NYANSAPO_SERVER_URL=https://your-host bunx cap sync
```

Then in `capacitor.config.ts` set `server.cleartext: false` (production is https).
Build artifacts are produced on machines with the platform toolchains:

- **APK/AAB**: Android Studio → Build → Generate Signed Bundle / APK
- **IPA**: Xcode → Product → Archive (requires macOS)

## Icons / splash

Edit `assets/icon.png` (1024) and `assets/splash.png` (2732), then:

```bash
bunx capacitor-assets generate --android --ios && bunx cap sync
```
