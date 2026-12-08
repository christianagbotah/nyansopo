/* Public learner statement — wave 105.
   /statement/{token} — a shareable, no-login STATEMENT OF ACCOUNT for one
   learner: every invoice of the current term with its payments and the
   running balance, aggregated. Where the per-invoice page shows ONE bill,
   this is what a guardian actually needs when the term has several
   (tuition + transport + tuck). The unguessable statementToken (per-learner,
   64-bit, get-or-created only when the school first shares the link, rotate
   to revoke) acts as the access token; the page is rate-limited and reveals
   nothing beyond what a printed statement would. */
import { db as prisma } from "@/lib/db";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import Link from "next/link";
import { PublicShareBar } from "@/components/public-share-bar";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const STATUS_STYLES: Record<string, string> = {
  PAID: "bg-emerald-100 text-emerald-800",
  PARTIAL: "bg-amber-100 text-amber-800",
  UNPAID: "bg-neutral-200 text-neutral-700",
  OVERDUE: "bg-red-100 text-red-800",
};
const statusLabel = (s: string, bal: number) =>
  bal <= 0 ? "SETTLED" : s === "OVERDUE" ? "OVERDUE" : s === "PARTIAL" ? "PART PAYMENT" : "AWAITING PAYMENT";

const cedis = (c: number) => `₵ ${(c / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default async function PublicStatementPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  /* a guardian opens this a handful of times; a crawler hammering token
     guesses gets throttled */
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
  if (!rateLimit(`statement:${ip}`, 30, 60_000).ok) {
    return (
      <div className="min-h-screen grid place-items-center bg-secondary/40 px-6" style={{ fontFamily: "system-ui, -apple-system, sans-serif" }}>
        <div className="max-w-sm text-center rounded-2xl bg-white shadow-xl px-6 py-8">
          <div className="text-4xl" aria-hidden>⏳</div>
          <p className="mt-3 font-semibold">Too many requests</p>
          <p className="mt-1 text-sm text-neutral-500">Please wait a minute and open the statement link again.</p>
        </div>
      </div>
    );
  }
  if (!/^[a-f0-9]{16,40}$/.test(token)) notFound();

  const student = await prisma.student.findUnique({
    where: { statementToken: token },
    select: {
      id: true, firstName: true, lastName: true, otherNames: true, nyansapoIndex: true, guardianName: true,
      enrollments: { where: { status: "ACTIVE" }, select: { school: { select: { id: true, name: true, town: true, region: true, phone: true } } }, take: 1 },
    },
  });
  const school = student?.enrollments[0]?.school ?? null;
  if (!student || !school) notFound();

  /* the current term only — statements are per-term (guardians settle one
     term at a time; historic terms stay at the office) */
  const term = await prisma.term.findFirst({
    where: { isCurrent: true, academicYear: { schoolId: school.id } },
    select: { id: true, name: true, academicYear: { select: { name: true } } },
  });

  const invoices = term
    ? await prisma.invoice.findMany({
        where: { studentId: student.id, termId: term.id, status: { not: "WRITTEN_OFF" } },
        orderBy: { createdAt: "asc" },
        select: { id: true, invoiceNo: true, classroomName: true, status: true, totalCents: true, discountCents: true, paidCents: true, items: { select: { name: true, amountCents: true } } },
      })
    : [];
  const payments = term
    ? await prisma.payment.findMany({
        where: { schoolId: school.id, studentId: student.id, voided: false, invoice: { termId: term.id } },
        orderBy: { paidAt: "asc" },
        select: { receiptNo: true, amountCents: true, method: true, paidAt: true, invoiceId: true },
      })
    : [];

  const fullName = [student.lastName, student.firstName, student.otherNames].filter(Boolean).join(" ");
  const invoiceNoOf = (invoiceId: string | null) => invoices.find((i) => i.id === invoiceId)?.invoiceNo ?? "";

  const totalBilled = invoices.reduce((a, i) => a + i.totalCents, 0);
  const totalDiscount = invoices.reduce((a, i) => a + i.discountCents, 0);
  const net = totalBilled - totalDiscount;
  const totalPaid = payments.reduce((a, p) => a + p.amountCents, 0);
  const balance = Math.max(0, net - totalPaid);
  const settled = balance <= 0;

  /* print discipline mirrors the per-invoice page: the action bar and footer
     vanish on paper, the card flattens to a clean A4 sheet */
  const printCss = `@media print {
    .no-print { display: none !important; }
    body { background: #fff !important; }
    .print-flat { box-shadow: none !important; border-radius: 0 !important; }
  }`;

  return (
    <div className="min-h-screen bg-secondary/40 py-6 px-3 sm:py-10 print-flat-page" style={{ fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <style dangerouslySetInnerHTML={{ __html: printCss }} />
      <div className="max-w-2xl mx-auto bg-white text-neutral-900 rounded-2xl shadow-xl overflow-hidden print-flat">
        {/* letterhead */}
        <div className="px-6 sm:px-8 pt-7 pb-5 border-b-2 border-neutral-800 print:px-2 print:pt-3 print:pb-2">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xl font-extrabold uppercase tracking-tight leading-tight">{school.name}</div>
              <div className="text-[11px] text-neutral-500 mt-0.5">
                {[school.town, school.region].filter(Boolean).join(", ")}{school.phone ? ` · ${school.phone}` : ""}
              </div>
            </div>
            <span className={`shrink-0 rounded-full px-3 py-1 text-[10px] font-bold tracking-widest ${settled ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
              {settled ? "FULLY SETTLED" : "STATEMENT"}
            </span>
          </div>
          <div className="mt-4 inline-block border-2 border-neutral-800 px-4 py-0.5 font-bold tracking-[0.18em] text-[12px] uppercase">
            Statement of Account{term ? ` — ${term.name} · ${term.academicYear.name}` : ""}
          </div>
        </div>

        <div className="px-6 sm:px-8 py-5 space-y-5 print:px-2 print:py-3 print:space-y-3">
          {/* meta */}
          <div className="grid grid-cols-2 gap-y-2 text-[13px]">
            <div className="col-span-2"><span className="text-neutral-500">Learner: </span><b className="uppercase">{fullName}</b></div>
            <div><span className="text-neutral-500">Learner ID: </span><b className="font-mono">{student.nyansapoIndex}</b></div>
            <div><span className="text-neutral-500">Guardian: </span><b>{student.guardianName || "—"}</b></div>
            {invoices[0]?.classroomName && <div className="col-span-2"><span className="text-neutral-500">Class: </span><b>{invoices[0].classroomName}</b></div>}
          </div>

          {/* per-invoice lines */}
          {invoices.length > 0 ? (
            <table className="w-full text-[13px] border border-neutral-300">
              <thead>
                <tr className="bg-neutral-800 text-white text-left text-[10px] uppercase tracking-wider">
                  <th className="px-3 py-2 font-semibold">Invoice</th>
                  <th className="px-3 py-2 font-semibold text-right">Billed</th>
                  <th className="px-3 py-2 font-semibold text-right">Paid</th>
                  <th className="px-3 py-2 font-semibold text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => {
                  const b = Math.max(0, inv.totalCents - inv.discountCents - inv.paidCents);
                  return (
                    <tr key={inv.id} className="border-t border-neutral-200">
                      <td className="px-3 py-2">
                        <span className="font-mono text-[11px]">{inv.invoiceNo}</span>
                        <span className={`ml-2 rounded-full px-2 py-px text-[9px] font-bold tracking-wider ${STATUS_STYLES[inv.status] ?? "bg-neutral-100"}`}>
                          {statusLabel(inv.status, b)}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{cedis(inv.totalCents - inv.discountCents)}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-emerald-700">{cedis(Math.min(inv.paidCents, inv.totalCents - inv.discountCents))}</td>
                      <td className={`px-3 py-2 text-right tabular-nums font-semibold ${b > 0 ? "text-neutral-900" : "text-emerald-700"}`}>{cedis(b)}</td>
                    </tr>
                  );
                })}
                <tr className="border-t-2 border-neutral-400 font-bold bg-neutral-50">
                  <td className="px-3 py-2">Total balance</td>
                  <td className="px-3 py-2 text-right tabular-nums" colSpan={2}>{settled ? "medaase!" : ""}</td>
                  <td className={`px-3 py-2 text-right tabular-nums ${settled ? "text-emerald-700" : ""}`}>{cedis(balance)}</td>
                </tr>
              </tbody>
            </table>
          ) : (
            <div className="rounded-xl border border-dashed border-neutral-300 px-5 py-6 text-center text-[13px] text-neutral-500">
              No invoices have been issued for {term ? <b>{term.name}</b> : "the current term"} yet — this statement will fill in as the school bills.
            </div>
          )}

          {/* payments */}
          {payments.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 mb-1.5">Payments received — {term?.name ?? "term"}</div>
              <div>
                {payments.map((p, i) => (
                  <div key={`${p.receiptNo}-${i}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-1.5 border-t border-neutral-100">
                    <span className="font-mono text-[11px] text-neutral-500">{p.receiptNo}</span>
                    {invoiceNoOf(p.invoiceId) && <span className="font-mono text-[10.5px] text-neutral-400">{invoiceNoOf(p.invoiceId)}</span>}
                    <span className="text-[12.5px] text-neutral-600">{new Date(p.paidAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</span>
                    <span className="text-[12.5px] text-neutral-600">{p.method.replace("MOMO_", "MoMo ").replace("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}</span>
                    <span className="ml-auto tabular-nums text-[12.5px] font-semibold text-emerald-700">{cedis(p.amountCents)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* balance */}
          <div className={`rounded-xl px-5 py-4 flex items-center justify-between ${settled ? "bg-emerald-50 border border-emerald-200" : "bg-neutral-900 text-white"}`}>
            <div>
              <div className={`text-[10px] uppercase tracking-widest ${settled ? "text-emerald-700" : "text-white/60"}`}>{settled ? "Fully settled — medaase!" : "Outstanding balance"}</div>
              <div className="text-[11px] mt-0.5 opacity-70">Paid to date: {cedis(totalPaid)} of {cedis(net)}</div>
            </div>
            <div className="text-2xl font-black tabular-nums">{cedis(balance)}</div>
          </div>

          {/* how to pay */}
          {!settled && (
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-5 py-4 text-[12.5px] space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">How to pay</div>
              <p>Send via <b>MoMo</b> to the school&apos;s merchant line, then text the transaction ID to the front desk — a stamped receipt is issued the same day.</p>
              {school.phone && <p>School line: <b>{school.phone}</b> (reference: {student.firstName}&apos;s learner ID {student.nyansapoIndex})</p>}
              <p className="text-neutral-500 text-[11.5px]">Instalment plans are available — speak with the bursar&apos;s office.</p>
            </div>
          )}

          <div className="text-[10.5px] text-neutral-400 text-center pb-1">
            Statement generated by Nyansapo — The Wisdom Knot Cloud · For questions quote learner ID <span className="font-mono">{student.nyansapoIndex}</span>
          </div>
        </div>
      </div>
      <PublicShareBar
        schoolName={school.name}
        studentName={fullName}
        invoiceNo={invoices.length === 1 ? invoices[0].invoiceNo : `${invoices.length} invoices`}
        balanceLabel={cedis(balance)}
        settled={settled}
      />
      <div className="no-print max-w-2xl mx-auto mt-4 text-center">
        <Link href="/" className="text-xs text-neutral-500 hover:text-neutral-800 underline underline-offset-2">Powered by Nyansapo — school management for Ghana</Link>
      </div>
    </div>
  );
}
