import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUser, canOperateSchool } from "@/lib/session";
import { getVapidKeys, pushToUsers } from "@/lib/push";

export const dynamic = "force-dynamic";

// ── GET /api/push?schoolId=… — the VAPID public key + how many of my
// devices are subscribed. The client needs the key before it can call
// pushManager.subscribe(); "mine" drives the bell's pocket-alerts toggle.
async function GET_impl(req: NextRequest) {
  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  const schoolId = req.nextUrl.searchParams.get("schoolId") ?? user.schoolId;
  if (!schoolId) return NextResponse.json({ error: "No school in session" }, { status: 400 });
  if (!canOperateSchool(user, schoolId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [{ publicKey }, mine] = await Promise.all([
    getVapidKeys(db),
    db.pushSubscription.count({ where: { userKey: user.id } }),
  ]);
  return NextResponse.json({ publicKey, mine });
}

// ── POST /api/push — subscribe | unsubscribe | test ──
// Subscribe binds the endpoint to the SESSION user: a device can never be
// registered into someone else's pocket. Re-subscribing the same endpoint
// (permission re-grant, key rotation) upserts in place.
async function POST_impl(req: NextRequest) {
  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const action = typeof body?.action === "string" ? body.action : "";
  const schoolId = typeof body?.schoolId === "string" && body.schoolId ? body.schoolId : user.schoolId;
  if (!schoolId) return NextResponse.json({ error: "No school in session" }, { status: 400 });
  if (!canOperateSchool(user, schoolId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  if (action === "subscribe") {
    const sub = body?.subscription;
    const endpoint = typeof sub?.endpoint === "string" ? sub.endpoint : "";
    const p256dh = typeof sub?.keys?.p256dh === "string" ? sub.keys.p256dh : "";
    const auth = typeof sub?.keys?.auth === "string" ? sub.keys.auth : "";
    if (!/^https:\/\//.test(endpoint)) return NextResponse.json({ error: "Invalid subscription endpoint" }, { status: 400 });
    if (!p256dh || !auth) return NextResponse.json({ error: "Subscription keys missing" }, { status: 400 });
    if (p256dh.length > 500 || auth.length > 500 || endpoint.length > 1000) {
      return NextResponse.json({ error: "Subscription fields too long" }, { status: 400 });
    }
    const row = await db.pushSubscription.upsert({
      where: { endpoint },
      create: { schoolId, userKey: user.id, endpoint, p256dh, auth, userAgent: typeof body?.userAgent === "string" ? body.userAgent.slice(0, 200) : null },
      update: { schoolId, userKey: user.id, p256dh, auth, lastError: null, userAgent: typeof body?.userAgent === "string" ? body.userAgent.slice(0, 200) : null },
    });
    return NextResponse.json({ ok: true, id: row.id });
  }

  if (action === "unsubscribe") {
    const endpoint = typeof body?.endpoint === "string" ? body.endpoint : "";
    if (!endpoint) return NextResponse.json({ error: "endpoint required" }, { status: 400 });
    const gone = await db.pushSubscription.deleteMany({ where: { endpoint, userKey: user.id } });
    return NextResponse.json({ ok: true, removed: gone.count });
  }

  if (action === "test") {
    const result = await pushToUsers(db, schoolId, [user.id], {
      title: "Pocket alerts are live",
      body: "Nyansapo will land here — payments, visitors and emergencies, even with the app closed.",
      url: "/",
      tag: "pocket-test",
      severity: "info",
    });
    return NextResponse.json({ ok: true, ...result });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

export const GET = tenantRoute(GET_impl);
export const POST = tenantRoute(POST_impl);
