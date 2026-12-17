/* ── Wave 140 · Staff appraisal smoke — the GES lifecycle end-to-end ──────
 * startCycle idempotency · saveSelf/submitSelf gating · saveReview math
 * (weighted rating + band) · acknowledge · staff-hub ownership gates.
 * Cleans up its own SMOKE period afterwards.
 * Run: bun scripts/smoke-appraisal.ts  (dev server on :3000 required) */
process.env.DATABASE_URL = process.env.DATABASE_URL?.startsWith("postgres")
  ? process.env.DATABASE_URL
  : "postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const BASE = "http://localhost:3000";
let pass = 0, fail = 0;
const check = (label: string, cond: boolean, extra = "") => {
  if (cond) { pass++; console.log(`  ✅ ${label}`); }
  else { fail++; console.log(`  ❌ ${label} ${extra}`); }
};

const PERIOD = "SMOKE-TEST 2026/27";

async function main() {
  const [head, teacher] = await Promise.all([
    db.user.findUnique({ where: { email: "head@nyansapo.gh" } }),
    db.user.findUnique({ where: { email: "teacher@nyansapo.gh" } }),
  ]);
  if (!head || !teacher) { console.log("missing demo users — run seed first"); return; }
  const schoolId = head.schoolId!;
  const H = (u: typeof head) => ({ "content-type": "application/json", "x-user-id": u.id });
  const get = async (u: typeof head, url: string) => fetch(BASE + url, { headers: H(u) });
  const post = async (u: typeof head, url: string, body: any) => fetch(BASE + url, { method: "POST", headers: H(u), body: JSON.stringify(body) });
  const API = `/api/school/${schoolId}/ops/appraisal`;
  const PORTAL = `/api/school/${schoolId}/ops/portal`;

  try {
    console.log("\n── (a) RBAC: heads see the cycle, teachers are gated ──");
    const teacherDenied = await get(teacher, API);
    check("teacher (no appraisal.view) → 403 on console API", teacherDenied.status === 403, `got ${teacherDenied.status}`);
    const boardRes = await get(head, `${API}?period=${encodeURIComponent(PERIOD)}`);
    check("head (appraisal.view) → 200 board", boardRes.status === 200, `got ${boardRes.status}`);
    const board = await boardRes.json();
    check("board shape: periods[] + rows[]", Array.isArray(board.periods) && Array.isArray(board.rows));

    console.log("\n── (b) startCycle is idempotent ──");
    const staff = await db.staff.findFirst({ where: { schoolId, active: true, id: teacher.staffId ?? undefined } })
      ?? await db.staff.findFirst({ where: { schoolId, active: true } });
    if (!staff) { console.log("no staff — aborting"); return; }
    const c1 = await (await post(head, API, { action: "startCycle", periodLabel: PERIOD })).json();
    check("first startCycle creates records", c1.ok === true && c1.created >= 1, JSON.stringify(c1));
    const c2 = await (await post(head, API, { action: "startCycle", periodLabel: PERIOD })).json();
    check("second startCycle is a no-op (unique staff×period)", c2.ok === true && c2.created === 0, JSON.stringify(c2));

    const rec = await db.staffAppraisal.findUnique({
      where: { schoolId_staffId_periodLabel: { schoolId, staffId: staff.id, periodLabel: PERIOD } },
    });
    check("smoke record exists in DRAFT", rec?.status === "DRAFT");

    console.log("\n── (c) self-assessment gating ──");
    const subBad = await (await post(head, API, { action: "submitSelf", id: rec!.id })).json();
    check("submit blocked until all seven criteria scored", subBad.error != null, JSON.stringify(subBad));
    const partial = Object.fromEntries(["preparation", "competence", "punctuality", "learners", "development", "conduct"].map((k) => [k, 3]));
    await post(head, API, { action: "saveSelf", id: rec!.id, selfScores: partial });
    const subBad2 = await (await post(head, API, { action: "submitSelf", id: rec!.id })).json();
    check("submit blocked with 6/7 criteria", subBad2.error != null);
    const full = { ...partial, community: 4 };
    const saveOk = await (await post(head, API, { action: "saveSelf", id: rec!.id, selfScores: full, selfAchievements: "smoke", })).json();
    check("saveSelf with full scores ok", saveOk.ok === true, JSON.stringify(saveOk));
    const subOk = await (await post(head, API, { action: "submitSelf", id: rec!.id })).json();
    check("submitSelf ok → SUBMITTED", subOk.ok === true, JSON.stringify(subOk));

    console.log("\n── (d) review math: weighted rating + band ──");
    const headScores = { preparation: 4, competence: 4, punctuality: 3, learners: 4, development: 5, conduct: 5, community: 4 };
    // (4·15 + 4·20 + 3·15 + 4·15 + 5·10 + 5·15 + 4·10) / 100 = 4.10 → VERY_GOOD
    const rev = await (await post(head, API, { action: "saveReview", id: rec!.id, headScores, headComment: "smoke review" })).json();
    check("weighted rating = 4.10", Math.abs((rev.rating ?? 0) - 4.1) < 1e-9, JSON.stringify(rev));
    check("band = VERY_GOOD", rev.band === "VERY_GOOD", JSON.stringify(rev));
    const after = await db.staffAppraisal.findUnique({ where: { id: rec!.id } });
    check("evidence snapshot stored", after?.status === "REVIEWED" && after.reviewedByName != null && after.attendanceRate != null);

    console.log("\n── (e) acknowledge ──");
    const ack = await (await post(head, API, { action: "acknowledge", id: rec!.id })).json();
    check("acknowledge → ACKNOWLEDGED", ack.ok === true, JSON.stringify(ack));

    console.log("\n── (f) staff-hub portal: own record, ownership-gated ──");
    const mine = await (await get(teacher, `${PORTAL}?view=staff`)).json();
    const mineSmoke = (mine.appraisal ?? []).find((a: any) => a.periodLabel === PERIOD);
    if (teacher.staffId && teacher.staffId === staff.id) {
      check("teacher's portal lists own SMOKE appraisal (ACKNOWLEDGED)", mineSmoke?.status === "ACKNOWLEDGED");
    } else {
      check("teacher's portal lists own appraisals", Array.isArray(mine.appraisal));
    }
    // ownership: the teacher may not acknowledge SOMEONE ELSE's record via the portal
    const other = await db.staffAppraisal.findFirst({ where: { schoolId, periodLabel: PERIOD, staffId: { not: staff.id } } });
    if (other) {
      const hijack = await post(teacher, PORTAL, { action: "appraisal.acknowledge", id: other.id });
      check("portal ownership gate: touching another staff's record → 404", hijack.status === 404, `got ${hijack.status}`);
    }
  } finally {
    console.log("\n── cleanup ──");
    const del = await db.staffAppraisal.deleteMany({ where: { schoolId, periodLabel: PERIOD } });
    check("smoke period removed", del.count >= 1, `deleted ${del.count}`);
  }

  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
