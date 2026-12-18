/* Nyansapo service worker — offline-first shell + GET response cache +
   Pocket Alerts push handlers (wave 142).
   Strategy:
   - Navigation & GET API: network-first, fall back to cache when offline.
   - Build assets (/_next/static/): network-first with cache fallback —
     never cache-first (Turbopack reuses dev chunk names; stale chunks
     caused hydration mismatches).
   - Writes (POST) are queued client-side (lib/api.ts) and flushed via /api/sync.
   Registration: production builds register the full worker ("/sw.js"); dev
   registers "/sw.js?mode=push" — PUSH_ONLY skips install/activate/fetch so
   no caching ever happens in dev (no stale-chunk hazard through the preview
   gateway), while the push handlers stay testable end-to-end.
*/
const VERSION = "nyansapo-v8";
const SHELL = ["/", "/manifest.webmanifest", "/offline.html", "/icon-192.png", "/icon-512.png", "/icon-maskable-512.png", "/apple-touch-icon.png"];

// a classic worker sees its own script URL in self.location — ?mode=push
// registers the same file without any caching behaviour
const PUSH_ONLY = (self.location && self.location.search || "").includes("push");

if (!PUSH_ONLY) {
  self.addEventListener("install", (e) => {
    e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
  });

  self.addEventListener("activate", (e) => {
    e.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
    );
  });

  const IS_DEV = location.hostname === "localhost" || location.hostname === "127.0.0.1";

  self.addEventListener("fetch", (event) => {
    const req = event.request;
    if (req.method !== "GET") return; // writes handled by the client sync queue
    const url = new URL(req.url);
    if (url.origin !== location.origin) return;

    // Dev server: never serve from cache — Next.js/Turbopack reuses chunk
    // filenames whose content changes on every edit, so a cached chunk would
    // run STALE CODE (this caused phantom bugs during development).
    if (IS_DEV) return;

    // skip Next.js dev assets / HMR
    if (url.pathname.startsWith("/_next/webpack-hmr")) return;
    if (url.pathname.startsWith("/_next/static/")) {
      // build assets: network-first with cache fallback. In dev, Turbopack reuses
      // chunk filenames whose content changes on every edit; cache-first would
      // run STALE CODE against fresh SSR HTML (hydration mismatches — seen
      // through the https preview gateway where the IS_DEV guard doesn't fire).
      // Production chunks are content-hashed and immutable, so network-first
      // remains correct there (online = one fresh check, offline = cache hit).
      event.respondWith(
        fetch(req)
          .then((res) => {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
            return res;
          })
          .catch(() => caches.match(req))
      );
      return;
    }

    // navigations & API GETs: network-first with cache fallback
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((hit) => {
            if (hit) return hit;
            // navigations: cached root first, then the branded lightweight offline shell
            if (req.mode === "navigate") return caches.match("/").then((root) => root || caches.match("/offline.html"));
            return new Response(JSON.stringify({ error: "offline" }), { status: 503, headers: { "content-type": "application/json" } });
          })
        )
    );
  });
}

// ── wave 142 — Pocket Alerts ─────────────────────────────────────────────
// A push arrives as a small JSON payload {title, body, url, tag, severity}.
// If a focused Nyansapo window exists the page handles it (toast + badge)
// and no OS notification is shown (no double banners); otherwise the OS
// notification fires and clicking it opens/focuses the deep link.
self.addEventListener("push", (event) => {
  let alert = {};
  try {
    alert = event.data ? event.data.json() : {};
  } catch {
    alert = { title: "Nyansapo", body: (event.data && event.data.text()) || "You have a new school alert." };
  }
  const payload = {
    type: "pocket-alert",
    title: alert.title || "Nyansapo",
    body: alert.body || "",
    url: alert.url || "/",
    tag: alert.tag || "pocket",
    severity: alert.severity || "info",
    at: Date.now(),
  };
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const focused = clients.filter((c) => c.visibilityState === "visible");
      if (focused.length) {
        focused.forEach((c) => { try { c.postMessage(payload); } catch { /* client gone */ } });
        return; // page toasts it — no duplicate OS banner
      }
      return self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        // explicit tags collapse bursts (emergency/payment) and re-alert;
        // untagged alerts each get their own banner
        ...(payload.tag && payload.tag !== "pocket" ? { tag: payload.tag, renotify: true } : {}),
        data: { url: payload.url, severity: payload.severity },
      });
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const c of clients) {
        if ("focus" in c) {
          try { c.postMessage({ type: "pocket-open", url }); } catch { /* ignore */ }
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
