"use client";
/* Wave 79 — STRICT legacy CI3 (iEduPro/CodeIgniter 3) print templates.
   Pixel-faithful ports of the school's old system views, verbatim CSS:
   · LegacyTerminalReportSheet ← views/backend/admin/terminal_report_print.php
     (Times New Roman report card, TERMINAL REPORT CARD, 30/70 scores,
      WAEC A1–F9 grade bands, summary grid, remark boxes, signatures)
   · LegacyReceiptDocument     ← views/backend/admin/receipt.php
     (Courier New 80mm counter receipt, OFFICIAL RECEIPT badge, S/N·ITEM·AMOUNT
      table, AMOUNT PAID, balance/credit, cashier signature, watermarks)
   · LegacyBillsPortrait       ← views/backend/admin/creche_bill.php
     (A5 148×210mm terminal bills, gradient sections, red TOTAL AMOUNT DUE,
      60% settlement footer note, 3-per-screen pagination + arrow-key nav)
   · LegacyBillsLandscape      ← views/backend/admin/creche_bill_landscape.php
     (A5 landscape two-column arrears/next-term grid, 2-per-screen pagination)
   Wave 80:
   · LegacyTabulationSheet     ← views/backend/admin/tabulation_sheet_print_view.php
     + tabulation_sheet_raw_score_print_view.php
     (the exams officer's class broadsheet: black rounded EXAM TABULATION
      SHEET badge, logo | centre | hr header row, students × subjects
      bordered matrix, uppercase ≤4-char subject heads, bold TOTAL /
      RAW SCORE + AGGREGATE columns, position in class, 13px popup body,
      A4-landscape print)
   Wave 81:
   · LegacyIdCard / LegacyIdCardsSheet ← views/backend/admin/print_id.php
     + print_bulk_id.php (225px card holder with notch tabs, logo header,
      90px circular portrait with the 4-colour groove border, black +
      magenta curved bands, ID#/Name/Parent/Class/Contact table, barcode
      with checkerboard backdrop, bulk = 6 × 200px cells per row)
   CSS is scoped under .ci3-doc (the PHP files' `body` selectors) — everything
   else (gradients, mm sizing, print B&W conversion, @page sizes) is verbatim. */
import { useEffect, useMemo, useRef } from "react";
import type { SheetData } from "@/components/report-sheets";
import type { ReceiptData } from "@/components/receipts";

