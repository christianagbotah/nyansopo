import type { MetadataRoute } from "next";
import { db } from "@/lib/db";

/* ── Production readiness · dynamic sitemap (wave 127) ──────────────────
 * /sitemap.xml — the landing page plus every PUBLISHED public school
 * website (/site/{code}). Source of truth is the exact same query the
 * /site/[code] page runs (schools + SiteSetting.published on the default
 * database context), so the sitemap can never advertise a page that 404s.
 * A DB hiccup degrades to the static entries instead of an error.
 * ────────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

function baseUrl(): string {
  return (process.env.PUBLIC_APP_BASE_URL ?? "https://nyansapo.lightworldtech.com").replace(/\/+$/, "");
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = baseUrl();
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
  ];

  try {
    const published = await db.school.findMany({
      where: { siteSetting: { published: true } },
      select: { code: true, siteSetting: { select: { updatedAt: true } } },
      orderBy: { name: "asc" },
      take: 500,
    });
    for (const s of published) {
      entries.push({
        url: `${base}/site/${s.code}`,
        lastModified: s.siteSetting?.updatedAt,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  } catch {
    // database unreachable — serve the static skeleton rather than fail
  }

  return entries;
}
