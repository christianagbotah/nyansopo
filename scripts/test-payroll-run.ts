/* Payroll run functional test — wave 3.
   create-run → payslip math (SSNIT/PAYE) → approve guard → approve →
   pay (ledger Dr 5000/5010 = Cr PAYE/SSNIT/Bank) → guards → cleanup.
   Uses the x-user-id dev header (AUTH_TRUST_HEADER=1) — one login free.
   Run: DATABASE_URL=postgresql://… bun scripts/test-payroll-run.ts */
process.env.DATABASE_URL = process.env.DATABASE_URL?.startsWith("postgres")
  ? process.env.DATABASE_URL
  : "postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public";
import { PrismaClient } from "@prisma/client";
import { calcPayslip, type StatutoryRates } from "../src/lib/payroll";

const db = new PrismaClient();
const BASE = "http://localhost:3000";
const PERIOD = "2027-02"; // future synthetic period — never collides with real 2026 runs
let pass = 0, fail = 0;
const check = (label: string, cond: boolean, extra = "") => {
  if (cond) { pass++; console.log(`  ✔ ${label}`); }
  else { fail++; console.log(`  ✘ ${label} ${extra}`); }
};

/** mirror of ops/payroll loadRates: school-specific statutory rates from OpsSetting */
async function loadRates(schoolId: string): Promise<StatutoryRates> {
  const rows = await db.opsSetting.findMany({ where: { schoolId, key: { in: ["SSNIT_TIER1_EMPLOYEE", "SSNIT_TIER1_EMPLOYER", "SSNIT_TIER2", "GETFUND", "NHIL"] } } });
  const map = Object.fromEntries(rows.map((r) => [r.key, parseFloat(r.value)]));
  return {
    ssnitTier1Employee: (map.SSNIT_TIER1_EMPLOYEE ?? 5) / 100,
    ssnitTier1Employer: (map.SSNIT_TIER1_EMPLOYER ?? 13) / 100,
    ssnitTier2: (map.SSNIT_TIER2 ?? 5) / 100,
    getfund: (map.GETFUND ?? 2.5) / 100,
    nhil: (map.NHIL ?? 2.5) / 100,
  };
}

