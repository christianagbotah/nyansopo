// ── E2E: platform money ledger (wave 115) ──────────────────────────────────
// Drives the REAL API end-to-end: throwaway tenant signup → 12 students →
// platform invoice (NSP) at plan rate × students → MoMo payment that
// settles the invoice AND activates the tenant (control row + the tenant
// DB's own subscription row, which is what the banner/402 enforcement read)
// → console financial summary. Cleanup is a separate script (scripts/
// e2e-platform-ledger-cleanup.ts) so this probe stays re-runnable.
// usage: bun scripts/e2e-platform-ledger.ts
import { PrismaClient } from "@prisma/client";

const BASE = "http://localhost:3000";
const SCHOOL = "Ledger E2E Academy";
const EMAIL = "e2e.ledger@nyansapo-test.gh";
const PASS = "LedgerE2e!2026";

let pass = 0, fail = 0;
function check(label: string, cond: boolean, detail = "") {
  if (cond) { pass++; console.log(`  PASS  ${label}`); }
  else { fail++; console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ""}`); }
}

const jar: string[] = [];
async function call(method: string, path: string, body?: any, useJar = true) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(useJar && jar.length ? { cookie: jar.join("; ") } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const [pair] = c.split(";");
    const name = pair.split("=")[0];
    const idx = jar.findIndex((j) => j.startsWith(name + "="));
    if (idx >= 0) jar[idx] = pair; else jar.push(pair);
  }
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* non-JSON error body */ }
  return { status: res.status, json, text };
}

async function main() {
  // 1. plan catalogue
  const plans = await call("GET", "/api/public/plans", undefined, false);
  const starter = plans.json?.plans?.find((p: any) => p.code === "starter");
  check("plans reachable", plans.status === 200 && !!starter, `starter=${starter?.id?.slice(-6)}`);

  // 2. onboard throwaway tenant
  jar.length = 0;
  const ob = await call("POST", "/api/onboard", {
    schoolName: SCHOOL, fullName: "Kwame Ledger", email: EMAIL, password: PASS,
    phone: "0244000111", town: "Kumasi", region: "Ashanti", planId: starter.id,
  });
  check("onboard provisions tenant", ob.status === 200, `status=${ob.status} ${ob.text.slice(0, 120)}`);
  if (ob.status !== 200) { console.log(ob.text.slice(0, 400)); return; }
  const dbName: string = ob.json?.tenant?.dbName ?? "nyansapo_t_ledgere2eacademy";
  console.log(`      dbName=${dbName}`);

  // 3. give the school 12 active students
  const tdb = new PrismaClient({ datasources: { db: { url: `postgresql://nyansapo@127.0.0.1:5433/${dbName}` } } });
  const school = await tdb.school.findFirst();
  if (!school) { console.log("tenant school missing"); return; }
  const classroom = await tdb.classroom.create({ data: { schoolId: school.id, name: "B6 Ledger", gradeLevel: "B6" } });
  for (let i = 1; i <= 12; i++) {
    const st = await tdb.student.create({
      data: {
        nyansapoIndex: `NY-E2E-${String(i).padStart(6, "0")}`, firstName: "Ama", lastName: `Test${i}`,
        gender: i % 2 ? "F" : "M", guardianName: "Guardian", guardianPhone: "0244000111",
      },
    });
    await tdb.enrollment.create({ data: { studentId: st.id, classroomId: classroom.id, schoolId: school.id, admissionDate: new Date() } });
  }
  const activeStudents = await tdb.enrollment.count({ where: { schoolId: school.id, status: "ACTIVE" } });
  check("12 active students", activeStudents === 12, `count=${activeStudents}`);

  // 4. platform operator session
  jar.length = 0;
  const login = await call("POST", "/api/auth", { email: "lightworld@nyansapoadmin.lightworldtech.com", password: "nyansapo" });
  check("platform admin login", login.status === 200, `status=${login.status}`);

  // 5. console GET shape (ledger + fin + auto-sweep present)
  const con0 = await call("GET", "/api/platform/tenants");
  check("console GET 200", con0.status === 200);
  check("ledger arrays present", Array.isArray(con0.json?.invoices) && !!con0.json?.fin && Array.isArray(con0.json?.channels));
  check("sweep ran on load", typeof con0.json?.swept === "number");
  const tenant = con0.json.tenants.find((t: any) => t.dbName === dbName);
  check("tenant row visible", !!tenant, `status=${tenant?.status}`);
  check("tenant TRIALING", tenant?.status === "TRIALING");
  if (!tenant) return;

  // 6. raise the invoice
  const inv = await call("POST", "/api/platform/tenants", { action: "tenant.invoice", tenantId: tenant.id });
  check("invoice created", inv.status === 200 && inv.json?.invoice?.status === "SENT", inv.text.slice(0, 140));
  const invoice = inv.json?.invoice ?? {};
  const expectCents = starter.pricePerStudentPerTermCents * 12;
  check("invoice NSP-numbered", /^NSP-\d{4}-\d{6}$/.test(invoice.number ?? ""), invoice.number);
  check("invoice amount = plan × 12", invoice.amountCents === expectCents, `${invoice.amountCents} (want ${expectCents})`);
  check("invoice term labelled", !!invoice.termLabel, invoice.termLabel);
  if (!invoice.id) return;

  // 7. duplicate refused
  const dup = await call("POST", "/api/platform/tenants", { action: "tenant.invoice", tenantId: tenant.id });
  check("duplicate invoice refused", dup.status === 400, `status=${dup.status} ${dup.text.slice(0, 90)}`);

  // 8. settle via MoMo — the money IS the switch
  const pay = await call("POST", "/api/platform/tenants", {
    action: "tenant.payment", invoiceId: invoice.id, channel: "MOMO", reference: "MOMO-E2E-77451",
  });
  check("payment settles invoice", pay.status === 200 && pay.json?.invoice?.status === "PAID", pay.text.slice(0, 140));
  check("payment recorded with channel+ref", pay.json?.payment?.channel === "MOMO" && pay.json?.payment?.reference === "MOMO-E2E-77451");
  check("tenant auto-ACTIVATED", pay.json?.tenantStatus === "ACTIVE");
  const periodEnd = pay.json?.periodEnd ? new Date(pay.json.periodEnd) : null;
  check("period end ~120d out", !!periodEnd && Math.abs(periodEnd.getTime() - Date.now() - 120 * 864e5) < 3 * 864e5, periodEnd?.toISOString());

  // 9. console reflects the money
  const con1 = await call("GET", "/api/platform/tenants");
  const t1 = con1.json.tenants.find((t: any) => t.dbName === dbName);
  check("tenant ACTIVE on console", t1?.status === "ACTIVE");
  check("fin.collected includes payment", (con1.json.fin.collectedTermCents ?? 0) >= expectCents, `collected=${con1.json.fin.collectedTermCents}`);
  check("ledger lists PAID invoice", con1.json.invoices.some((i: any) => i.number === invoice.number && i.status === "PAID" && i.payments.length === 1));
  check("no open invoice left for tenant", !con1.json.invoices.some((i: any) => i.tenantId === tenant.id && i.status === "SENT"));

  // 10. double-settle refused
  const dbl = await call("POST", "/api/platform/tenants", { action: "tenant.payment", invoiceId: invoice.id, channel: "MOMO" });
  check("double-settle refused", dbl.status === 400, `status=${dbl.status}`);

  // 11. tenant-DB subscription mirrored (banner + 402 read this)
  const sub = await tdb.saasSubscription.findFirst();
  check("tenant-DB sub ACTIVE", sub?.status === "ACTIVE");
  check("tenant-DB sub period moved", !!sub?.currentPeriodEnd && new Date(sub.currentPeriodEnd).getTime() > Date.now() + 100 * 864e5);
  check("tenant-DB sub note carries payment", /Paid via MOMO/.test(sub?.note ?? ""), sub?.note);

  await tdb.$disconnect();
  console.log(fail === 0 ? `\nALL GREEN (${pass} checks) — run scripts/e2e-platform-ledger-cleanup.ts to remove the test tenant` : `\n${fail} FAILURES of ${pass + fail}`);
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error("E2E crashed:", e); process.exit(1); });
