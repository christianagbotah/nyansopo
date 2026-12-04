# 87-c — Installable PWA upgrade (native desktop + mobile app story)

## Audit result

The installable-PWA surface was already ~complete from earlier waves. This pass verified
every item in the task spec against the actual files, fixed the one genuine defect found
(a lint error in the iOS install detection), and confirmed `bun run lint` passes.

## Verification matrix (task item -> state)

1. **manifest.webmanifest** — already complete, no change needed:
   name "Nyansapo — School Management", short_name "Nyansapo", start_url "/", scope "/",
   display "standalone", orientation "any", lang "en", categories [education, productivity],
   description, background_color #faf7f0 (matches globals.css `--background`),
   theme_color #0e5f3f (matches `--primary`), icons 192/512 + maskable 512, plus
   shortcuts (attendance/fees/AI) as a bonus.
2. **sw.js** — already versioned (`nyansapo-v7`), network-first strategies kept intact
   (static chunks, navigations, GET APIs), navigation fallback chain:
   cached request -> cached "/" -> `/offline.html` (lightweight branded shell).
   offline.html is in the SHELL precache list. VERSION not bumped (no cached-asset change).
3. **public/offline.html** — already exists: white card on #faf7f0, inline CSS only, no
   external assets, inline SVG wisdom-knot mark, "Nyansapo keeps working — queued actions
   sync when you're back" copy, 44px Try-again button, theme-color meta #0e5f3f.
4. **layout.tsx** — already correct via proper Next.js APIs (Metadata object extended, not broken):
   `manifest`, `icons` (192/512/apple), `appleWebApp: { capable: true, statusBarStyle:
   "black-translucent", title: "Nyansapo" }` -> renders apple-mobile-web-app-capable /
   -status-bar-style / -title; `description` present; `viewport.themeColor` has light
   (#0e5f3f) / dark (#131009) media variants.
5. **app-shell.tsx** — install flow fully wired:
   - `InstallPromptEvent` type + `installEvent` state; `beforeinstallprompt` captured
     (preventDefault), `appinstalled` clears it.
   - User dropdown item "Install Nyanspo app" shown only while `installEvent` exists;
     calls `prompt()`; on `outcome === "accepted"` toasts "Installed — Find Nyansapo on
     your home screen or desktop."
   - iOS Safari (UA match && !navigator.standalone) with no prompt API gets an
     "Add to Home Screen" dropdown item toasting the Share -> Add to Home Screen steps.
   - Both affordances live in the user dropdown (unobtrusive); a pre-existing outline
     header button also shows for the Chrome-prompt case.
6. **Icons** — verified on disk with `file`: icon-192.png 192x192, icon-512.png 512x512,
   icon-maskable-512.png 512x512 (purpose "maskable"), apple-touch-icon.png 180x180.
   All referenced with correct sizes/type/purpose.
7. **Lint** — `bun run lint` passes clean.

## Change made (the only edit)

- `src/components/app-shell.tsx` — fixed `react-hooks/set-state-in-effect` error at the
  old line 413: iOS Safari detection called `setIosSafari()` synchronously inside the
  mount effect. Replaced with a lazy `useState` initializer (value is fixed at launch),
  matching the component's existing `theme`/`rail` initializer pattern; removed the now
  unused setter. No behavior change.

## Environment notes

- `node_modules` was missing transitive deps (fast-glob etc., empty .bin) so
  `bun run lint` could not start; restored with `bun install --frozen-lockfile`
  (166 packages relinked, no package.json change, no new dependencies).
- Dev server was not listening on :3000 during this session (curl 000, no next process),
  so HTTP-level checks were replaced by direct file verification + lint.
- Pre-existing project-wide tsc errors (250, incl. 3 in app-shell.tsx module-render
  props at lines 1215/1224/1248 — ParentPortal/SirenTicker overloads) predate this
  task and were deliberately left alone.

## Deliberately left alone

- Toast phrasing (spec-equivalent, consistent with the app's voice).
- Header outline "Install app" button (pre-existing, prompt-gated).
- sw.js cache VERSION (nothing it caches changed).
- No manifest `screenshots`/`display_override` added (no new images allowed;
  window-controls-overlay without dedicated CSS would risk title-bar overlap).
