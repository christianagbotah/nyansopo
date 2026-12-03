# Nyansapo desktop (Electron)

Native desktop shell (Windows / macOS / Linux) around the hosted Nyansapo web app.
Same app, auth, and offline service worker as the browser; the shell adds the
installed binary, native window, menu, and desktop integration.

## Run in development

```bash
npm install
NYANSAPO_SERVER_URL=http://localhost:3000 npm start
```

Defaults to `http://localhost:3000` when the env var is unset.

## Package installers

```bash
npm run dist:linux   # AppImage + .deb  -> release/
npm run dist:win     # NSIS installer   -> release/
npm run dist:mac     # .dmg             -> release/   (requires macOS)
```

## Behavior

- Single instance: launching again focuses the existing window (shared office machines)
- Window size/position persists per user (`userData/window-bounds.json`)
- Secure defaults: context isolation on, node integration off, sandbox on
- External links (`target=_blank`, receipts/docs) open in the system browser
- Branded offline screen with retry when the server is unreachable
