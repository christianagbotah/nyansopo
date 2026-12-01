// ── E2E regression: discount/scholarship module (wave-82 audit) ──
// Drives the REAL API (profile lifecycle, auto-apply at billing incl. the
// append path, apply-to-invoice math + overpaid credit guard, daily-fee
// recalc engine, revoke) and restores the exact pre-test state.
// usage: DATABASE_URL=... bun scripts/e2e-discounts.ts
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const BASE = "http://localhost:3000";
const SCHOOL = "cmwq8hof4000zmoe1gbjv3rr1";
const HEAD = "cmwq8hrli0bg9moe1af75soj8";
const H = { "content-type": "application/json", "x-user-id": HEAD };

let pass = 0, fail = 0;
function check(label: string, cond: boolean, detail = "") {
  if (cond) { pass++; console.log(`  PASS  ${label}`); }
  else { fail++; console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ""}`); }
}
async function api(path: string, body?: any) {
  const res = await fetch(`${BASE}${path}`, { method: body ? "POST" : "GET", headers: H, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, json: await res.json().catch(() => ({})) };
}

async function main() {
  const school = await db.school.findUnique({ where: { id: SCHOOL } });
  if (!school) { console.log("school missing"); return; }
  // pick an enrolled learner WITH a term invoice
  const enroll = await db.enrollment.findFirst({
    where: { schoolId: SCHOOL, status: "ACTIVE" },
    include: { student: true, classroom: true },
  });
  if (!enroll) { console.log("no enrollment"); return; }
  const S = enroll.studentId;
  const term = await db.term.findFirst({ where: { isCurrent: true, academicYear: { schoolId: SCHOOL } } });
  const inv = await db.invoice.findFirst({ where: { schoolId: SCHOOL, termId: term!.id, studentId: S }, include: { items: true } });
  if (!inv) { console.log("no invoice for student"); return; }
  console.log(`student: ${enroll.student.firstName} ${enroll.student.lastName} (${enroll.classroom.name})`);
  console.log(`invoice: ${inv.invoiceNo} total=${inv.totalCents} discount=${inv.discountCents} paid=${inv.paidCents} status=${inv.status}`);
  const snap = {
    totalCents: inv.totalCents, discountCents: inv.discountCents, discountReason: inv.discountReason,
    paidCents: inv.paidCents, status: inv.status,
    itemCount: inv.items.length,
  };
  const enrollRowsBefore = await db.dailyServiceEnrollment.findMany({ where: { studentId: S } });
  const creditRowsBefore = await db.studentCredit.count({ where: { schoolId: SCHOOL, studentId: S } });
  const feeAuditBefore = await db.dailyFeeAudit.count({ where: { schoolId: SCHOOL } });

  try {
    // ── A. profile apply + counts ────────────────────────────────
    console.log("\nA. INVOICE profile lifecycle");
    const prof = await api(`/api/school/${SCHOOL}/ops/discounts`, { action: "save-profile", name: "AUDIT W82 Profile", category: "INVOICE", method: "PERCENT", value: 20 });
    check("save-profile creates", prof.status === 200 && !!prof.json.profile?.id, JSON.stringify(prof.json).slice(0, 120));
    const pid = prof.json.profile?.id as string;
    const clash = await api(`/api/school/${SCHOOL}/ops/discounts`, { action: "save-profile", name: "AUDIT W82 Profile", category: "INVOICE", method: "PERCENT", value: 20 });
    check("duplicate profile name rejected", clash.status === 400);
    const badVal = await api(`/api/school/${SCHOOL}/ops/discounts`, { action: "save-profile", name: "AUDIT Bad Pct", category: "INVOICE", method: "PERCENT", value: 150 });
    check("percent > 100 rejected", badVal.status === 400);
    const app = await api(`/api/school/${SCHOOL}/ops/discounts`, { action: "apply", profileId: pid, studentId: S, reason: "audit" });
    check("apply → ACTIVE", app.status === 200 && app.json.application?.status === "ACTIVE");
    const got = await api(`/api/school/${SCHOOL}/ops/discounts`);
    const listed = got.json.applications?.find((a: any) => a.id === app.json.application?.id);
    check("GET lists application with profile name", !!listed && listed.discountName === "AUDIT W82 Profile");
    check("GET counts.approved ≥ 1", got.json.counts?.approved >= 1);

    // ── B. auto-apply at billing: append path ────────────────────
    console.log("\nB. mass-invoice-create append path (existing invoice)");
    const beforeAppend = (await db.invoice.findUnique({ where: { id: inv.id } }))!;
    const mass = await api(`/api/school/${SCHOOL}/fees`, { action: "mass-invoice-create", studentIds: [S], items: [{ title: "AUDIT ITEM W82", amountCents: 1000 }] });
    check("mass-invoice-create ok", mass.status === 200, JSON.stringify(mass.json).slice(0, 160));
    const afterAppend = (await db.invoice.findUnique({ where: { id: inv.id } }))!;
    check("item appended (+1000)", afterAppend.totalCents === beforeAppend.totalCents + 1000);
    const expectedDisc = Math.min(afterAppend.totalCents, Math.round((afterAppend.totalCents * 20) / 100));
    check("ACTIVE profile re-applied to appended gross", afterAppend.discountCents === expectedDisc, `expected ${expectedDisc} got ${afterAppend.discountCents}`);
    if (afterAppend.discountCents === expectedDisc) {
      console.log("  NOTE  append path re-applies ACTIVE auto-apply discounts (wave-82 audit fix verified)");
    } else {
      console.log("  NOTE  append path did NOT re-apply the ACTIVE profile — items land at full price (documented gap)");
    }

    // ── C. apply-to-invoice percent math ─────────────────────────
    console.log("\nC. apply-to-invoice");
    const g1 = (await db.invoice.findUnique({ where: { id: inv.id } }))!;
    const pctRes = await api(`/api/school/${SCHOOL}/ops/discounts`, { action: "apply-to-invoice", invoiceId: inv.id, type: "PERCENT", value: 10, reason: "Audit pct" });
    check("percent apply 200", pctRes.status === 200);
    const g2 = (await db.invoice.findUnique({ where: { id: inv.id } }))!;
    check(`discount +10% of gross (${g1.totalCents})`, g2.discountCents === g1.discountCents + Math.round((g1.totalCents * 10) / 100), `expected ${g1.discountCents + Math.round((g1.totalCents * 10) / 100)} got ${g2.discountCents}`);

    // overpaid credit guard: fully pay, then discount past the balance
    await db.invoice.update({ where: { id: inv.id }, data: { paidCents: g2.totalCents - g2.discountCents, status: "PAID" } });
    const g3 = (await db.invoice.findUnique({ where: { id: inv.id } }))!;
    const fixedRes = await api(`/api/school/${SCHOOL}/ops/discounts`, { action: "apply-to-invoice", invoiceId: inv.id, type: "FIXED", value: 500, reason: "Audit fixed" });
    check("fixed apply 200", fixedRes.status === 200);
    const g4 = (await db.invoice.findUnique({ where: { id: inv.id } }))!;
    const expectedDisc2 = Math.min(g3.totalCents, g3.discountCents + 500);
    check(`discount clamped to gross (${expectedDisc2})`, g4.discountCents === expectedDisc2);
    const creditRowsAfterC = await db.studentCredit.count({ where: { schoolId: SCHOOL, studentId: S } });
    check("excess banked as prepaid credit", g4.paidCents === g4.totalCents - g4.discountCents && creditRowsAfterC > creditRowsBefore, `paid=${g4.paidCents} balance=${g4.totalCents - g4.discountCents} credits+${creditRowsAfterC - creditRowsBefore}`);
    check("status stays PAID", g4.status === "PAID");

    // ── D. daily-service recalc engine ───────────────────────────
    console.log("\nD. DAILY_SERVICE profile recalc");
    const dprof = await api(`/api/school/${SCHOOL}/ops/discounts`, { action: "save-profile", name: "AUDIT Daily 50%", category: "DAILY_SERVICE", method: "PERCENT", value: 50, serviceIds: "*" });
    check("daily profile created", dprof.status === 200 && !!dprof.json.profile?.id);
    const dpid = dprof.json.profile?.id as string;
    const dapp = await api(`/api/school/${SCHOOL}/ops/discounts`, { action: "apply", profileId: dpid, studentId: S });
    check("daily apply → recalc ok", dapp.status === 200);
    const svc = await db.dailyService.findMany({ where: { schoolId: SCHOOL, active: true }, include: { classRates: true } });
    const enrollRow = await db.enrollment.findFirst({ where: { studentId: S, status: "ACTIVE" } });
    const rows = await db.dailyServiceEnrollment.findMany({ where: { studentId: S, active: true } });
    let overridesOk = 0, nonTransport = 0;
    for (const s of svc) {
      const base = s.classRates.find((r) => r.classroomId === enrollRow?.classroomId)?.priceCents ?? s.priceCents;
      if (s.category !== "TRANSPORT") nonTransport++;
      const row = rows.find((r) => r.serviceId === s.id);
      const expect = Math.max(0, Math.round(base * 0.5));
      if (s.category !== "TRANSPORT" && row && row.priceCentsOverride === expect) overridesOk++;
    }
    check(`recalc wrote 50% overrides on priced services (${overridesOk}/${nonTransport})`, overridesOk === nonTransport && nonTransport > 0, `rows=${rows.length}`);
    const rev = await api(`/api/school/${SCHOOL}/ops/discounts`, { action: "revoke", applicationId: dapp.json.application.id });
    check("revoke ok", rev.status === 200);
    const rowsAfter = await db.dailyServiceEnrollment.findMany({ where: { studentId: S, active: true } });
    check("revoke reverts overrides to standard rate (CI3 parity: enrolment persists, subsidy stops)", rowsAfter.every((r) => r.priceCentsOverride === null));

    // ── cleanup: restore exact pre-test state ────────────────────
    console.log("\ncleanup");
    const apps = await db.discountApplication.findMany({ where: { OR: [{ profileId: pid }, { profileId: dpid }] } });
    await db.discountApplication.deleteMany({ where: { OR: [{ profileId: pid }, { profileId: dpid }] } });
    await db.discountRule.deleteMany({ where: { profileId: { in: [pid, dpid] } } });
    await db.discountProfile.deleteMany({ where: { id: { in: [pid, dpid] } } });
    // invoice: remove audit item, restore totals/discount/paid/status
    const auditItems = await db.invoiceItem.findMany({ where: { invoiceId: inv.id, name: "AUDIT ITEM W82" } });
    await db.invoiceItem.deleteMany({ where: { id: { in: auditItems.map((i) => i.id) } } });
    await db.invoice.update({
      where: { id: inv.id },
      data: {
        totalCents: snap.totalCents, discountCents: snap.discountCents, discountReason: snap.discountReason,
        paidCents: snap.paidCents, status: snap.status,
      },
    });
    // credits created by the test
    await db.studentCredit.deleteMany({ where: { schoolId: SCHOOL, studentId: S, note: { contains: "Audit" } } });
    // daily enrolments: restore pre-test rows, remove rows created by recalc
    const beforeIds = new Set(enrollRowsBefore.map((r) => r.id));
    const rowsNow = await db.dailyServiceEnrollment.findMany({ where: { studentId: S } });
    for (const r of rowsNow) {
      if (beforeIds.has(r.id)) continue;
      await db.dailyServiceEnrollment.delete({ where: { id: r.id } });
    }
    for (const b of enrollRowsBefore) {
      await db.dailyServiceEnrollment.update({ where: { id: b.id }, data: { priceCentsOverride: b.priceCentsOverride, active: b.active } });
    }
    // daily-fee audit rows written by the recalc engine during the test
    const feeAuditNow = await db.dailyFeeAudit.findMany({ where: { schoolId: SCHOOL }, orderBy: { id: "desc" } });
    const extra = feeAuditNow.length - feeAuditBefore;
    if (extra > 0) await db.dailyFeeAudit.deleteMany({ where: { id: { in: feeAuditNow.slice(0, extra).map((r) => r.id) } } });
    console.log(`  removed ${apps.length} application(s), 2 profiles, ${auditItems.length} audit item(s), ${extra} recalc audit row(s)`);

    // verify restoration
    const final = (await db.invoice.findUnique({ where: { id: inv.id } }))!;
    const restored = final.totalCents === snap.totalCents && final.discountCents === snap.discountCents && final.paidCents === snap.paidCents && final.status === snap.status;
    check("invoice restored to pre-test state", restored, JSON.stringify({ total: final.totalCents, disc: final.discountCents, paid: final.paidCents, st: final.status }));
    const creditsFinal = await db.studentCredit.count({ where: { schoolId: SCHOOL, studentId: S } });
    check("credit ledger restored", creditsFinal === creditRowsBefore);
  } finally {
    await db.$disconnect();
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail > 0) process.exitCode = 1;
}

main();