/* PHP number_format(x, 2) — thousands separators, 2 decimals */
const phpNum = (cents: number) => (cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/* PHP date('d M, Y') */
const phpDate = (d: Date) =>
  `${String(d.getDate()).padStart(2, "0")} ${d.toLocaleString("en-US", { month: "short" })}, ${d.getFullYear()}`;
/* PHP date('M j, Y g:i A') */
const phpDateTime = (iso: string) => {
  const d = new Date(iso);
  const h = d.getHours() % 12 || 12;
  return `${d.toLocaleString("en-US", { month: "short" })} ${d.getDate()}, ${d.getFullYear()} ${h}:${String(d.getMinutes()).padStart(2, "0")} ${d.getHours() < 12 ? "AM" : "PM"}`;
};

/* ════════════════════════════════════════════════════════════════════════
   1. TERMINAL REPORT — terminal_report_print.php (exam end-of-term sheet)
   ════════════════════════════════════════════════════════════════════════ */

/* PHP getGrade() — WAEC-style bands, verbatim */
function legacyGrade(score: number): string {
  if (score >= 80) return "A1";
  if (score >= 70) return "B2";
  if (score >= 65) return "B3";
  if (score >= 60) return "C4";
  if (score >= 55) return "C5";
  if (score >= 50) return "C6";
  if (score >= 45) return "D7";
  if (score >= 40) return "E8";
  return "F9";
}
/* PHP getGradeClass() — verbatim color mapping */
function legacyGradeClass(grade: string): string {
  if (grade === "A1") return "grade-a1";
  if (["B2", "B3"].includes(grade)) return "grade-b";
  if (["C4", "C5", "C6"].includes(grade)) return "grade-c";
  if (["D7", "E8"].includes(grade)) return "grade-d";
  return "grade-f";
}
/* PHP subject remark bands — verbatim */
function legacyRemark(total: number): string {
  if (total >= 75) return "Excellent";
  if (total >= 60) return "Very Good";
  if (total >= 50) return "Good";
  if (total >= 40) return "Pass";
  return "Fail";
}

export function LegacyTerminalReportSheet({ d }: { d: SheetData }) {
  const scored = d.results.filter((r) => typeof r.total === "number");
  const totalScore = scored.reduce((s, r) => s + r.total, 0);
  const average = scored.length ? totalScore / scored.length : 0;
  return (
    <div className="ci3-doc ci3-report print-sheet break-inside-avoid">
      {/* verbatim <style> from terminal_report_print.php, scoped .ci3-doc → body */}
      <style>{`
.ci3-report { font-family: 'Times New Roman', serif; font-size: 12pt; margin: 20px; background: white; color: #000; }
.ci3-report .report-container { max-width: 210mm; margin: 0 auto; background: white; padding: 20px; border: 2px solid #000; }
.ci3-report .header { text-align: center; border-bottom: 3px double #000; padding-bottom: 10px; margin-bottom: 15px; }
.ci3-report .school-name { font-size: 20pt; font-weight: bold; text-transform: uppercase; margin-bottom: 5px; }
.ci3-report .school-info { font-size: 10pt; margin-bottom: 3px; }
.ci3-report .report-title { font-size: 14pt; font-weight: bold; margin-top: 10px; text-decoration: underline; }
.ci3-report .student-info { margin: 15px 0; border: 1px solid #000; padding: 10px; }
.ci3-report .info-row { display: flex; margin-bottom: 5px; }
.ci3-report .info-label { font-weight: bold; width: 150px; }
.ci3-report .info-value { flex: 1; border-bottom: 1px dotted #000; }
.ci3-report .scores-table { width: 100%; border-collapse: collapse; margin: 15px 0; }
.ci3-report .scores-table th, .ci3-report .scores-table td { border: 1px solid #000; padding: 5px; text-align: center; }
.ci3-report .scores-table th { background: #f0f0f0; font-weight: bold; font-size: 10pt; }
.ci3-report .scores-table td { font-size: 11pt; }
.ci3-report .subject-name { text-align: left !important; padding-left: 10px !important; }
.ci3-report .grade-a1 { background: #d4edda; } .ci3-report .grade-b { background: #d1ecf1; }
.ci3-report .grade-c { background: #fff3cd; } .ci3-report .grade-d { background: #f8d7da; }
.ci3-report .grade-f { background: #f5c6cb; }
.ci3-report .summary-section { margin: 15px 0; border: 1px solid #000; padding: 10px; }
.ci3-report .summary-title { font-weight: bold; text-decoration: underline; margin-bottom: 10px; }
.ci3-report .summary-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.ci3-report .remarks-section { margin: 15px 0; }
.ci3-report .remark-box { border: 1px solid #000; padding: 10px; margin-bottom: 10px; min-height: 60px; }
.ci3-report .remark-title { font-weight: bold; margin-bottom: 5px; }
.ci3-report .signature-section { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 20px; }
.ci3-report .signature-box { text-align: center; }
.ci3-report .signature-line { border-top: 1px solid #000; margin-top: 40px; padding-top: 5px; }
.ci3-report .footer { text-align: center; margin-top: 20px; padding-top: 10px; border-top: 2px solid #000; font-size: 10pt; font-style: italic; }
@media print { .ci3-report { @page { margin: 0.5cm; } margin: 0; } .ci3-report .no-print { display: none; } }
`}</style>

      <div className="report-container">
        {/* Header */}
        <div className="header">
          <div className="school-name">{d.school.name}</div>
          <div className="school-info">{[d.school.town, d.school.region].filter(Boolean).join(", ")}</div>
          <div className="school-info">{d.school.phone ? `Tel: ${d.school.phone}` : ""}</div>
          <div className="report-title">TERMINAL REPORT CARD</div>
          <div style={{ marginTop: 5 }}>Term: {d.termName}</div>
        </div>

        {/* Student Information */}
        <div className="student-info">
          <div className="info-row">
            <div className="info-label">Student Name:</div>
            <div className="info-value" style={{ textTransform: "uppercase" }}>{d.student.name}</div>
          </div>
          <div className="info-row">
            <div className="info-label">Class:</div>
            <div className="info-value">{d.student.classroom}</div>
          </div>
          <div className="info-row">
            <div className="info-label">Index Number:</div>
            <div className="info-value">{d.student.index ?? "N/A"}</div>
          </div>
          <div className="info-row">
            <div className="info-label">Date of Birth:</div>
            <div className="info-value">N/A</div>
          </div>
        </div>

        {/* Scores Table */}
        <table className="scores-table">
          <thead>
            <tr>
              <th rowSpan={2} style={{ width: "30%" }}>SUBJECT</th>
              <th colSpan={2}>SCORES</th>
              <th rowSpan={2} style={{ width: "12%" }}>TOTAL<br />(100)</th>
              <th rowSpan={2} style={{ width: "10%" }}>GRADE</th>
              <th rowSpan={2} style={{ width: "15%" }}>REMARK</th>
            </tr>
            <tr>
              <th style={{ width: "12%" }}>CLASS<br />SCORE<br />(30)</th>
              <th style={{ width: "12%" }}>EXAM<br />SCORE<br />(70)</th>
            </tr>
          </thead>
          <tbody>
            {d.results.map((r, i) => {
              const grade = legacyGrade(r.total);
              return (
                <tr key={i}>
                  <td className="subject-name">{r.subject}</td>
                  <td>{r.classScore == null ? "—" : r.classScore.toFixed(1)}</td>
                  <td>{r.examScore == null ? "—" : r.examScore.toFixed(1)}</td>
                  <td><strong>{r.total.toFixed(1)}</strong></td>
                  <td className={legacyGradeClass(grade)}><strong>{grade}</strong></td>
                  <td>{legacyRemark(r.total)}</td>
                </tr>
              );
            })}
            <tr style={{ background: "#e9ecef", fontWeight: "bold" }}>
              <td className="subject-name">TOTAL</td>
              <td colSpan={2}></td>
              <td>{totalScore.toFixed(1)}</td>
              <td colSpan={2}>AVERAGE: {average.toFixed(1)}</td>
            </tr>
          </tbody>
        </table>

        {/* Summary Section */}
        <div className="summary-section">
          <div className="summary-title">SUMMARY</div>
          <div className="summary-grid">
            <div>
              <strong>Total Score:</strong> {totalScore.toFixed(1)}<br />
              <strong>Average Score:</strong> {average.toFixed(1)}%<br />
              <strong>Position in Class:</strong> {d.position ? `${d.position} of ${d.classSize ?? "—"}` : "_____"}
            </div>
            <div>
              <strong>Attendance:</strong> {d.attendanceSummary ?? "—"}<br />
              <strong>Conduct:</strong> {d.conduct ?? "N/A"}<br />
              <strong>Attitude:</strong> {d.interest ?? "N/A"}
            </div>
          </div>
        </div>

        {/* Remarks */}
        <div className="remarks-section">
          <div className="remark-box">
            <div className="remark-title">CLASS TEACHER'S REMARK:</div>
            <div>{d.teacherRemark ?? ""}</div>
          </div>
          <div className="remark-box">
            <div className="remark-title">HEADMASTER'S REMARK:</div>
            <div>{d.headRemark ?? ""}</div>
          </div>
        </div>

        {/* Signatures */}
        <div className="signature-section">
          <div className="signature-box">
            <div className="signature-line">Class Teacher's Signature &amp; Date</div>
          </div>
          <div className="signature-box">
            <div className="signature-line">Headmaster's Signature &amp; Stamp</div>
          </div>
        </div>

        {/* Footer */}
        <div className="footer">
          <strong>GRADING SYSTEM:</strong> A1 (80-100) Excellent | B2 (70-79) Very Good | B3 (65-69) Good |{" "}
          C4-C6 (50-64) Credit | D7-E8 (40-49) Pass | F9 (0-39) Fail
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   2. OFFICIAL RECEIPT — receipt.php (Courier New, 80mm + A4/A5 print modes)
   ════════════════════════════════════════════════════════════════════════ */

export function LegacyReceiptDocument({ data, copy = "ORIGINAL" }: { data: ReceiptData; copy?: string }) {
  const s = data.school;
  const rows =
    data.type === "INVOICE_PAYMENT" && data.invoice ? data.invoice.items.map((it) => ({ label: it.name, amount: it.amount })) :
    data.type === "DAILY_SERVICES" && data.services ? data.services.map((x) => ({ label: `${x.name}${x.count > 1 ? ` ×${x.count}` : ""}`, amount: x.amount })) :
    data.type === "POS_SALE" && data.lines ? data.lines.map((l) => ({ label: `${l.item} ×${l.qty}`, amount: l.amount })) :
    data.type === "TRANSPORT_FARE" && data.transport ? [{ label: `${data.transport.route} fare`, amount: data.transport.fare }] : [];
  const discount = data.invoice?.discount ?? 0;
  const balance = data.invoice?.balance ?? 0;
  const totalPaid = rows.reduce((a, r) => a + r.amount, 0);
  return (
    <div className="ci3-doc ci3-receipt">
      {/* verbatim <style> from receipt.php, scoped .ci3-doc → body */}
      <style>{`
.ci3-receipt { font-family: 'Courier New', monospace; font-size: 12px; line-height: 1.3; color: #000; background: #f5f5f5; margin: 0; padding: 20px; display: flex; justify-content: center; align-items: center; min-height: 40vh; }
.ci3-receipt .page-wrapper { display: flex; flex-direction: column; align-items: center; width: 100%; }
.ci3-receipt .receipt-container { max-width: 80mm; margin: 0 auto; background: #fff; padding: 3mm; border: 1px solid #000; box-shadow: 0 4px 8px rgba(0,0,0,0.1); position: relative; }
.ci3-receipt .header { text-align: center; margin-bottom: 8px; border-bottom: 1px solid #000; padding-bottom: 5px; }
.ci3-receipt .logo { max-height: 35px; width: auto; margin-bottom: 3px; }
.ci3-receipt .school-name { font-size: 14px; font-weight: bold; margin-bottom: 2px; text-transform: uppercase; }
.ci3-receipt .school-contact { font-size: 9px; margin-bottom: 2px; }
.ci3-receipt .receipt-badge { background: #000; color: #fff; padding: 3px 10px; font-size: 10px; font-weight: bold; margin: 3px 0; display: inline-block; }
.ci3-receipt .receipt-info { margin: 5px 0; font-size: 10px; }
.ci3-receipt .info-row { display: flex; justify-content: space-between; margin-bottom: 1px; font-size: 10px; }
.ci3-receipt .items-table { width: 100%; border-collapse: collapse; margin: 5px 0; font-size: 9px; }
.ci3-receipt .items-table th { border-bottom: 1px solid #000; padding: 2px 1px; text-align: left; font-weight: bold; }
.ci3-receipt .items-table th.amount { text-align: right; }
.ci3-receipt .items-table td { padding: 1px; border-bottom: 1px dotted #ccc; }
.ci3-receipt .amount { text-align: right; font-weight: bold; }
.ci3-receipt .total-row { border-top: 1px solid #000; font-weight: bold; background: #f0f0f0; }
.ci3-receipt .discount-row { background: #e8f5e8; font-weight: bold; }
.ci3-receipt .footer { margin-top: 8px; border-top: 1px solid #000; padding-top: 5px; text-align: center; font-size: 9px; }
.ci3-receipt .signature-section { margin: 5px 0; font-size: 9px; }
.ci3-receipt .signature-line { border-bottom: 1px dotted #000; height: 15px; margin: 2px 0; }
.ci3-receipt .print-buttons { display: none; } /* app dialogs carry their own print chrome — the legacy popup buttons never show */
.ci3-receipt .btn { padding: 8px 15px; margin: 0 5px; border: none; cursor: pointer; font-size: 11px; border-radius: 3px; }
.ci3-receipt .btn-print { background: #28a745; color: white; }
.ci3-receipt .btn-back { background: #dc3545; color: white; }
.ci3-receipt .watermark { position: absolute; font-size: 20px; transform: rotate(-35deg); color: #ddd; z-index: 0; top: 50%; left: 50%; transform-origin: center; pointer-events: none; }
@media print {
  /* wave 105 — natural-height counter stub: no min-height games, no extra
     padding (the global @page margin frames the paper), block flow so the
     80mm roll paper prints the receipt top-down with zero blank pages */
  .ci3-receipt { margin: 0; padding: 0; font-size: 10px; background: white; display: block; min-height: auto; }
  .ci3-receipt .page-wrapper { display: block; }
  .ci3-receipt .receipt-container { max-width: 80mm; width: 80mm; margin: 0 auto; padding: 3mm; border: none; box-shadow: none; }
  .ci3-receipt .logo { max-height: 25px; }
  .ci3-receipt .school-name { font-size: 11px; }
  .ci3-receipt .school-contact { font-size: 8px; }
  .ci3-receipt .receipt-badge { font-size: 9px; padding: 2px 8px; }
  .ci3-receipt .info-row { font-size: 9px; }
  .ci3-receipt .items-table { font-size: 8px; }
  .ci3-receipt .items-table th, .ci3-receipt .items-table td { padding: 1px; }
  .ci3-receipt .footer { font-size: 8px; }
  .ci3-receipt .signature-section { font-size: 8px; }
  .ci3-receipt .print-buttons { display: none !important; }
  .ci3-receipt .watermark { font-size: 15px; }
}
@media print and (min-width: 148mm) {
  /* full-size paper (A4/Letter): the receipt is enlarged to a 130mm stub,
     centered horizontally, top-aligned. The old min-height:100vh +
     padding:15mm overflowed the page box and spilled a blank second
     sheet — wave 105 removed both; the page margin does the framing. */
  .ci3-receipt { font-size: 11px; padding: 0; display: block; min-height: auto; background: white; }
  .ci3-receipt .page-wrapper { display: block; width: 100%; }
  .ci3-receipt .receipt-container { max-width: 130mm; width: 130mm; padding: 8mm; margin: 0 auto; box-shadow: none; border: 1px solid #ddd; }
  .ci3-receipt .logo { max-height: 40px; }
  .ci3-receipt .school-name { font-size: 13px; }
  .ci3-receipt .school-contact { font-size: 9px; }
  .ci3-receipt .receipt-badge { font-size: 10px; }
  .ci3-receipt .info-row { font-size: 10px; }
  .ci3-receipt .items-table { font-size: 9px; }
  .ci3-receipt .footer { font-size: 9px; }
  .ci3-receipt .signature-section { font-size: 9px; }
}
`}</style>

      <div className="page-wrapper">
        <div className="receipt-container">
          {(data.multiInvoice || data.arrears) && (
            <div className="watermark">{data.multiInvoice ? "MULTI-INVOICE" : "ARREARS"}</div>
          )}
          <div className="header">
            {s.logoUrl ? <img src={s.logoUrl} className="logo" alt="School Logo" /> : null}
            <div className="school-name">{s.name}</div>
            <div className="school-contact">
              {s.town ? <div>{s.town}{s.region ? `, ${s.region}` : ""}</div> : null}
              {s.phone ? <div>{s.phone}</div> : null}
              {s.email ? <div>{s.email}</div> : null}
            </div>
            <div className="receipt-badge">OFFICIAL RECEIPT</div>
          </div>

          <div className="receipt-info">
            <div className="info-row"><span><strong>Receipt No:</strong></span><span>{data.receiptNo}</span></div>
            {data.invoice ? <div className="info-row"><span><strong>Invoice No:</strong></span><span>{data.invoice.no}</span></div> : null}
            {data.student ? <div className="info-row"><span><strong>Student:</strong></span><span style={{ textTransform: "uppercase" }}>{data.student.name}</span></div> : null}
            {data.student ? <div className="info-row"><span><strong>Class:</strong></span><span>{data.student.classroom ?? "—"}</span></div> : null}
            <div className="info-row"><span><strong>Year | Term:</strong></span><span>{data.invoice?.term ?? "—"}</span></div>
            <div className="info-row"><span><strong>Paid On:</strong></span><span>{phpDateTime(data.date)}</span></div>
            {discount > 0 && (
              <div className="info-row" style={{ color: "#27ae60", fontWeight: "bold" }}>
                <span><strong>Discount Applied:</strong></span><span>-{phpNum(discount)}</span>
              </div>
            )}
          </div>

          <table className="items-table">
            <thead>
              <tr>
                <th style={{ width: "5%" }}>S/N</th>
                <th style={{ width: "65%" }}>ITEM</th>
                <th style={{ width: "30%" }} className="amount">AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>{r.label}</td>
                  <td className="amount">{phpNum(r.amount)}</td>
                </tr>
              ))}
              <tr className="total-row">
                <td colSpan={2}><strong>AMOUNT PAID:</strong></td>
                <td className="amount"><strong>{phpNum(data.amount)}</strong></td>
              </tr>
              {balance < 0 ? (
                <tr style={{ background: "#e8f5e8" }}>
                  <td colSpan={2} style={{ color: "#10b981", fontWeight: "bold" }}>Credit Balance:</td>
                  <td className="amount" style={{ color: "#10b981", fontWeight: "bold" }}>{phpNum(balance)}</td>
                </tr>
              ) : data.invoice ? (
                <tr>
                  <td colSpan={2}>Balance Due:</td>
                  <td className="amount">{phpNum(balance)}</td>
                </tr>
              ) : null}
              {data.creditCreated ? (
                <>
                  <tr style={{ borderTop: "2px solid #28a745" }}><td colSpan={3} style={{ padding: 0 }}></td></tr>
                  <tr style={{ background: "linear-gradient(135deg, #d4edda, #c3e6cb)" }}>
                    <td colSpan={3} style={{ padding: 8, textAlign: "center" }}>
                      <div style={{ color: "#155724", fontWeight: "bold", fontSize: 9 }}>
                        CREDIT CREATED: GH₵ {phpNum(data.creditCreated)}
                      </div>
                      <div style={{ color: "#155724", fontSize: 7, marginTop: 2 }}>Will be applied to future bills</div>
                    </td>
                  </tr>
                </>
              ) : null}
            </tbody>
          </table>

          <div className="signature-section">
            <div className="info-row"><span><strong>Payment Method:</strong></span><span>{data.method}</span></div>
            {data.cashier ? <div className="info-row"><span><strong>Cashier:</strong></span><span>{data.cashier}</span></div> : null}
            <div className="signature-line"></div>
            <div style={{ textAlign: "center", fontSize: 7, marginTop: 2 }}>Cashier Signature</div>
          </div>

          <div className="footer">
            {s.motto ? <div><strong>{s.motto}</strong></div> : null}
            {/* copy marker: bursar's-book duplicates must be distinguishable
                from the ORIGINAL on the legacy CI3 sheet too */}
            {copy !== "ORIGINAL" ? <div style={{ marginTop: 3, fontWeight: "bold", letterSpacing: 2 }}>** {copy} — NOT VALID FOR CLAIMS **</div> : null}
            <div style={{ marginTop: 3 }}><strong>THANK YOU!</strong></div>
            <div style={{ fontSize: 6, marginTop: 2, color: "#666" }}>This is a computer generated receipt</div>
          </div>
        </div>

        <div className="print-buttons no-print">
          <button onClick={() => window.print()} className="btn btn-print">Print Receipt</button>
          <button onClick={() => window.close()} className="btn btn-back">Close</button>
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   3+4. TERMINAL BILLS — creche_bill.php (portrait) / creche_bill_landscape.php
   ════════════════════════════════════════════════════════════════════════ */

export type LegacyArrearsInvoice = { title: string; term: string; year: string; due: number };
export type LegacyNextTermItem = { title: string; gross: number }; // gross = fee before discount
export type LegacyBill = {
  student: { name: string; code: string };
  classDisplay: string;
  arrearsInvoices: LegacyArrearsInvoice[];
  feedingOwe: number;
  classesOwe: number;
  transportOwe: number;
  nextTermItems: LegacyNextTermItem[];
  nextTermDiscount: number; // invoice-level discount (shown as one row, CI3 parity)
  nextTermTotal: number; // Σ due (net of discount & payments) — CI3 "Total Next Term Bills"
  studentCredit: number; // prepaid credit balance
};
export type LegacyBillsData = {
  nextTerm: string; // e.g. "First Term"
  nextYear: string; // e.g. "2026/2027"
  currency: string; // e.g. "GH₵"
  school: { name: string; location: string; phone: string; boxNumber: string; digitalAddress: string; logoUrl: string | null };
  bills: LegacyBill[];
};

/* shared bill math (both orientations) — creche_bill.php logic, verbatim */
function billMath(b: LegacyBill) {
  const invoiceArrearsTotal = b.arrearsInvoices.reduce((s, x) => s + x.due, 0);
  const dailyFeeArrears = b.feedingOwe + b.classesOwe + b.transportOwe;
  const arrearsTotal = invoiceArrearsTotal + dailyFeeArrears;
  const subtotalBeforeCredit = arrearsTotal + b.nextTermTotal;
  const showCredit = b.studentCredit > 0;
  const creditToApply = b.studentCredit;
  /* a prepaid credit can exceed what the learner owes — the printed bill must
     never demand a NEGATIVE amount: due clamps at zero and the excess is
     shown as credit carried forward (was: "TOTAL AMOUNT DUE -20.00" on paper) */
  const creditApplied = Math.min(creditToApply, subtotalBeforeCredit);
  const creditCarried = Math.max(0, creditToApply - subtotalBeforeCredit);
  const grandTotal = showCredit ? Math.max(0, subtotalBeforeCredit - creditToApply) : subtotalBeforeCredit;
  const nextSubtotal = b.nextTermItems.reduce((s, x) => s + x.gross, 0);
  return { invoiceArrearsTotal, dailyFeeArrears, arrearsTotal, subtotalBeforeCredit, showCredit, creditToApply, creditApplied, creditCarried, grandTotal, nextSubtotal };
}
/* first phone only (PHP: preg_split('/[|\\/]/', $system_phone)) */
const firstPhone = (phone: string) => phone.split(/[|/]/)[0]?.trim() ?? phone;

/* ── shared CSS blocks, verbatim from the PHP files (scoped .ci3-doc → body).
   NOTE: the per-orientation `page` rule is injected BEFORE this block — the
   PHP defines `page { … }` first and `@media screen { page { display:none } }`
   after it, so inactive pages hide on screen; reversing that order would let
   the base `display:flex` defeat the hide rule (found in browser verification). ── */
const BILL_BASE_CSS = `
* { margin: 0; padding: 0; box-sizing: border-box; }
.ci3-bill { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #2c3e50; background: #f5f5f5; display: flex; justify-content: center; align-items: flex-start; min-height: 100px; }
.ci3-bill .content-wrapper { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
.ci3-bill .header { border-bottom: 3px solid #3498db; padding-bottom: 8px; margin-bottom: 10px; }
.ci3-bill .school-logo { max-height: 60px; width: auto; }
.ci3-bill .school-name { font-size: 15px; font-weight: bold; color: #2c3e50; text-align: center; margin-bottom: 3px; }
.ci3-bill .school-details { font-size: 11px; color: #34495e; text-align: center; line-height: 1.4; }
.ci3-bill .report-badge { background: linear-gradient(135deg, #e74c3c, #c0392b); color: white; padding: 4px 8px; border-radius: 4px; font-size: 10px; font-weight: bold; text-transform: uppercase; display: inline-block; }
.ci3-bill .student-info { background: linear-gradient(135deg, #ecf0f1, #d5dbdb); padding: 7px; margin-bottom: 8px; border-radius: 4px; }
.ci3-bill .student-info table { width: 100%; font-size: 11px; }
.ci3-bill .student-info td { padding: 2px 4px; }
.ci3-bill .student-name { font-weight: bold; text-transform: uppercase; color: #2c3e50; font-size: 13px; }
.ci3-bill .section-title { font-size: 12px; font-weight: bold; text-align: center; margin: 6px 0 4px 0; background: linear-gradient(135deg, #3498db, #2980b9); color: white; padding: 4px; border-radius: 3px; text-transform: uppercase; }
.ci3-bill .bills-table { width: 100%; border-collapse: collapse; margin-bottom: 6px; font-size: 11px; }
.ci3-bill .bills-table th { background: linear-gradient(135deg, #34495e, #2c3e50); color: white; padding: 4px; font-size: 10px; font-weight: bold; text-transform: uppercase; }
.ci3-bill .bills-table td { padding: 3px 4px; border: 1px solid #bdc3c7; }
.ci3-bill .bills-table .amount-cell { text-align: right; font-weight: 600; }
.ci3-bill .arrears-row { background: linear-gradient(135deg, #fadbd8, #f5b7b1); color: #c0392b; }
.ci3-bill .new-bill-row { background: linear-gradient(135deg, #d5f4e6, #a8e6cf); color: #27ae60; }
.ci3-bill .total-row { background: linear-gradient(135deg, #ecf0f1, #d5dbdb); font-weight: bold; }
.ci3-bill .grand-total-row { background: linear-gradient(135deg, #e74c3c, #c0392b); color: white; font-weight: bold; font-size: 12px; }
.ci3-bill .footer-note { position: absolute; bottom: 10mm; left: 10mm; right: 10mm; padding: 6px; background: #ecf0f1; border-left: 3px solid #e74c3c; font-size: 10px; font-style: italic; }
.ci3-bill .print-btn { display: none; }
.ci3-bill .pagination-controls { display: none; }
@media screen {
  .ci3-bill { padding: 20px; }
  /* legacy PHP had these position:fixed on a standalone popup page — inside
     the app shell, fixed chrome would cover the sidebar/nav, so they stay
     in-flow at the foot of the bills (same look, embedded-safe) */
  .ci3-bill .print-btn { display: block; text-align: center; margin: 15px 0; }
  .ci3-bill .btn { padding: 12px 24px; margin: 0 6px; border: none; border-radius: 6px; font-size: 13px; font-weight: 700; cursor: pointer; box-shadow: 0 4px 6px rgba(0,0,0,0.25); text-transform: uppercase; letter-spacing: 0.5px; transition: all 0.3s ease; }
  .ci3-bill .btn:hover { transform: translateY(-2px); box-shadow: 0 6px 12px rgba(0,0,0,0.3); }
  .ci3-bill .btn:active { transform: translateY(0); box-shadow: 0 2px 4px rgba(0,0,0,0.2); }
  .ci3-bill .btn-print { background: linear-gradient(135deg, #27ae60, #2ecc71); color: white; }
  .ci3-bill .btn-print:hover { background: linear-gradient(135deg, #2ecc71, #27ae60); }
  .ci3-bill .btn-close { background: linear-gradient(135deg, #e74c3c, #c0392b); color: white; }
  .ci3-bill .btn-close:hover { background: linear-gradient(135deg, #c0392b, #e74c3c); }
  .ci3-bill .pagination-controls { display: flex; align-items: center; justify-content: center; margin: 10px auto; width: fit-content; background: white; padding: 10px 20px; border-radius: 8px; box-shadow: 0 4px 8px rgba(0,0,0,0.2); gap: 12px; }
  .ci3-bill .btn-nav { padding: 8px 16px; background: linear-gradient(135deg, #3498db, #2980b9); color: white; border: none; border-radius: 4px; font-size: 12px; font-weight: 700; cursor: pointer; transition: all 0.3s ease; }
  .ci3-bill .btn-nav:hover:not(:disabled) { background: linear-gradient(135deg, #2980b9, #3498db); transform: translateY(-1px); }
  .ci3-bill .btn-nav:disabled { opacity: 0.4; cursor: not-allowed; }
  .ci3-bill .page-info { font-size: 13px; font-weight: 600; color: #2c3e50; min-width: 120px; text-align: center; }
  .ci3-bill page { display: none; }
  .ci3-bill page.active { display: flex; }
}
@media print {
  .ci3-bill { margin: 0; padding: 0; background: white; display: block; }
  .ci3-bill page { box-shadow: none; margin: 0 auto; padding: 8mm; padding-bottom: 25mm; width: 148mm; height: 210mm; }
  .ci3-bill .header { border-bottom: 3px solid #000 !important; background: white !important; color: #000 !important; }
  .ci3-bill .school-name { color: #000 !important; background: white !important; padding: 4px 8px !important; border-radius: 0 !important; }
  .ci3-bill .school-details { color: #000 !important; }
  .ci3-bill .report-badge { background: white !important; color: #000 !important; border: 2px solid #000 !important; font-weight: bold !important; }
  .ci3-bill .student-info { background: white !important; border: 2px solid #000 !important; }
  .ci3-bill .student-info strong { background: white !important; padding: 2px 4px !important; border-radius: 0 !important; }
  .ci3-bill .student-name { background: white !important; padding: 3px 6px !important; border-radius: 0 !important; }
  .ci3-bill .section-title { background: white !important; color: #000 !important; border: 2px solid #000 !important; border-bottom-width: 2px !important; font-weight: bold !important; padding: 5px 8px !important; }
  .ci3-bill .bills-table th { background: white !important; color: #000 !important; border: 1px solid #000 !important; font-weight: bold !important; }
  .ci3-bill .bills-table td { border: 1px solid #000 !important; background: white !important; }
  .ci3-bill .arrears-row td { background: white !important; color: #000 !important; font-style: italic; }
  .ci3-bill .new-bill-row td { background: white !important; color: #000 !important; }
  .ci3-bill .total-row { background: white !important; border-top: 2px solid #000 !important; border-bottom: 2px solid #000 !important; }
  .ci3-bill .total-row td { background: white !important; }
  .ci3-bill .grand-total-row { background: white !important; color: #000 !important; border: 2px solid #000 !important; font-weight: bold !important; }
  .ci3-bill .grand-total-row td { background: white !important; }
  .ci3-bill tr.credit-green { background: white !important; border: 2px solid #000 !important; }
  .ci3-bill tr.credit-green td { background: white !important; color: #000 !important; font-weight: bold !important; }
  .ci3-bill .footer-note { background: white !important; border: 2px solid #000 !important; border-left-width: 3px !important; }
  .ci3-bill .footer-note strong { background: white !important; padding: 2px 5px !important; border-radius: 0 !important; }
  .ci3-bill .credit-summary-yellow { background: white !important; border: 2px solid #000 !important; }
  .ci3-bill .credit-summary-green { background: white !important; border: 2px solid #000 !important; }
  .ci3-bill body, .ci3-bill td, .ci3-bill th, .ci3-bill div, .ci3-bill span, .ci3-bill p { color: #000 !important; }
  .ci3-bill .bills-table { border-collapse: collapse !important; }
  .ci3-bill page { display: flex !important; }
  @page { size: A5 portrait; margin: 0; }
  * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
}`;

/* shared footer-note logic — creche_bill.php, verbatim text */
function BillFooterNote({ data, b, m }: { data: LegacyBillsData; b: LegacyBill; m: ReturnType<typeof billMath> }) {
  const phone = firstPhone(data.school.phone);
  return (
    <div className="footer-note">
      {m.showCredit && b.studentCredit > 0 && m.subtotalBeforeCredit > 0 && m.grandTotal > 0 ? (
        <span><strong>Note:</strong> Your prepaid credit of {data.currency} {phpNum(m.creditApplied)} has been applied to reduce your outstanding balance. Please settle at least 60% of the remaining amount before the next term begins. For inquiries, contact the accounts office on {phone}.</span>
      ) : m.showCredit && m.grandTotal <= 0 && m.subtotalBeforeCredit > 0 ? (
        <span><strong>Note:</strong> Your prepaid credit has fully settled this bill — nothing is due. Any excess credit is carried forward to future terms. For inquiries, contact the accounts office on {phone}.</span>
      ) : m.grandTotal > 0 ? (
        <span><strong>Note:</strong> Please settle at least 60% of the outstanding amount before the next term begins. For inquiries, contact the accounts office on {phone}.</span>
      ) : m.subtotalBeforeCredit > 0 ? (
        <span><strong>Note:</strong> Please settle at least 60% of the outstanding amount before the next term begins. For inquiries, contact the accounts office on {phone}.</span>
      ) : (
        <span><strong>Note:</strong> Your account is currently clear. {b.studentCredit > 0 ? `You have a prepaid credit balance of ${data.currency} ${phpNum(b.studentCredit)} which will be applied to future bills.` : ""} For inquiries, contact the accounts office on {phone}.</span>
      )}
    </div>
  );
}

/* shared pagination chrome — creche_bill.php JS, ported */
function BillPagination({ rootRef, itemsPerPage }: { rootRef: React.RefObject<HTMLDivElement | null>; itemsPerPage: number }) {
  const pageInfo = useRef<HTMLSpanElement>(null);
  const btnPrev = useRef<HTMLButtonElement>(null);
  const btnNext = useRef<HTMLButtonElement>(null);
  const showPageRef = useRef<(n: number) => void>(() => {});
  const currentPageRef = useRef(1);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const allPages = Array.from(root.querySelectorAll("page"));
    const totalPages = Math.max(1, Math.ceil(allPages.length / itemsPerPage));
    let currentPage = 1;
    const updatePageInfo = () => {
      const start = (currentPage - 1) * itemsPerPage + 1;
      const end = Math.min(currentPage * itemsPerPage, allPages.length);
      if (pageInfo.current) pageInfo.current.textContent = `Students ${start}-${end} of ${allPages.length}`;
      if (btnPrev.current) btnPrev.current.disabled = currentPage === 1;
      if (btnNext.current) btnNext.current.disabled = currentPage === totalPages;
    };
    const showPage = (n: number) => {
      currentPage = Math.max(1, Math.min(totalPages, n));
      currentPageRef.current = currentPage;
      allPages.forEach((p) => p.classList.remove("active"));
      const startIdx = (currentPage - 1) * itemsPerPage;
      const endIdx = Math.min(startIdx + itemsPerPage, allPages.length);
      for (let i = startIdx; i < endIdx; i++) allPages[i].classList.add("active");
      updatePageInfo();
    };
    showPageRef.current = showPage;
    showPage(1);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" && currentPage > 1) showPage(currentPage - 1);
      else if (e.key === "ArrowRight" && currentPage < totalPages) showPage(currentPage + 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [rootRef, itemsPerPage]);
  return (
    <>
      <div className="pagination-controls">
        <button ref={btnPrev} className="btn-nav" onClick={() => showPageRef.current(currentPageRef.current - 1)}>‹ Previous</button>
        <span className="page-info" ref={pageInfo}>Page 1 of 1</span>
        <button ref={btnNext} className="btn-nav" onClick={() => showPageRef.current(currentPageRef.current + 1)}>Next ›</button>
      </div>
      <div className="print-btn">
        <button onClick={() => window.print()} className="btn btn-print">🖨 Print Bills</button>
        <button onClick={() => window.close()} className="btn btn-close">✖ Close</button>
      </div>
    </>
  );
}

/* ── 3. PORTRAIT — creche_bill.php (A5 148×210mm, 3 bills per screen) ── */
export function LegacyBillsPortrait({ data }: { data: LegacyBillsData }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const today = useMemo(() => phpDate(new Date()), []);
  return (
    <div className="ci3-doc ci3-bill" ref={rootRef}>
      <style>{`
.ci3-bill { font-size: 12px; }
.ci3-bill page { display: flex; flex-direction: column; width: 148mm; height: 210mm; flex-shrink: 0; margin: 0 auto 20px auto; background: white; box-shadow: 0 2px 8px rgba(0,0,0,0.1); padding: 10mm; padding-bottom: 25mm; page-break-after: always; position: relative; overflow: hidden; }
${BILL_BASE_CSS}
`}</style>
      {data.bills.map((b, idx) => {
        const m = billMath(b);
        return (
          <page key={idx}>
            <div className="content-wrapper">
              <div className="header">
                <table style={{ width: "100%" }}>
                  <tbody>
                    <tr>
                      <td style={{ width: 50, verticalAlign: "top" }}>
                        {data.school.logoUrl ? <img src={data.school.logoUrl} className="school-logo" alt="Logo" /> : null}
                      </td>
                      <td style={{ verticalAlign: "top" }}>
                        <div className="school-name" style={{ textTransform: "uppercase" }}>{data.school.name}</div>
                        <div className="school-details">
                          {data.school.location} | {data.school.phone}<br />
                          {data.school.boxNumber} | {data.school.digitalAddress}
                        </div>
                      </td>
                      <td style={{ width: 100, textAlign: "right", verticalAlign: "top" }}>
                        <div className="report-badge">Terminal Bills</div>
                        <div style={{ fontSize: 9, marginTop: 3, fontWeight: 600, color: "#2c3e50" }}>
                          Term {data.nextTerm} | {data.nextYear}
                        </div>
                        <div style={{ fontSize: 9, marginTop: 2, fontWeight: 600 }}>{today}</div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="student-info">
                <table>
                  <tbody>
                    <tr><td style={{ width: "25%" }}><strong>Student:</strong></td><td className="student-name">{b.student.name}</td></tr>
                    <tr><td><strong>ID:</strong></td><td>{b.student.code}</td></tr>
                    <tr><td><strong>Class:</strong></td><td>{b.classDisplay}</td></tr>
                  </tbody>
                </table>
              </div>

              {/* Outstanding Arrears */}
              {m.arrearsTotal > 0 && (
                <>
                  <div className="section-title">Outstanding Arrears</div>
                  <table className="bills-table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th style={{ width: 95, whiteSpace: "nowrap" }}>Amount ({data.currency})</th>
                      </tr>
                    </thead>
                    <tbody>
                      {b.arrearsInvoices.filter((x) => x.due > 0).map((inv, i) => (
                        <tr className="arrears-row" key={i}>
                          <td>{inv.title} [Term {inv.term} | {inv.year}]</td>
                          <td className="amount-cell">{phpNum(inv.due)}</td>
                        </tr>
                      ))}
                      {b.feedingOwe > 0 && <tr className="arrears-row"><td>Feeding Fee</td><td className="amount-cell">{phpNum(b.feedingOwe)}</td></tr>}
                      {b.classesOwe > 0 && <tr className="arrears-row"><td>Classes Fee</td><td className="amount-cell">{phpNum(b.classesOwe)}</td></tr>}
                      {b.transportOwe > 0 && <tr className="arrears-row"><td>Transport Fare</td><td className="amount-cell">{phpNum(b.transportOwe)}</td></tr>}
                      <tr className="total-row"><td><strong>Total Arrears</strong></td><td className="amount-cell"><strong>{phpNum(m.arrearsTotal)}</strong></td></tr>
                    </tbody>
                  </table>
                </>
              )}

              {/* Next Term Bills */}
              {b.nextTermItems.length > 0 && (
                <>
                  <div className="section-title">Next Term Bills</div>
                  <table className="bills-table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th style={{ width: 95, whiteSpace: "nowrap" }}>Amount ({data.currency})</th>
                      </tr>
                    </thead>
                    <tbody>
                      {b.nextTermItems.map((it, i) => (
                        <tr className="new-bill-row" key={i}>
                          <td>{it.title}</td>
                          <td className="amount-cell">{phpNum(it.gross)}</td>
                        </tr>
                      ))}
                      {b.nextTermDiscount > 0 && (
                        <>
                          <tr className="total-row"><td><strong>Subtotal (Before Discount)</strong></td><td className="amount-cell"><strong>{phpNum(m.nextSubtotal)}</strong></td></tr>
                          <tr className="credit-green" style={{ background: "#d4edda", color: "#28a745" }}>
                            <td><strong>Discount</strong></td><td className="amount-cell"><strong>- {phpNum(b.nextTermDiscount)}</strong></td>
                          </tr>
                        </>
                      )}
                      <tr className="total-row"><td><strong>Total Next Term Bills</strong></td><td className="amount-cell"><strong>{phpNum(b.nextTermTotal)}</strong></td></tr>
                    </tbody>
                  </table>
                </>
              )}

              {/* Grand total — credit-aware (creche_bill.php combined section);
                  credit can exceed the subtotal, so the printed due clamps at
                  zero and any excess prints as credit carried forward */}
              {m.showCredit ? (
                <table className="bills-table" style={{ marginTop: 8 }}>
                  <tbody>
                    <tr className="credit-summary-yellow" style={{ background: "linear-gradient(135deg, #fff3cd, #ffeaa7)", color: "#856404", fontWeight: "bold" }}>
                      <td><strong>Subtotal (Arrears + Next Term)</strong></td>
                      <td className="amount-cell" style={{ width: 95 }}><strong>{phpNum(m.subtotalBeforeCredit)}</strong></td>
                    </tr>
                    <tr className="credit-summary-green" style={{ background: "linear-gradient(135deg, #d4edda, #a8e6a0)", color: "#155724", fontWeight: "bold" }}>
                      <td><strong>LESS: Prepaid Credit Applied</strong></td>
                      <td className="amount-cell" style={{ width: 95 }}><strong>- {phpNum(m.creditApplied)}</strong></td>
                    </tr>
                    {m.creditCarried > 0 && (
                      <tr className="credit-summary-green" style={{ background: "linear-gradient(135deg, #d4edda, #a8e6a0)", color: "#155724", fontWeight: "bold" }}>
                        <td><strong>Credit Balance Carried Forward</strong></td>
                        <td className="amount-cell" style={{ width: 95 }}><strong>{phpNum(m.creditCarried)}</strong></td>
                      </tr>
                    )}
                    <tr className="grand-total-row">
                      <td><strong>TOTAL AMOUNT DUE</strong></td>
                      <td className="amount-cell" style={{ width: 95 }}><strong>{phpNum(m.grandTotal)}</strong></td>
                    </tr>
                  </tbody>
                </table>
              ) : m.subtotalBeforeCredit > 0 ? (
                <table className="bills-table" style={{ marginTop: 8 }}>
                  <tbody>
                    <tr className="grand-total-row">
                      <td><strong>TOTAL AMOUNT DUE</strong></td>
                      <td className="amount-cell" style={{ width: 95 }}><strong>{phpNum(m.grandTotal)}</strong></td>
                    </tr>
                  </tbody>
                </table>
              ) : null}
            </div>

            <BillFooterNote data={data} b={b} m={m} />
          </page>
        );
      })}
      <BillPagination rootRef={rootRef} itemsPerPage={3} />
    </div>
  );
}

/* ── 4. LANDSCAPE — creche_bill_landscape.php (A5 210×148mm, 2 per screen) ── */
export function LegacyBillsLandscape({ data }: { data: LegacyBillsData }) {
  const rootRef = useRef<HTMLDivElement>(null);
  return (
    <div className="ci3-doc ci3-bill ci3-bill-landscape" ref={rootRef}>
      <style>{`
.ci3-bill-landscape { font-size: 11px; }
.ci3-bill-landscape page { display: flex; flex-direction: column; width: 210mm; height: 148mm; flex-shrink: 0; margin: 0 auto 20px auto; background: white; box-shadow: 0 2px 8px rgba(0,0,0,0.1); padding: 8mm; padding-bottom: 20mm; page-break-after: always; position: relative; overflow: hidden; }
.ci3-bill-landscape .header { border-bottom: 3px solid #3498db; padding-bottom: 6px; margin-bottom: 8px; }
.ci3-bill-landscape .school-name { font-size: 17px; margin-bottom: 2px; }
.ci3-bill-landscape .school-details { font-size: 12px; }
.ci3-bill-landscape .report-badge { padding: 3px 6px; border-radius: 3px; font-size: 9px; }
.ci3-bill-landscape .student-info { padding: 5px; margin-bottom: 6px; border-radius: 3px; }
.ci3-bill-landscape .student-info table { font-size: 11px; }
.ci3-bill-landscape .student-info td { padding: 1px 3px; }
.ci3-bill-landscape .student-name { font-size: 12px; }
.ci3-bill-landscape .section-title { font-size: 11px; margin: 4px 0 3px 0; padding: 2px; border-radius: 2px; }
.ci3-bill-landscape .bills-container { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 50px; }
.ci3-bill-landscape .bills-table { font-size: 10px; margin-bottom: 5px; }
.ci3-bill-landscape .bills-table th { padding: 2px; font-size: 9px; }
.ci3-bill-landscape .bills-table td { padding: 2px; }
.ci3-bill-landscape .grand-total-row { font-size: 11px; }
.ci3-bill-landscape .footer-note { position: absolute; bottom: 8mm; left: 8mm; right: 8mm; padding: 4px; font-size: 9px; }
${BILL_BASE_CSS}
@media print {
  .ci3-bill-landscape page { box-shadow: none; margin: 0 auto; padding: 6mm; padding-bottom: 20mm; width: 210mm; height: 148mm; }
  .ci3-bill-landscape page { display: flex !important; }
  @page { size: A5 landscape; margin: 0; }
  .ci3-bill-landscape .arrears-row { font-weight: 600 !important; }
  .ci3-bill-landscape .no-arrears-row { background: white !important; border: 1px solid #000 !important; }
}
`}</style>
      {data.bills.map((b, idx) => {
        const m = billMath(b);
        const noArrears = m.arrearsTotal <= 0;
        return (
          <page key={idx}>
            <div className="content-wrapper">
              {/* Header */}
              <div className="header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                {data.school.logoUrl ? <img src={data.school.logoUrl} alt="School Logo" className="school-logo" /> : <span />}
                <div style={{ flex: 1, textAlign: "center" }}>
                  <div className="school-name" style={{ textTransform: "uppercase" }}>{data.school.name}</div>
                  <div className="school-details">
                    {data.school.location} | {data.school.phone}<br />
                    {data.school.boxNumber} | {data.school.digitalAddress}
                  </div>
                </div>
                <span className="report-badge">Terminal Bill</span>
              </div>

              {/* Student Info */}
              <div className="student-info">
                <table>
                  <tbody>
                    <tr>
                      <td style={{ width: "60%" }}><strong>Name:</strong> <span className="student-name">{b.student.name}</span></td>
                      <td style={{ width: "40%" }}><strong>Student ID:</strong> {b.student.code}</td>
                    </tr>
                    <tr>
                      <td><strong>Class:</strong> {b.classDisplay}</td>
                      <td><strong>Term | Year:</strong> Term {data.nextTerm}, {data.nextYear}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Two Column Layout for Bills */}
              <div className="bills-container">
                {/* Left Column: Arrears */}
                <div className="arrears-section">
                  <div className="section-title">Outstanding Arrears</div>
                  <table className="bills-table">
                    <thead>
                      <tr>
                        <th style={{ width: "70%" }}>Description</th>
                        <th style={{ width: "30%", whiteSpace: "nowrap", textAlign: "right" }}>Amount (GHC)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {noArrears ? (
                        <tr className="no-arrears-row">
                          <td colSpan={2} style={{ textAlign: "center", padding: 8, color: "#27ae60", fontWeight: 600, background: "#d5f4e6" }}>
                            No Outstanding Arrears
                          </td>
                        </tr>
                      ) : (
                        <>
                          {b.arrearsInvoices.filter((x) => x.due > 0).map((inv, i) => (
                            <tr className="arrears-row" key={i}>
                              <td>{inv.title} - [T{inv.term}, {inv.year}]</td>
                              <td className="amount-cell">{phpNum(inv.due)}</td>
                            </tr>
                          ))}
                          {b.feedingOwe > 0 && <tr className="arrears-row"><td>Feeding Fees (Arrears)</td><td className="amount-cell">{phpNum(b.feedingOwe)}</td></tr>}
                          {b.classesOwe > 0 && <tr className="arrears-row"><td>Extra Classes (Arrears)</td><td className="amount-cell">{phpNum(b.classesOwe)}</td></tr>}
                          {b.transportOwe > 0 && <tr className="arrears-row"><td>Transport (Arrears)</td><td className="amount-cell">{phpNum(b.transportOwe)}</td></tr>}
                        </>
                      )}
                      <tr className="total-row">
                        <td style={{ textAlign: "right" }}><strong>Total Arrears:</strong></td>
                        <td className="amount-cell"><strong>{phpNum(m.arrearsTotal)}</strong></td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Right Column: Next Term Bills */}
                <div className="next-term-section">
                  {b.nextTermItems.length > 0 && (
                    <>
                      <div className="section-title">Next Term Bills</div>
                      <table className="bills-table">
                        <thead>
                          <tr>
                            <th style={{ width: "65%" }}>Description</th>
                            <th style={{ width: "35%", whiteSpace: "nowrap", textAlign: "right" }}>Amount (GHC)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {b.nextTermItems.map((it, i) => (
                            <tr className="new-bill-row" key={i}>
                              <td>{it.title}</td>
                              <td className="amount-cell">{phpNum(it.gross)}</td>
                            </tr>
                          ))}
                          {b.nextTermDiscount > 0 && (
                            <>
                              <tr style={{ background: "#f9f9f9" }}>
                                <td style={{ textAlign: "right" }}><strong>Subtotal:</strong></td>
                                <td className="amount-cell"><strong>{phpNum(m.nextSubtotal)}</strong></td>
                              </tr>
                              <tr style={{ background: "#d5f4e6", color: "#27ae60", fontWeight: 600 }}>
                                <td style={{ textAlign: "right" }}>Discount Applied:</td>
                                <td className="amount-cell">-{phpNum(b.nextTermDiscount)}</td>
                              </tr>
                            </>
                          )}
                          <tr className="total-row">
                            <td style={{ textAlign: "right" }}><strong>Total Next Term:</strong></td>
                            <td className="amount-cell"><strong>{phpNum(b.nextTermTotal)}</strong></td>
                          </tr>
                        </tbody>
                      </table>
                    </>
                  )}
                </div>
              </div>

              {/* Summary Table (Spans Both Columns) */}
              {m.showCredit ? (
                <table className="bills-table" style={{ marginTop: 6 }}>
                  <tbody>
                    <tr className="credit-summary-yellow" style={{ background: "linear-gradient(135deg, #fff3cd, #ffeaa7)", color: "#856404", fontWeight: "bold" }}>
                      <td style={{ width: "65%", textAlign: "right" }}><strong>Subtotal (Arrears + Next Term):</strong></td>
                      <td className="amount-cell" style={{ width: "35%" }}><strong>{phpNum(m.subtotalBeforeCredit)}</strong></td>
                    </tr>
                    <tr className="credit-summary-green" style={{ background: "linear-gradient(135deg, #d4edda, #a8e6a0)", color: "#155724", fontWeight: "bold" }}>
                      <td style={{ textAlign: "right" }}><strong>LESS: Prepaid Credit Applied:</strong></td>
                      <td className="amount-cell"><strong>- {phpNum(m.creditApplied)}</strong></td>
                    </tr>
                    {m.creditCarried > 0 && (
                      <tr className="credit-summary-green" style={{ background: "linear-gradient(135deg, #d4edda, #a8e6a0)", color: "#155724", fontWeight: "bold" }}>
                        <td style={{ textAlign: "right" }}><strong>Credit Balance Carried Forward:</strong></td>
                        <td className="amount-cell"><strong>{phpNum(m.creditCarried)}</strong></td>
                      </tr>
                    )}
                    <tr className="grand-total-row">
                      <td style={{ textAlign: "right", fontSize: 11 }}><strong>TOTAL AMOUNT DUE:</strong></td>
                      <td className="amount-cell" style={{ fontSize: 11 }}><strong>{phpNum(m.grandTotal)}</strong></td>
                    </tr>
                  </tbody>
                </table>
              ) : m.subtotalBeforeCredit > 0 ? (
                <table className="bills-table" style={{ marginTop: 6 }}>
                  <tbody>
                    <tr className="grand-total-row">
                      <td style={{ width: "65%", textAlign: "right", fontSize: 11 }}><strong>TOTAL AMOUNT DUE:</strong></td>
                      <td className="amount-cell" style={{ width: "35%", fontSize: 11 }}><strong>{phpNum(m.grandTotal)}</strong></td>
                    </tr>
                  </tbody>
                </table>
              ) : null}
            </div>

            <BillFooterNote data={data} b={b} m={m} />
          </page>
        );
      })}
      <BillPagination rootRef={rootRef} itemsPerPage={2} />
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   5. TABULATION SHEET — tabulation_sheet_print_view.php (weighted totals)
      + tabulation_sheet_raw_score_print_view.php (raw score + aggregate)
   ════════════════════════════════════════════════════════════════════════ */

export type LegacyTabulationData = {
  school: { name: string; logoUrl?: string | null };
  term: { name: string; yearName: string };
  classroom: { name: string };
  subjects: { id: string; name: string; code: string; isCore?: boolean }[];
  rows: {
    studentId: string;
    name: string;
    cells: Record<string, { total: number | null; grade: string | null }>;
    grandTotal: number | null;
    position: number | null;
  }[];
};

/* PHP: $running_year label halves — the raw view prints
   explode('-', $running_year)[1] ("2026/2027" → "2027") */
const phpYearHalf = (year: string) => year.split("-")[1] ?? year.split("/")[1] ?? year;

/* PHP get_phrase('term').' '.$term — app term names are "First Term";
   reduce to the CI3 ordinal ("Term 1") */
const phpTermNo = (name: string) => {
  const m = name.match(/(first|second|third|1st|2nd|3rd|\b[123]\b)/i);
  if (!m) return name;
  const t = m[1].toLowerCase();
  if (t === "first" || t === "1st" || t === "1") return 1;
  if (t === "second" || t === "2nd" || t === "2") return 2;
  return 3;
};

/* PHP ucwords(strtolower($student_name)) */
const phpUcwords = (s: string) => s.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase());

/* PHP round($mark, 2) then echo — 68 stays "68", 68.5 stays "68.5" */
const phpRound2 = (n: number) => {
  const r = Math.round(n * 100) / 100;
  return `${r}`;
};

/* CI3 get_raw_score_grade grade_point — the stored WAEC band letter carries
   the point (A1→1 … F9→9); fall back to the legacy band cut-offs */
const gradePointOf = (total: number, grade: string | null) => {
  if (grade) {
    const digits = grade.replace(/\D/g, "");
    if (digits) return parseInt(digits, 10);
  }
  const bands: [number, number][] = [[80, 1], [70, 2], [65, 3], [60, 4], [55, 5], [50, 6], [45, 7], [40, 8]];
  for (const [min, pt] of bands) if (total >= min) return pt;
  return 9;
};

/* tabulation_sheet_raw_score_print_view.php aggregation, verbatim doctrine:
   4 core subjects (status=1, limit 4) + best 2 others (status=0, ordered by
   mark_obtained desc, limit 2) → Raw Score column = $sum_core + $sum_best2
   (the picked subjects' marks), Aggregate column = Σ raw-score grade points
   (lower = better) */
function ci3Aggregate(d: LegacyTabulationData, cells: Record<string, { total: number | null; grade: string | null }>): { rawScore: number; aggregate: number } | null {
  const scored = d.subjects
    .map((s) => ({ core: s.isCore ?? true, total: cells[s.id]?.total ?? null, grade: cells[s.id]?.grade ?? null }))
    .filter((x): x is { core: boolean; total: number; grade: string | null } => x.total !== null);
  if (!scored.length) return null;
  const core = scored.filter((x) => x.core).sort((a, b) => b.total - a.total).slice(0, 4);
  const others = scored.filter((x) => !x.core).sort((a, b) => b.total - a.total).slice(0, 2);
  const picked = [...core, ...others];
  return {
    rawScore: picked.reduce((s, x) => s + x.total, 0),
    aggregate: picked.reduce((s, x) => s + gradePointOf(x.total, x.grade), 0),
  };
}

const TABULATION_CSS = `
/* scoped verbatim from tabulation_sheet(_raw_score)_print_view.php:
   body #fcfcfd, td{padding:5px}, #term badge, popup body font-size 13px */
.ci3-tab { background: #fcfcfd; font-size: 13px; color: #000; }
.ci3-tab .sheet { background: #fff; margin: 0 auto; padding: 15px 18px 24px; min-width: 720px; width: fit-content; max-width: 100%; }
.ci3-tab td { padding: 5px; }
.ci3-tab .school-name { font-weight: bold; font-size: 25px; letter-spacing: 2px; margin: 0; text-align: center; }
.ci3-tab .badge-term { background-color: black; padding: 5px 15px; border-radius: 9px; -webkit-border-radius: 9px; -moz-border-radius: 9px; -o-border-radius: 9px; font-size: 24px; letter-spacing: 5px; color: #ffffff; font-weight: bold; display: inline-block; }
.ci3-tab .top-row { display: flex; align-items: flex-start; gap: 12px; margin-top: 6px; }
.ci3-tab .top-row .logo { flex: 0 0 25%; }
.ci3-tab .top-row .logo img { max-height: 120px; }
.ci3-tab .top-row .centre { flex: 1 1 50%; text-align: center; }
.ci3-tab .top-row .side { flex: 0 0 25%; }
.ci3-tab .class-line { font-size: inherit; font-weight: bold; text-align: center; margin: 6px 0 2px; }
.ci3-tab .term-line { text-align: center; margin-bottom: 2px; }
.ci3-tab .term-line b { font-size: 25px; }
.ci3-tab hr.rule { border: 0; border-top: 1px solid #000; margin: 8px 0 0; background: none; height: 0; }
.ci3-tab table.matrix { width: 100%; border-collapse: collapse; border: 1px solid #000; margin-top: 10px; }
.ci3-tab table.matrix td { border: 1px solid #000; }
.ci3-tab table.matrix thead td { text-align: center; }
.ci3-tab .num-cell { text-align: center; white-space: nowrap; }
.ci3-tab .print-hint { display: none; }
@media print {
  .ci3-tab { background: #fff; }
  .ci3-tab .sheet { min-width: 0; width: 100%; padding: 0; }
  .ci3-tab .print-hint { display: block; font-size: 11px; color: #444; text-align: right; }
}
`;

export function LegacyTabulationSheet({ data, variant }: { data: LegacyTabulationData; variant: "weighted" | "raw" }) {
  const isRaw = variant === "raw";
  /* PHP: subjects with a ≤4-char name print UPPERCASE */
  const head = (name: string) => (name.length <= 4 ? name.toUpperCase() : name);

  return (
    <div className="ci3-tab">
      <style>{TABULATION_CSS}</style>
      <div className="sheet">
        {/* screen-only hint — the PHP printed from a popup window */}
        <div className="print-hint">tabulation_sheet{isRaw ? "_raw_score" : ""}_print_view.php — A4 landscape</div>

        <h3 className="school-name">{data.school.name}</h3>

        <div className="top-row">
          <div className="logo">
            {data.school.logoUrl ? <img src={data.school.logoUrl} alt="" /> : null}
          </div>
          <div className="centre">
            <br />
            <span className="badge-term">EXAM TABULATION SHEET</span>
            <h3 className="class-line">Class: {data.classroom.name}</h3>
            <div className="term-line">
              <b>Term {phpTermNo(data.term.name)} |</b>{" "}
              <b>{isRaw ? `Sessional Year: ${phpYearHalf(data.term.yearName)}` : `Academic Year: ${data.term.yearName}`}</b>
            </div>
          </div>
          <div className="side" />
        </div>
        <hr className="rule" />

        <table className="matrix">
          <thead>
            <tr>
              <td>students ↓ | subjects →</td>
              {data.subjects.map((s) => (
                <td key={s.id}>{head(s.name)}</td>
              ))}
              {isRaw ? <td>Raw Score</td> : <td>Total</td>}
              {isRaw ? <td>Aggregate</td> : null}
              <td>Position in Class</td>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.studentId}>
                <td>{phpUcwords(r.name)}</td>
                {data.subjects.map((s) => {
                  const c = r.cells[s.id];
                  return <td key={s.id} className="num-cell">{c && c.total !== null ? phpRound2(c.total) : ""}</td>;
                })}
                {isRaw ? (() => {
                  const agg = ci3Aggregate(data, r.cells);
                  return (
                    <>
                      <td className="num-cell">{agg ? <b>{phpRound2(agg.rawScore)}</b> : ""}</td>
                      <td className="num-cell">{agg ? <b>{agg.aggregate}</b> : ""}</td>
                    </>
                  );
                })() : null}
                {!isRaw ? <td className="num-cell"><b>{r.grandTotal !== null ? phpRound2(r.grandTotal) : ""}</b></td> : null}
                <td className="num-cell">{r.position ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   6. ID CARD — print_id.php (single) + print_bulk_id.php (6 per row)
   ════════════════════════════════════════════════════════════════════════ */

export type LegacyIdCardData = {
  code: string;        // student_code → Nyansapo Index (the scanner payload)
  name: string;        // PHP ucwords(strtolower(name))
  parentName: string;  // PHP ucwords(strtolower(parent.name))
  className: string;   // PHP class name + numeric + section
  parentPhone: string; // Contact row
  photoUrl?: string | null;
  gender?: string | null;
};

const IDCARD_CSS = `
/* scoped verbatim from print_id.php / print_bulk_id.php:
   .id-card-holder 225px with notch pseudo-tabs, .id-card 10px padding
   radius 10px, .photo 90px circle with the 4-colour groove border,
   .bDesign black band, .cBody #bb1186e3 magenta band (65% top radius),
   #details 11px, barcode with checkerboard backdrop, bulk = 200px tds */
.ci3-idc { background: #fcfcfd; font-size: 13px; color: #000; }
.ci3-idc .id-card-holder { width: 225px; padding: 4px; margin: 0 auto; border-radius: 5px; position: relative; }
.ci3-idc .id-card-holder:after { content: ''; width: 7px; display: block; height: 100px; position: absolute; top: 105px; right: 0; border-radius: 0 5px 5px 0; background: #d7d6d3; }
.ci3-idc .id-card-holder:before { content: ''; width: 7px; display: block; height: 100px; position: absolute; top: 105px; left: 0; border-radius: 5px 0 0 5px; background: #d7d6d3; }
.ci3-idc .id-card { background-color: #fff; padding: 10px; border-radius: 10px; text-align: center; box-shadow: 0 0 1.5px 0px #b9b9b9; border: 1px solid gray; }
.ci3-idc .id-card img { margin: 0 auto; }
.ci3-idc .header img { width: 100px; max-height: 72px; max-width: 72px; margin-top: 15px; }
.ci3-idc .header .school-line { font-size: 13px; font-weight: 500; margin-left: 15px; padding-top: 2px; display: inline; }
.ci3-idc .cBody { background-color: #bb1186e3; margin: -60px -10px -15px -10px; padding-top: 50px; padding-bottom: 5px; border-top-right-radius: 65%; border-top-left-radius: 65%; z-index: 999; position: relative; }
.ci3-idc .cBody h2, .ci3-idc .cBody td, .ci3-idc .cBody td b { color: #ffffff; }
.ci3-idc .bDesign { background-color: #000000; margin: -40px -10px -15px -10px; padding-top: 50px; padding-bottom: 5px; border-top-right-radius: 2000%; border-top-left-radius: 2000%; }
.ci3-idc .photo img, .ci3-idc .photo .ph { width: 90px; height: 90px; margin-top: 15px; border-width: 6px; border-style: groove; border-right-color: #38c1ea; border-bottom-color: #38c1ea; border-left-color: #f360b8; border-top-color: #f360b8; object-fit: cover; display: inline-block; }
.ci3-idc .photo .ph { border-radius: 50%; background: #6b7280; color: #fff; font-weight: 700; font-size: 26px; line-height: 90px; text-align: center; }
.ci3-idc .id-card h2 { font-size: 15px; margin: 5px 0; }
.ci3-idc .id-card h3 { font-size: 12px; margin: 2.5px 0; font-weight: 300; }
.ci3-idc .id-card p { font-size: 5px; margin: 2px; }
.ci3-idc .id-card-hook { background-color: #000; width: 70px; margin: 0 auto; height: 15px; border-radius: 5px 5px 0 0; }
.ci3-idc .id-card-hook:after { content: ''; background-color: #d7d6d3; width: 47px; height: 6px; display: block; margin: 0 auto; position: relative; top: 6px; border-radius: 4px; }
.ci3-idc .id-card-tag-strip { display: none; width: 45px; height: 40px; background-color: #0950ef; margin: 0 auto; border-radius: 5px; position: relative; top: 9px; z-index: 1; border: 1px solid #0041ad; }
.ci3-idc .id-card-tag { width: 0; height: 0; border-left: 100px solid transparent; border-right: 100px solid transparent; border-top: 100px solid #0958db; margin: -10px auto -30px auto; }
.ci3-idc #details tr td { font-size: 11px; }
.ci3-idc #details tr td:first-child { text-align: left; padding-right: 8px; }
.ci3-idc .card-hr { border: 0; border-top: 1px solid rgba(255,255,255,.65); margin: 6px 10px; }
.ci3-idc .outer-hr { border: 0; border-top: 1px solid #ccc; margin: 8px 0 4px; }
.ci3-idc .barcode-box { -webkit-user-select: none; margin: 4px auto 0; max-width: 200px; background-position: 0px 0px, 10px 10px; background-size: 20px 20px; background-image: linear-gradient(45deg, #eee 25%, transparent 25%, transparent 75%, #eee 75%, #eee 100%), linear-gradient(45deg, #eee 25%, white 25%, white 75%, #eee 75%, #eee 100%); padding: 3px; }
.ci3-idc .barcode-box svg { display: block; width: 100%; height: 34px; }
/* bulk sheet — print_bulk_id.php: #id_cards_table td { width: 200px } and
   .id-card-holder { margin-left: 60px } */
.ci3-idc .cards-row { display: flex; flex-wrap: wrap; gap: 18px 0; padding-top: 15px; }
.ci3-idc .cards-row .cell { width: 200px; }
.ci3-idc .cards-row .id-card-holder { margin-left: 60px; margin-right: 0; width: 200px; }
.ci3-idc .cards-row .id-card { width: 188px; padding: 8px; }
.ci3-idc .cards-row .header img { margin-top: 8px; }
.ci3-idc .cards-row .photo img, .ci3-idc .cards-row .photo .ph { width: 74px; height: 74px; line-height: 74px; margin-top: 10px; }
.ci3-idc .cards-row .cBody { margin: -48px -8px -12px -8px; padding-top: 40px; }
.ci3-idc .cards-row .bDesign { margin: -32px -8px -12px -8px; padding-top: 40px; }
@media print {
  .ci3-idc { background: #fff; }
}
`;

/* deterministic bars from the code — stand-in for site_url('admin/create_barcode') */
function ci3BarcodeSvg(value: string) {
  const src = value || "NY";
  let h = 7;
  const bars: number[] = [];
  for (let i = 0; i < 44; i++) {
    h = (h * 31 + src.charCodeAt(i % src.length)) % 9973;
    bars.push((h % 3) + 1);
  }
  return (
    <svg viewBox="0 0 200 34" preserveAspectRatio="none" role="img" aria-label={`Barcode encoding ${value}`}>
      <rect x="0" y="0" width="200" height="34" fill="#fff" />
      {(() => {
        const parts: React.ReactNode[] = [];
        let x = 2;
        parts.push(<rect key="g" x={0} y={0} width={1.5} height={34} fill="#000" />);
        for (let i = 0; i < bars.length && x < 196; i++) {
          const w = bars[i] * 0.9;
          parts.push(<rect key={`b${i}`} x={x} y={0} width={w} height={34} fill="#000" />);
          x += w + 1.1;
          if (i % 6 === 5) x += 0.9;
        }
        parts.push(<rect key="ge" x={198.5} y={0} width={1.5} height={34} fill="#000" />);
        return parts;
      })()}
    </svg>
  );
}

export function LegacyIdCard({ d, logoUrl, schoolName, compact }: { d: LegacyIdCardData; logoUrl?: string | null; schoolName: string; compact?: boolean }) {
  /* PHP ucwords(strtolower(...)) on names; JHSS/KG uppercase special-case */
  const name = d.name.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase());
  const parent = (d.parentName || "").toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase());
  return (
    <div className="id-card-holder">
      <div className="id-card">
        <div className="header" style={{ textAlign: "center", margin: compact ? "-20px 0 0" : "-25px 0 0" }}>
          {logoUrl ? <img src={logoUrl} alt="" /> : <div style={{ height: compact ? 40 : 48 }} />}
          <div className="school-line">{schoolName}</div>
        </div>
        <div className="photo">
          {d.photoUrl ? (
            <img className="img-circle" src={d.photoUrl} alt={name} />
          ) : (
            <span className="ph" aria-label={`${name} portrait`}>{name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("")}</span>
          )}
        </div>
        <div className="bDesign" />
        <div className="cBody">
          <h2>ID#: {d.code}</h2>
          <hr className="card-hr" />
          <div style={{ textAlign: "justify", marginLeft: 10 }}>
            <table id="details" style={{ margin: "0 auto" }}>
              <tbody>
                <tr><td><b>Name</b></td><td>{name}</td></tr>
                <tr><td><b>Parent</b></td><td>{parent || "—"}</td></tr>
                <tr><td><b>Class</b></td><td>{d.className}</td></tr>
                <tr><td width="70"><b>Contact</b></td><td>{d.parentPhone || "—"}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <hr className="outer-hr" />
        <div className="barcode-box">{ci3BarcodeSvg(d.code)}</div>
      </div>
    </div>
  );
}

/* print_bulk_id.php — the selected learners laid out 6 per row (200px cells) */
export function LegacyIdCardsSheet({ data, logoUrl, schoolName }: { data: LegacyIdCardData[]; logoUrl?: string | null; schoolName: string }) {
  const rows: LegacyIdCardData[][] = [];
  for (let i = 0; i < data.length; i += 6) rows.push(data.slice(i, i + 6));
  return (
    <div className="ci3-idc">
      <style>{IDCARD_CSS}</style>
      {rows.map((r, i) => (
        <div className="cards-row" key={i}>
          {r.map((d) => (
            <div className="cell" key={d.code}>
              <LegacyIdCard d={d} logoUrl={logoUrl} schoolName={schoolName} compact />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
