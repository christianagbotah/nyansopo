import type { MetadataRoute } from "next";

/* ── Production readiness · dynamic robots (wave 127) ───────────────────
 * Replaces the static public/robots.txt (removed) so the file can name the
 * sitemap at the CORRECT origin (PUBLIC_APP_BASE_URL) and keep tokened
 * transactional pages (invoice / pay / statement / appointment shares)
 * out of the crawl index while staying fetchable by the people they were
 * shared with. The app console itself is a client application — crawlers
 * get the landing, the public school sites, and nothing noisy.
 * ────────────────────────────────────────────────────────────────────── */

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.PUBLIC_APP_BASE_URL ?? "https://nyansapo.lightworldtech.com").replace(/\/+$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/invoice", "/pay", "/statement", "/appoint"],
      },
      // social link previews (WhatsApp/Facebook/Twitter cards) may fetch
      // any public page, including shared receipt views
      { userAgent: ["Twitterbot", "facebookexternalhit"], allow: "/" },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
