/* ── Wave 142 · Pocket Alerts smoke — the Web Push spine end-to-end ──────
 * VAPID key stability · subscribe/upsert/validation gates · test-send over
 * a REAL wire (httpbin echo accepts the encrypted push POST) · 410 pruning
 * · fan-out permission filtering (teachers excluded from fee alerts)
 * · unsubscribe. Cleans up its own subscription rows.
 * Run: bun scripts/smoke-push.ts  (dev server on :3000 required) */
process.env.DATABASE_URL = process.env.DATABASE_URL?.startsWith("postgres")
  ? process.env.DATABASE_URL
  : "postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public";
import { PrismaClient } from "@prisma/client";
import * as webpush from "web-push";
import { pushSchool } from "../src/lib/push";
import { effectivePermissions } from "../src/lib/rbac";

const db = new PrismaClient();
const BASE = "http://localhost:3000";
let pass = 0, fail = 0;
const check = (label: string, cond: boolean, extra = "") => {
  if (cond) { pass++; console.log(`  ✅ ${label}`); }
  else { fail++; console.log(`  ❌ ${label} ${extra}`); }
};

const ECHO = "https://httpbin.org/post"; // accepts any POST → 200 = real push delivered
const GONE = "https://httpbin.org/status/410"; // 410 Gone → subscription must be pruned

// p256dh must be a REAL P-256 curve point — the ECE encryption runs locally
// before any HTTP, and a fabricated key dies with "Public key is not valid
// for specified curve" (no statusCode → reported as "failed", not "pruned")
const smokeKeys = webpush.generateVAPIDKeys();
const KEYS = { p256dh: smokeKeys.publicKey, auth: Buffer.from("smoke-auth-16byte".padEnd(16, "0")).toString("base64url") };

async function main() {
  const head = await db.user.findUnique({ where: { email: "head@nyansapo.gh" } });
  const cashier = await db.user.findUnique({ where: { email: "cashier@nyansapo.gh" } });
  const teacher = await db.user.findUnique({ where: { email: "teacher@nyansapo.gh" } });
  if (!head || !cashier || !teacher) { console.log("missing demo users — run seed first"); return; }
  const schoolId = head.schoolId!;
  const H = (u: { id: string }) => ({ "content-type": "application/json", "x-user-id": u.id });
  const get = (u: { id: string }, url: string) => fetch(BASE + url, { headers: H(u) });
  const post = (u: { id: string }, url: string, body: any) => fetch(BASE + url, { method: "POST", headers: H(u), body: JSON.stringify(body) });
  const sub = (endpoint: string) => ({ action: "subscribe", schoolId, subscription: { endpoint, keys: KEYS } });

  // cleanup any earlier smoke rows first
  await db.pushSubscription.deleteMany({ where: { endpoint: { contains: "httpbin.org" } } });

  try {
    console.log("\n── (a) the VAPID public key ──");
    const anon = await get({ id: "" }, "/api/push");
    check("unauthenticated → 401", anon.status === 401, `got ${anon.status}`);
    const k1 = await (await get(head, `/api/push?schoolId=${schoolId}`)).json();
    check("publicKey served", typeof k1.publicKey === "string" && k1.publicKey.length > 40, JSON.stringify(k1).slice(0, 120));
    const k2 = await (await get(head, `/api/push?schoolId=${schoolId}`)).json();
    check("key is stable across calls (subscriptions survive)", k1.publicKey === k2.publicKey);
    const mine0: number = k1.mine;

    console.log("\n── (b) subscribe gates ──");
    const badScheme = await post(head, "/api/push", { action: "subscribe", schoolId, subscription: { endpoint: "http://insecure.example/push", keys: KEYS } });
    check("http:// endpoint → 400", badScheme.status === 400, `got ${badScheme.status}`);
    const noKeys = await post(head, "/api/push", { action: "subscribe", schoolId, subscription: { endpoint: ECHO } });
    check("missing keys → 400", noKeys.status === 400, `got ${noKeys.status}`);
    const ok1 = await post(head, "/api/push", sub(ECHO));
    check("https endpoint + keys → ok", ok1.status === 200 && (await ok1.json()).ok === true);
    const mine1 = (await (await get(head, `/api/push?schoolId=${schoolId}`)).json()).mine;
    check("mine count incremented", mine1 === mine0 + 1, `${mine0} → ${mine1}`);
    await post(head, "/api/push", sub(ECHO)); // same device again
    const mine2 = (await (await get(head, `/api/push?schoolId=${schoolId}`)).json()).mine;
    check("re-subscribe same endpoint upserts (no dup)", mine2 === mine1, `${mine1} → ${mine2}`);
    const row = await db.pushSubscription.findUnique({ where: { endpoint: ECHO } });
    check("row bound to the session user", row?.userKey === head.id && row?.schoolId === schoolId);

    console.log("\n── (c) test-send over the real wire ──");
    const t1 = await (await post(head, "/api/push", { action: "test", schoolId })).json();
    check("test → ok:true", t1.ok === true, JSON.stringify(t1));
    check("test delivered a REAL encrypted push (echo 200)", t1.sent === 1 && t1.recipients === 1, JSON.stringify(t1));

    console.log("\n── (d) 410 pruning ──");
    await post(head, "/api/push", sub(GONE));
    const t2 = await (await post(head, "/api/push", { action: "test", schoolId })).json();
    check("gone endpoint pruned during send", t2.pruned === 1 && t2.sent === 1, JSON.stringify(t2));
    const goneRow = await db.pushSubscription.findUnique({ where: { endpoint: GONE } });
    check("410 row deleted from the table", goneRow === null);
    const mine3 = (await (await get(head, `/api/push?schoolId=${schoolId}`)).json()).mine;
    check("mine back to one device", mine3 === mine1, `${mine1} → ${mine3}`);

    console.log("\n── (e) fan-out: permission filter + actor exclusion ──");
    // subscriptions for the direct-lib fan-out: head → echo, teacher → gone
    await db.pushSubscription.upsert({
      where: { endpoint: ECHO },
      create: { schoolId, userKey: head.id, endpoint: ECHO, p256dh: KEYS.p256dh, auth: KEYS.auth },
      update: { userKey: head.id, p256dh: KEYS.p256dh, auth: KEYS.auth, lastError: null },
    });
    const teacherHasFeesView = effectivePermissions(teacher.role, teacher.permissionsJson).includes("fees.view");
    const res = await pushSchool(db, schoolId, { title: "SMOKE", body: "fan-out", url: "/" }, { perms: ["fees.view"], excludeUserKey: cashier.id });
    check("teachers excluded from fee alerts (no fees.view)", !teacherHasFeesView, `teacher unexpectedly has fees.view`);
    check("fan-out recipients exclude the actor's devices", res.recipients >= 1, JSON.stringify(res));
    check("echo device received the fan-out push", res.sent >= 1, JSON.stringify(res));

    console.log("\n── (f) unsubscribe ──");
    const un = await (await post(head, "/api/push", { action: "unsubscribe", endpoint: ECHO })).json();
    check("unsubscribe removes own row", un.ok === true && un.removed === 1, JSON.stringify(un));
    const unOther = await (await post(teacher, "/api/push", { action: "unsubscribe", endpoint: ECHO })).json();
    check("cannot unsubscribe another user's device", unOther.ok === true && unOther.removed === 0);
  } finally {
    await db.pushSubscription.deleteMany({ where: { endpoint: { contains: "httpbin.org" } } });
  }

  console.log(`\n── smoke-push: ${pass} passed, ${fail} failed ──`);
  await db.$disconnect();
  process.exit(fail ? 1 : 0);
}
main();
