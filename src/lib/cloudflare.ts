import dns from "node:dns";
import https from "node:https";
import { platformProviderKey } from "@/lib/provider-keys";

/* ── Wave 92 · Tenant subdomains via Cloudflare ───────────────────────────
 * Each school gets <slug>-nyansapo.lightworldtech.com (suffix + zone
 * configurable on the Provider Settings page). The DNS record is created
 * through the Cloudflare API at signup — proxied (orange cloud), so
 * Cloudflare terminates HTTPS automatically at the edge and forwards to the
 * operator's VPS (CLOUDFLARE_ZONE_TARGET). Keys resolve DB-first (wave 90
 * provider-keys seam), env second.
 *
 * Cloudflare API v4 endpoints used:
 *   Create  POST /zones/{zone}/dns_records        { type, name, content, ttl, proxied }
 *   List    GET  /zones/{zone}/dns_records?name=…
 *   Delete  DELETE /zones/{zone}/dns_records/{id}
 * Error 81057 ("record already exists") is treated as idempotent success.
 *
 * TRANSPORT (2026-12): the production API token is IP-restricted to the
 * VPS's IPv4 address, and Bun's fetch happy-eyeballs races IPv4/IPv6 with
 * IPv6 winning often enough that token calls fail (CF 9109/10000) —
 * node:dns ordering and family hints are ignored by Bun's fetch. The API
 * client therefore resolves api.cloudflare.com itself, connects to the
 * IPv4 literal, and sets the TLS SNI + Host header to the real name.
 * ──────────────────────────────────────────────────────────────────────── */

const API_HOST = "api.cloudflare.com";
const TIMEOUT_MS = 20_000;

export type CfSettings = {
  token: string; zoneId: string; zoneName: string;
  target: string; suffix: string; proxied: boolean;
};

export async function cloudflareConfigured(): Promise<boolean> {
  const s = await cloudflareSettings();
  return !!(s && s.token && s.zoneId && s.target);
}

export async function cloudflareSettings(): Promise<CfSettings | null> {
  // platformProviderKey: request DB → MAIN db → env — the Cloudflare suite is
  // platform-scoped (see lib/provider-keys.ts), so tenant-school sessions
  // resolve the operator's keys instead of an empty tenant ProviderSetting.
  const [token, zoneId, zoneName, target, suffix, proxied] = await Promise.all([
    platformProviderKey("CLOUDFLARE_API_TOKEN"), platformProviderKey("CLOUDFLARE_ZONE_ID"), platformProviderKey("CLOUDFLARE_ZONE_NAME"),
    platformProviderKey("CLOUDFLARE_ZONE_TARGET"), platformProviderKey("CLOUDFLARE_SUBDOMAIN_SUFFIX"), platformProviderKey("CLOUDFLARE_PROXIED"),
  ]);
  if (!token || !zoneId || !target) return null;
  return {
    token, zoneId, target,
    zoneName: (zoneName ?? "").toLowerCase().replace(/\.$/, ""),
    suffix: suffix ?? "-nyansapo",
    proxied: (proxied ?? "true").toLowerCase() !== "false",
  };
}

// ── slug validation ──────────────────────────────────────────────────────
export const RESERVED_SLUGS = new Set([
  "www", "api", "app", "admin", "mail", "webmail", "smtp", "imap", "pop", "ftp", "ns1", "ns2",
  "cpanel", "whm", "autoconfig", "autodiscover", "dashboard", "portal", "demo", "staging",
  "dev", "test", "nyansapo", "support", "help", "docs", "status", "billing", "vpn", "cdn",
  // the Lightworld platform console host (nyansapoadmin.lightworldtech.com)
  // must never be claimable as a school web address, whatever the suffix
  "nyansapoadmin",
]);

export function normalizeSlug(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
}

/** Returns the problem with a slug, or null when it's valid. */
export function slugProblem(slug: string): string | null {
  if (slug.length < 3) return "Use at least 3 characters";
  if (slug.length > 32) return "Use at most 32 characters";
  if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(slug)) return "Letters, numbers and hyphens only — cannot start or end with a hyphen";
  if (RESERVED_SLUGS.has(slug)) return "That name is reserved";
  return null;
}

export function fullSubdomain(slug: string, s: CfSettings): string {
  return `${slug}${s.suffix}.${s.zoneName}`.toLowerCase();
}

// ── DNS records ──────────────────────────────────────────────────────────
export type DnsOutcome = {
  ok: boolean;
  /** true when the record is stored but Cloudflare keys aren't configured yet */
  pending?: boolean;
  recordId?: string | null;
  fullDomain?: string;
  error?: string;
};

// ── API transport: IPv4-pinned HTTPS ─────────────────────────────────────
// Resolve the API host once a minute, connect to the A-record literal with
// the real name as TLS SNI + Host header. Works identically under Node and
// Bun (both honor `host` + `servername` on node:https).
const ipCache = { ip: "", at: 0 };

async function apiIpv4(): Promise<string> {
  if (ipCache.ip && Date.now() - ipCache.at < 60_000) return ipCache.ip;
  const all = await dns.promises.lookup(API_HOST, { all: true });
  const a = (all as { family: number; address: string }[]).filter((x) => x.family === 4);
  if (!a.length) throw new Error("could not resolve api.cloudflare.com over IPv4");
  ipCache.ip = a[0].address;
  ipCache.at = Date.now();
  return ipCache.ip;
}

type CfCall = { status: number; json: any };

