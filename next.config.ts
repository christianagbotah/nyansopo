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
}

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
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
       1280 is the proven floor for this app. The V8 side of next dev is now
       capped at 1024 (package.json NODE_OPTIONS) instead of 1536 to shave the
       4 GB sandbox's OOM margin. */
    turbopackMemoryLimit: 1280,
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
