import * as webpush from "web-push";
import type { PrismaClient } from "@prisma/client";
import { effectivePermissions, parseRolePerms, canAny } from "@/lib/rbac";

/* ── wave 142 — Pocket Alerts: the Web Push delivery spine ─────────────────
 * The school can now reach a signed-in user's pocket with the app closed:
 * standard VAPID Web Push (Chromium / Android Chrome / installed PWA —
 * iOS 16.4+ when installed to the homescreen). The Capacitor shells speak
 * WebView, which has no push — an FCM plugin is the documented follow-up.
 *
 * Design rules:
 *  - fire-and-forget: event hooks call pushSchool/pushToUsers without
 *    awaiting, and every failure is swallowed into lastError — a push
 *    hiccup must never break the payment/visitor/emergency request.
 *  - 404/410 endpoints (expired/uninstalled) are pruned on sight.
 *  - payloads stay small (≤ 512B JSON — web-push caps at 4096).
 */

export type PocketAlert = {
  title: string;
  body: string;
  url?: string; // in-app deep link opened on click (defaults to "/")
  tag?: string; // collapse key so bursts don't stack
  severity?: "info" | "warning" | "danger";
};

type VapidKeys = { publicKey: string; privateKey: string };

const SETTING_PUB = "platform.vapidPublicKey";
const SETTING_PRIV = "platform.vapidPrivateKey";

/** Platform VAPID keys: env takes precedence (documented in DEPLOY.md — set
 *  these in production before rollout so every tenant shares one identity);
 *  otherwise a keypair is generated once and persisted in SchoolSetting so
 *  subscriptions survive restarts. */
export async function getVapidKeys(db: PrismaClient): Promise<VapidKeys> {
  const envPub = process.env.NYANSAPO_VAPID_PUBLIC_KEY;
  const envPriv = process.env.NYANSAPO_VAPID_PRIVATE_KEY;
  if (envPub && envPriv) return { publicKey: envPub, privateKey: envPriv };

  // one school's settings row is as good as any — keys are deployment-scoped
  const school = await db.school.findFirst({ select: { id: true }, orderBy: { createdAt: "asc" } });
  if (!school) throw new Error("No school exists — cannot persist VAPID keys");
  const rows = await db.schoolSetting.findMany({ where: { schoolId: school.id, key: { in: [SETTING_PUB, SETTING_PRIV] } } });
  let pub = rows.find((r) => r.key === SETTING_PUB)?.value;
  let priv = rows.find((r) => r.key === SETTING_PRIV)?.value;
  if (pub && priv) {
    try {
      // values are stored JSON-encoded (SchoolSetting.value is always JSON)
      const p = JSON.parse(pub) as string, q = JSON.parse(priv) as string;
      if (typeof p === "string" && typeof q === "string") return { publicKey: p, privateKey: q };
    } catch { /* regenerate below */ }
  }
  const generated = webpush.generateVAPIDKeys();
  await db.schoolSetting.createMany({
    data: [
      { schoolId: school.id, key: SETTING_PUB, value: JSON.stringify(generated.publicKey) },
      { schoolId: school.id, key: SETTING_PRIV, value: JSON.stringify(generated.privateKey) },
    ],
  });
  return { publicKey: generated.publicKey, privateKey: generated.privateKey };
}

async function sendOne(
  db: PrismaClient,
  sub: { id: string; endpoint: string; p256dh: string; auth: string },
  payload: string,
  keys: VapidKeys,
): Promise<"sent" | "pruned" | "failed"> {
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      payload,
      { vapidDetails: { subject: "mailto:alerts@lightworldtech.com", publicKey: keys.publicKey, privateKey: keys.privateKey } },
    );
    if (sub.id) await db.pushSubscription.update({ where: { id: sub.id }, data: { lastError: null } }).catch(() => {});
    return "sent";
  } catch (err: any) {
    const status = err?.statusCode;
    // 404 = subscription gone, 410 = gone on purpose (browser unsubscribed)
    if (status === 404 || status === 410) {
      await db.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
      return "pruned";
    }
    await db.pushSubscription.update({ where: { id: sub.id }, data: { lastError: String(err?.message ?? err).slice(0, 300) } }).catch(() => {});
    return "failed";
  }
}

function alertPayload(a: PocketAlert): string {
  return JSON.stringify({
    title: a.title.slice(0, 120),
    body: a.body.slice(0, 220),
    url: (a.url ?? "/").slice(0, 200),
    tag: a.tag?.slice(0, 60) ?? undefined,
    severity: a.severity ?? "info",
  });
}

export type PushResult = { sent: number; pruned: number; failed: number; recipients: number };

/** Push to explicit user ids (User.id). Dedupes devices per endpoint. */
export async function pushToUsers(
  db: PrismaClient,
  schoolId: string,
  userKeys: string[],
  alert: PocketAlert,
): Promise<PushResult> {
  const keys = userKeys.filter(Boolean);
  if (!keys.length) return { sent: 0, pruned: 0, failed: 0, recipients: 0 };
  const subs = await db.pushSubscription.findMany({ where: { schoolId, userKey: { in: keys } } });
  if (!subs.length) return { sent: 0, pruned: 0, failed: 0, recipients: 0 };
  const vapid = await getVapidKeys(db);
  const payload = alertPayload(alert);
  let sent = 0, pruned = 0, failed = 0;
  // fan out in parallel but bounded — a school full of devices must not
  // fork hundreds of sockets at once
  const CHUNK = 20;
  for (let i = 0; i < subs.length; i += CHUNK) {
    const results = await Promise.all(subs.slice(i, i + CHUNK).map((s) => sendOne(db, s, payload, vapid)));
    for (const r of results) {
      if (r === "sent") sent++;
      else if (r === "pruned") pruned++;
      else failed++;
    }
  }
  return { sent, pruned, failed, recipients: subs.length };
}

/** Push to the school's users whose EFFECTIVE permissions include any of
 *  `perms` (role defaults + per-user overrides + the school's RoleConfig).
 *  `perms: null` = every signed-in user of the school (emergencies). */
export async function pushSchool(
  db: PrismaClient,
  schoolId: string,
  alert: PocketAlert,
  opts?: { perms?: string[] | null; excludeUserKey?: string | null },
): Promise<PushResult> {
  const users = await db.user.findMany({
    where: { schoolId, status: "ACTIVE", ...(opts?.excludeUserKey ? { id: { not: opts.excludeUserKey } } : {}) },
    select: { id: true, role: true, permissionsJson: true },
  });
  const permsNeeded = opts?.perms ?? null;
  const roles = [...new Set(users.map((u) => u.role))];
  const configs = new Map<string, string[] | null>();
  for (const role of roles) {
    const cfg = await db.roleConfig.findFirst({ where: { schoolId, role, active: true } });
    configs.set(role, cfg ? parseRolePerms(cfg.permissions) : null);
  }
  const allowed = permsNeeded
    ? users.filter((u) => canAny(effectivePermissions(u.role, u.permissionsJson, configs.get(u.role)), permsNeeded)).map((u) => u.id)
    : users.map((u) => u.id);
  return pushToUsers(db, schoolId, allowed, alert);
}

/** Cedi formatting for money alerts — mirrors the receipt/₵ conventions. */
export const cedis = (cents: number) => `₵${(cents / 100).toFixed(2)}`;
