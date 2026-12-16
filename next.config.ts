import type { NextConfig } from "next";

/* ── Wave 82 · Edge hardening ───────────────────────────────────────────
 * Baseline security headers on every response. SAMEORIGIN (not DENY) so
 * the print-preview iframes keep working; HSTS only when production (it
 * is meaningless on the sandbox's plain http preview).
 * ──────────────────────────────────────────────────────────────────── */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
];
if (process.env.NODE_ENV === "production") {
  // X-Frame-Options: SAMEORIGIN breaks the sandbox preview panel, which
  // embeds the app cross-origin in an iframe (browser shows the blocked
  // icon instead of the page). Internal print-preview iframes are
  // same-origin and unaffected either way. Production keeps the
  // clickjacking protection; the sandbox dev server must not send it.
  securityHeaders.push({ key: "X-Frame-Options", value: "SAMEORIGIN" });
  securityHeaders.push({ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" });
  /* wave 133 — Content-Security-Policy. Production-only for the same
     preview-panel reason as XFO (frame-ancestors 'self' would block the
     sandbox's cross-origin embed) and because dev needs Turbopack's HMR
     (eval + inline). The policy is deliberately pragmatic:
     · script-src keeps 'unsafe-inline' — Next.js App Router hydrates via
       inline JSON + bootstrap scripts; nonce plumbing needs middleware
       on every response and is the documented future tightening step.
     · 'unsafe-eval' is kept because the production bundle has never been
       exercised WITHOUT it in this sandbox (no prod build available);
       drop it first when tightening (most React code never evaluates).
     · the real wins already banked: object-src 'none' (no plugin
       embeds), base-uri + form-action 'self' (no hijacked form posts or
       <base> injection), connect-src 'self' (exfiltration + rogue API
       calls blocked), frame-ancestors 'self' (clickjacking, alongside
       XFO), img/font data: for the PWA icons and the website builder's
       data-URL uploads.
     Media all self-hosts (next/font self-hosts Geist; the site builder
     converts uploads to data URLs; media serves from /api/media), and
     payment checkouts are top-level navigations (redirects), which CSP
     fetch directives do not restrict — so no third-party hosts are
     needed in any directive. */
  securityHeaders.push({
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-src 'self'",
      "frame-ancestors 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  });
}

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  /* wave 92 fix — the default dev-tools indicator (floating "N" badge) sits
     fixed bottom-left and overlaps the landing hero CTAs on narrow viewports
     in the preview. It's dev-only, but the preview IS what users see. */
  devIndicators: false,
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  /* sandbox has 4 GB total RAM — cap Turbopack's heap so the module-graph
     compile never OOM-kills next-server while the verification browser is
     resident alongside it. Wave 65 raised 768 → 1280: the app-shell grew
     (homework module + portals) and the first compile of / was killed
     repeatedly at 768 (three silent deaths mid-"Compiling /"), while 1280
     completes with ~1 GB still free for Postgres + Caddy + the browser. */
  experimental: {
    /* wave 85 note — 768 was tried before and silently died mid-"Compiling /";
       1280 was the floor until wave 90 added the SaaS billing + provider
       settings modules, whose first compile of / now trips 1280 (silent death
       mid-"Compiling /"). 1664 completed the first compile while staying under
       the 4 GB sandbox's real ceiling (2048 got cgroup-OOM-killed); the watchdog
       revives the server when long sessions push Turbopack past it.
       wave 139 — the app-shell graph outgrew 1664 on COLD compiles (wave 136-138
       added biometric/cctv/command modules + hls.js): a cache-wiped first
       compile at 1664 OOM-locked the server in a boot-die loop. 2048 lets the
       cold compile finish (verified with every auxiliary process killed —
       the old 2048 failure was WITH the browser + extras resident); once the
       fs cache is warm, boots return to incremental and stay well under it. */
    turbopackMemoryLimit: 2048,
    /* wave 109 experiment — persist the dev module graph to disk so restarts
       restore from the cache instead of recompiling the whole app in memory
       (the cold / compile is what pushes next-server to the ~2.9 GB steady
       state the OOM killer loves). Restores are graceful (watchdog TERM),
       so the wave-121 half-written-cache risk is mitigated; kill switch is
       reverting this one line. */
    turbopackFileSystemCacheForDev: true,
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