async function main() {
  const head = await db.user.findUnique({ where: { email: "head@nyansapo.gh" } });
  if (!head?.schoolId) throw new Error("head user missing");
  const HH = { "content-type": "application/json", "x-user-id": head.id };
  const schoolId = head.schoolId;
  let runId = "";

  // idempotent: sweep any orphaned QA run from an earlier (crashed) pass
  const orphans = await db.payrollRun.findMany({ where: { schoolId, period: PERIOD } });
  for (const o of orphans) {
    const e = await db.journalEntry.findFirst({ where: { schoolId, reference: `PAYROLL:${o.id}` } });
    if (e) {
      await db.journalEntryLine.deleteMany({ where: { entryId: e.id } });
      await db.journalEntry.delete({ where: { id: e.id } });
    }
    await db.payslip.deleteMany({ where: { payrollRunId: o.id } });
    await db.payrollRun.delete({ where: { id: o.id } });
  }
  if (orphans.length) console.log(`  (swept ${orphans.length} orphaned ${PERIOD} run(s))`);

  try {
    const staff = await db.staff.findMany({ where: { schoolId, active: true, salaryCents: { gt: 0 } } });
    check(`salaried active staff present (${staff.length})`, staff.length > 0);

    // ── 1. create-run ──
    let r = await fetch(`${BASE}/api/school/${schoolId}/ops/payroll`, { method: "POST", headers: HH, body: JSON.stringify({ action: "create-run", period: PERIOD }) });
    const created = await r.json();
    check("create-run 200", r.status === 200, JSON.stringify(created).slice(0, 120));
    if (r.status !== 200) throw new Error("create-run failed");
    runId = created.run.id;
    check("run DRAFT", created.run.status === "DRAFT");
    check(`run totals present (gross ${created.run.totalGrossCents})`, (created.run.totalGrossCents ?? 0) > 0);

    // duplicate period guard
    r = await fetch(`${BASE}/api/school/${schoolId}/ops/payroll`, { method: "POST", headers: HH, body: JSON.stringify({ action: "create-run", period: PERIOD }) });
    check("duplicate period → 400", r.status === 400);

    // ── 2. payslip math ──
    const slips = await db.payslip.findMany({ where: { payrollRunId: runId } });
    check(`payslips created for every salaried staff (${slips.length} = ${staff.length})`, slips.length === staff.length);
    const sample = slips[0];
    const st = staff.find((s) => s.id === sample.staffId)!;
    const rates = await loadRates(schoolId);
    const exp = calcPayslip(st.salaryCents, [], [], rates);
    check(`gross ${sample.grossCents} = calc ${exp.grossCents}`, sample.grossCents === exp.grossCents);
    check(`employee SSNIT ${sample.ssnitEmployeeCents} = calc ${exp.ssnitEmployeeCents}`, sample.ssnitEmployeeCents === exp.ssnitEmployeeCents);
    check(`PAYE ${sample.payeCents} = calc ${exp.payeCents}`, sample.payeCents === exp.payeCents);
    check(`net ${sample.netCents} = calc ${exp.netCents}`, sample.netCents === exp.netCents);
    const sumGross = slips.reduce((s, p) => s + p.grossCents, 0);
    const sumNet = slips.reduce((s, p) => s + p.netCents, 0);
    check(`run totalGross = Σ slips (${created.run.totalGrossCents})`, created.run.totalGrossCents === sumGross);
    check(`run totalNet = Σ slips (${created.run.totalNetCents})`, created.run.totalNetCents === sumNet);

    // ── 3. guards: pay before approve → 400 ──
    r = await fetch(`${BASE}/api/school/${schoolId}/ops/payroll`, { method: "POST", headers: HH, body: JSON.stringify({ action: "pay-run", runId }) });
    check("pay before approve → 400", r.status === 400);

    // ── 4. approve ──
    r = await fetch(`${BASE}/api/school/${schoolId}/ops/payroll`, { method: "POST", headers: HH, body: JSON.stringify({ action: "approve-run", runId }) });
    const approved = await r.json();
    check("approve-run → APPROVED", r.status === 200 && approved.run.status === "APPROVED");
    r = await fetch(`${BASE}/api/school/${schoolId}/ops/payroll`, { method: "POST", headers: HH, body: JSON.stringify({ action: "approve-run", runId }) });
    check("re-approve → 400 (not a draft)", r.status === 400);
    r = await fetch(`${BASE}/api/school/${schoolId}/ops/payroll`, { method: "POST", headers: HH, body: JSON.stringify({ action: "delete-run", runId }) });
    check("delete APPROVED run → 400", r.status === 400);

    // ── 5. pay + ledger ──
    r = await fetch(`${BASE}/api/school/${schoolId}/ops/payroll`, { method: "POST", headers: HH, body: JSON.stringify({ action: "pay-run", runId, paymentReference: "QA3-WAVE-TEST", paymentDate: "2027-02-28" }) });
    const paid = await r.json();
    check("pay-run → PAID + audit note", r.status === 200 && paid.run.status === "PAID" && paid.audit?.paymentReference === "QA3-WAVE-TEST", JSON.stringify(paid).slice(0, 120));
    const paidSlips = await db.payslip.findMany({ where: { payrollRunId: runId, status: "PAID" } });
    check(`every payslip PAID (${paidSlips.length})`, paidSlips.length === slips.length);

    const entry = await db.journalEntry.findFirst({ where: { schoolId, reference: `PAYROLL:${runId}` }, include: { lines: true } });
    check("ledger entry posted (PAYROLL:<id>)", !!entry);
    if (entry) {
      const dr = entry.lines.reduce((s, l) => s + l.debitCents, 0);
      const cr = entry.lines.reduce((s, l) => s + l.creditCents, 0);
      check(`ledger balanced Dr ${dr} = Cr ${cr}`, dr === cr && dr > 0);
      check("gross debited as salaries expense", entry.lines.some((l) => l.debitCents === sumGross));
      const sumSsnitEmp = slips.reduce((s, p) => s + p.ssnitEmployeeCents, 0);
      const sumPaye = slips.reduce((s, p) => s + p.payeCents, 0);
      const sumNet2 = slips.reduce((s, p) => s + p.netCents, 0);
      check("PAYE payable credited", entry.lines.some((l) => l.creditCents === sumPaye));
      check("employee SSNIT payable credited", entry.lines.some((l) => l.creditCents === sumSsnitEmp));
      check("bank credited with net", entry.lines.some((l) => l.creditCents === sumNet2));
    }

    // re-pay guard
    r = await fetch(`${BASE}/api/school/${schoolId}/ops/payroll`, { method: "POST", headers: HH, body: JSON.stringify({ action: "pay-run", runId }) });
    check("re-pay → 400", r.status === 400);
  } finally {
    // ── cleanup (db-level: PAID runs are not API-deletable by design) ──
    if (runId) {
      const entry = await db.journalEntry.findFirst({ where: { schoolId, reference: `PAYROLL:${runId}` } });
      if (entry) {
        await db.journalEntryLine.deleteMany({ where: { entryId: entry.id } });
        await db.journalEntry.delete({ where: { id: entry.id } });
      }
      await db.payslip.deleteMany({ where: { payrollRunId: runId } });
      await db.payrollRun.delete({ where: { id: runId } });
      const leftover = await db.payrollRun.findFirst({ where: { schoolId, period: PERIOD } });
      check("cleanup: run + slips + ledger removed", !leftover);
    }
  }

  console.log(`\n═══ PAYROLL TEST: ${pass} passed · ${fail} failed ═══`);
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error("FATAL", e); process.exit(1); });