function cfRequest(path: string, method: string, headers: Record<string, string>, body: string | undefined, ip: string): Promise<CfCall> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        host: ip,
        port: 443,
        servername: API_HOST, // TLS SNI + certificate verification name
        path: `/client/v4${path}`,
        method,
        headers: { ...headers, host: API_HOST },
      },
      (res) => {
        let data = "";
        res.setEncoding("utf8");
        res.on("data", (c: string) => (data += c));
        res.on("end", () => {
          let json: any = {};
          try { json = JSON.parse(data); } catch { /* non-JSON error body — callers see {} */ }
          resolve({ status: res.statusCode ?? 0, json });
        });
      },
    );
    req.setTimeout(TIMEOUT_MS, () => req.destroy(new Error("Cloudflare request timed out")));
    req.on("error", reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

async function cf(path: string, init: RequestInit, token: string): Promise<CfCall> {
  const headers: Record<string, string> = { authorization: `Bearer ${token}` };
  let body: string | undefined;
  if (init.body !== undefined && init.body !== null) {
    body = String(init.body);
    headers["content-type"] = "application/json";
  }
  return cfRequest(path, init.method ?? "GET", headers, body, await apiIpv4());
}

const isDup = (json: any) => (json?.errors ?? []).some((e: any) => e?.code === 81057 || String(e?.message ?? "").toLowerCase().includes("already exists"));

/** Create (or idempotently confirm) the DNS record for a slug. */
export async function createSubdomainRecord(slug: string): Promise<DnsOutcome> {
  const s = await cloudflareSettings();
  if (!s) return { ok: false, pending: true, error: "Cloudflare keys not configured — set them on the Provider Settings page; the address stays reserved meanwhile" };
  const full = fullSubdomain(slug, s);
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(s.target);
  try {
    const { status, json } = await cf(`/zones/${s.zoneId}/dns_records`, {
      method: "POST",
      body: JSON.stringify({ type: isIp ? "A" : "CNAME", name: full, content: s.target, ttl: 1, proxied: s.proxied }),
    }, s.token);
    if (json?.success) return { ok: true, recordId: json.result?.id ?? null, fullDomain: full };
    if (isDup(json)) return { ok: true, recordId: null, fullDomain: full };
    return { ok: false, fullDomain: full, error: json?.errors?.[0]?.message ?? `Cloudflare HTTP ${status}` };
  } catch (e: any) {
    return { ok: false, fullDomain: full, error: `Cloudflare unreachable: ${e?.name === "TimeoutError" ? "timeout" : e?.message ?? "network error"}` };
  }
}

/** Does a DNS record exist for this slug? */
export async function verifySubdomainRecord(slug: string): Promise<{ exists: boolean; fullDomain?: string; error?: string }> {
  const s = await cloudflareSettings();
  if (!s) return { exists: false, error: "Cloudflare keys not configured" };
  const full = fullSubdomain(slug, s);
  try {
    const { status, json } = await cf(`/zones/${s.zoneId}/dns_records?name=${encodeURIComponent(full)}`, { method: "GET" }, s.token);
    if (!json?.success) return { exists: false, fullDomain: full, error: json?.errors?.[0]?.message ?? `Cloudflare HTTP ${status}` };
    return { exists: (json.result ?? []).length > 0, fullDomain: full };
  } catch (e: any) {
    return { exists: false, fullDomain: full, error: `Cloudflare unreachable: ${e?.message ?? "network error"}` };
  }
}

/** Remove the DNS record(s) for a slug (used on release/rename). */
export async function deleteSubdomainRecord(slug: string): Promise<{ ok: boolean; fullDomain?: string; error?: string }> {
  const s = await cloudflareSettings();
  if (!s) return { ok: false, error: "Cloudflare keys not configured" };
  const full = fullSubdomain(slug, s);
  try {
    const { json } = await cf(`/zones/${s.zoneId}/dns_records?name=${encodeURIComponent(full)}`, { method: "GET" }, s.token);
    if (!json?.success) return { ok: false, fullDomain: full, error: json?.errors?.[0]?.message ?? "Cloudflare lookup failed" };
    for (const r of json.result ?? []) {
      const del = await cf(`/zones/${s.zoneId}/dns_records/${r.id}`, { method: "DELETE" }, s.token);
      if (!del.json?.success) return { ok: false, fullDomain: full, error: del.json?.errors?.[0]?.message ?? "Cloudflare delete failed" };
    }
    return { ok: true, fullDomain: full };
  } catch (e: any) {
    return { ok: false, fullDomain: full, error: `Cloudflare unreachable: ${e?.message ?? "network error"}` };
  }
}

/** Extract the tenant slug from a request host, null when not a tenant host. */
export function slugFromHost(host: string | null, s: CfSettings | null): string | null {
  if (!host || !s || !s.zoneName) return null;
  let h = host.trim().toLowerCase().split(":")[0];
  if (!h.endsWith(`.${s.zoneName}`)) return null;
  const label = h.slice(0, -1 * (s.zoneName.length + 1)); // adomschool-nyansapo
  if (!label || !label.endsWith(s.suffix)) return null;
  const slug = label.slice(0, -1 * s.suffix.length);
  return slug || null;
}

/* ── The Lightworld platform console host ────────────────────────────────
 * nyansapoadmin.lightworldtech.com is the super-admin front door — the
 * portal where Lightworld's own staff sign in (username lightworld) to
 * manage tenants and subscriptions. It serves the same app, but the login
 * page brands itself as the platform console and never shows demo logins. */
export const PLATFORM_ADMIN_HOST = "nyansapoadmin.lightworldtech.com";

/** Is this request host the dedicated Lightworld platform console? */
export function isPlatformAdminHost(host: string | null): boolean {
  if (!host) return false;
  return host.trim().toLowerCase().split(":")[0] === PLATFORM_ADMIN_HOST;
}
