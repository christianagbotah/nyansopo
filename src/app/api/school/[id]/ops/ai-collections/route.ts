// ─────────────────────────────────────────────────────────────
// AI COLLECTIONS CAMPAIGN (task 88-b) — the bursar's fee-chasing
// copilot, grounded in VERIFIED billing facts pulled schoolId-scoped
// from the DB. Two POST actions:
//   • draft — ONE batched LLM call writes a warm, respectful,
//     single-SMS (≤155 chars) office/MoMo reminder per selected
//     family. Anything the AI omits or garbles falls back to a
//     deterministic template composed from the same numbers, so
//     the campaign never dead-ends when the AI service is down.
//   • send  — re-verifies every learner + guardian phone, then
//     hands each message to sendSms (category ARREARS) with all
//     the credit-debit / history bookkeeping that entails.
// ─────────────────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { opsAuth } from "@/lib/ops-auth";
import { sendSms } from "@/lib/sms";
import { rateLimit } from "@/lib/rate-limit";
import { PAYMENT_LABELS } from "@/lib/format";

const MAX_BATCH = 20; // families per call (both actions)
const SINGLE_SMS = 155; // AI drafts must fit one SMS segment
const SEND_CAP = 320; // bursar edits may run to two SMS segments

type FamilyFacts = {
  studentId: string;
  name: string;
  firstName: string;
  classroom: string;
  guardianName: string;
  guardianPhone: string;
  balanceCents: number;
  daysOverdue: number | null;
  lastPayment: { amountCents: number; method: string; paidAt: Date } | null;
};

function parseJsonLoose(text: string): any {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = (fenced ? fenced[1] : text).trim();
  const starts = ["{", "["].map((c) => { const i = raw.indexOf(c); return i === -1 ? Infinity : i; });
  const start = Math.min(...starts);
  if (start !== Infinity) {
    try { return JSON.parse(raw.slice(start)); } catch {}
  }
  try { return JSON.parse(raw); } catch { return null; }
}

async function zai() {
  const { default: ZAI } = await import("z-ai-web-dev-sdk");
  return ZAI.create();
}

const ghs = (cents: number) => `GHS ${(cents / 100).toFixed(2)}`;

/** Deterministic single-SMS reminder — composed ONLY from the verified
 *  numbers, progressively shortened until it fits 155 characters. */
function templateDraft(f: FamilyFacts, schoolName: string): string {
  const guardian = f.guardianName || "Parent";
  const school = schoolName || "the school";
  const bal = ghs(f.balanceCents);
  const overdue = f.daysOverdue && f.daysOverdue > 0 ? ` (${f.daysOverdue} days overdue)` : "";
  const candidates = [
    `Dear ${guardian}, ${f.firstName}'s school fee balance is ${bal}${overdue}. Kindly settle at the office or via MoMo. Thank you — ${school}.`,
    `Dear ${guardian}, ${f.firstName}'s fee balance is ${bal}${overdue ? ` (${f.daysOverdue}d overdue)` : ""}. Kindly settle at the office or via MoMo. Thank you — ${school}.`,
    `Dear ${guardian}, ${f.firstName}'s fee balance is ${bal}. Kindly settle at the office or via MoMo. Thank you — ${school}.`,
    `Dear ${guardian}, kindly settle ${f.firstName}'s balance of ${bal} at the office or via MoMo. Thank you.`,
  ];
  for (const c of candidates) if (c.length <= SINGLE_SMS) return c;
  // pathological names/school — trim the shortest variant on a word boundary
  const last = candidates[candidates.length - 1];
  return `${last.slice(0, SINGLE_SMS - 1).replace(/\s+\S*$/, "")}…`;
}

/** Verified per-family billing facts (schoolId-scoped): name + class,
 *  guardian, term balance (billed − discount − paid), oldest unpaid
 *  dueDate → days overdue, and the last payment of the term if any. */
async function loadFamilies(schoolId: string, studentIds: string[], termId: string | null): Promise<FamilyFacts[]> {
  const students = await db.student.findMany({
    where: { id: { in: studentIds }, enrollments: { some: { schoolId, status: "ACTIVE" } } },
    select: {
      id: true, firstName: true, lastName: true, guardianName: true, guardianPhone: true,
      enrollments: { where: { schoolId, status: "ACTIVE" }, select: { classroom: { select: { name: true } } }, take: 1 },
    },
  });
  const byId = new Map(students.map((s) => [s.id, s]));
  const families: FamilyFacts[] = [];
  for (const id of studentIds) {
    const s = byId.get(id);
    if (!s) continue; // not a learner of THIS school — silently dropped
    families.push({
      studentId: s.id,
      name: `${s.firstName} ${s.lastName}`.trim(),
      firstName: s.firstName,
      classroom: s.enrollments[0]?.classroom.name ?? "—",
      guardianName: s.guardianName || "",
      guardianPhone: s.guardianPhone || "",
      balanceCents: 0,
      daysOverdue: null,
      lastPayment: null,
    });
  }
  if (!termId || !families.length) return families;

  const ids = families.map((f) => f.studentId);
  const factsBy = new Map(families.map((f) => [f.studentId, f]));

  // term fee position (written-off invoices don't count — radar parity)
  const invoices = await db.invoice.findMany({
    where: { schoolId, termId, studentId: { in: ids }, status: { not: "WRITTEN_OFF" } },
    select: { studentId: true, totalCents: true, discountCents: true, paidCents: true, dueDate: true },
  });
  const now = Date.now();
  for (const inv of invoices) {
    const f = factsBy.get(inv.studentId);
    if (!f) continue;
    const outstanding = Math.max(0, inv.totalCents - inv.discountCents - inv.paidCents);
    f.balanceCents += outstanding;
    // oldest unpaid due date drives "days overdue" (future due dates → not overdue)
    if (outstanding > 0 && inv.dueDate) {
      const days = Math.floor((now - inv.dueDate.getTime()) / 86400000);
      if (days > 0 && (f.daysOverdue === null || days > f.daysOverdue)) f.daysOverdue = days;
    }
  }

  // last payment on this term's invoices (date + amount + method)
  const payments = await db.payment.findMany({
    where: { schoolId, studentId: { in: ids }, voided: false, invoiceId: { not: null }, invoice: { termId } },
    select: { studentId: true, amountCents: true, method: true, paidAt: true },
    orderBy: { paidAt: "desc" },
  });
  for (const p of payments) {
    const f = p.studentId ? factsBy.get(p.studentId) : undefined;
    if (f && !f.lastPayment) f.lastPayment = { amountCents: p.amountCents, method: p.method, paidAt: p.paidAt };
  }
  return families;
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const body = await req.json().catch(() => ({}));
  const action = String(body?.action ?? "draft");
  if (action !== "draft" && action !== "send") return NextResponse.json({ error: "Unknown action" }, { status: 400 });

  // drafting reads the fee ledger; sending also touches the SMS channel
  const auth = await opsAuth(req, schoolId, "POST", { perms: action === "send" ? ["sms.send", "fees.view"] : ["fees.view"] });
  if (!auth.ok) return auth.res;

  try {
    if (action === "send") return await sendCampaign(schoolId, auth.user.fullName, body);
    const rl = rateLimit(`ai-collections:${auth.user.id}`, 10, 60_000);
    if (!rl.ok) return NextResponse.json({ error: "Too many AI requests — try again shortly." }, { status: 429, headers: { "Retry-After": String(rl.retryAfterS) } });
    return await draftCampaign(schoolId, body);
  } catch (e: any) {
    return NextResponse.json({ error: `Collections campaign failed: ${e?.message ?? "unknown"}` }, { status: 500 });
  }
}

/** One batched LLM call → one gentle single-SMS draft per family,
 *  grounded strictly in the verified numbers; deterministic template
 *  for every learner the AI omits or garbles. */
async function draftCampaign(schoolId: string, body: any) {
  const studentIds = [...new Set<string>(
    (Array.isArray(body?.studentIds) ? body.studentIds : []).map((x: any) => String(x ?? "")).filter(Boolean),
  )].slice(0, MAX_BATCH);
  if (!studentIds.length) return NextResponse.json({ error: `studentIds required (up to ${MAX_BATCH} per call)` }, { status: 400 });

  // the term the bursar is chasing (the tab's selection), defaulting to the current term
  const requestedTermId = typeof body?.termId === "string" && body.termId ? body.termId : null;
  const [school, term] = await Promise.all([
    db.school.findUnique({ where: { id: schoolId }, select: { name: true } }),
    requestedTermId
      ? db.term.findFirst({ where: { id: requestedTermId, academicYear: { schoolId } }, select: { id: true, name: true } })
      : db.term.findFirst({ where: { isCurrent: true, academicYear: { schoolId } }, select: { id: true, name: true } }),
  ]);
  const schoolName = school?.name ?? "the school";

  const families = await loadFamilies(schoolId, studentIds, term?.id ?? null);
  if (!families.length) return NextResponse.json({ error: "No matching learners in this school" }, { status: 404 });

  const payload = {
    school: schoolName,
    term: term?.name ?? "the current term",
    families: families.map((f) => ({
      studentId: f.studentId,
      guardian: f.guardianName || "Parent",
      learner: f.firstName,
      classroom: f.classroom,
      balance: ghs(f.balanceCents),
      daysOverdue: f.daysOverdue,
      lastPayment: f.lastPayment
        ? `${ghs(f.lastPayment.amountCents)} on ${f.lastPayment.paidAt.toISOString().slice(0, 10)} via ${PAYMENT_LABELS[f.lastPayment.method] ?? f.lastPayment.method}`
        : "none this term",
    })),
  };

  const aiDrafts = new Map<string, string>();
  try {
    const client = await zai();
    const completion = await client.chat.completions.create({
      messages: [
        {
          role: "system",
          content:
            `You are the Nyansapo fee-collections assistant for a Ghanaian basic-school bursar (GES context, currency GHS). You write gentle fee-reminder SMS to parents/guardians from VERIFIED billing facts. Tone: warm, respectful, encouraging — Ghanaian politeness ("kindly", "we understand times are hard" where fitting) — never shaming, never demanding (never "pay up"). When a recent part-payment is given, acknowledge it kindly. Each SMS must be at most 155 characters (a single SMS), must offer payment at the school office or via MoMo, and may ONLY use the verified numbers given — never invent amounts, dates or names; restate them exactly. Reply with STRICT JSON only — no prose outside JSON: {"drafts": [{"studentId": "<id>", "body": "<SMS text>"}]} containing exactly one draft for every family in the input.`,
        },
        { role: "user", content: JSON.stringify(payload) },
      ],
      thinking: { type: "disabled" },
    });
    const parsed = parseJsonLoose(completion.choices[0]?.message?.content ?? "");
    if (Array.isArray(parsed?.drafts)) {
      const members = new Set(families.map((f) => f.studentId));
      for (const d of parsed.drafts) {
        const sid = String(d?.studentId ?? "");
        const text = typeof d?.body === "string" ? d.body.trim() : "";
        if (sid && members.has(sid) && text && text.length <= SINGLE_SMS && !aiDrafts.has(sid)) aiDrafts.set(sid, text);
      }
    }
  } catch {
    // AI service down — every family gets the deterministic template below
  }

  const drafts = families.map((f) => ({
    studentId: f.studentId,
    name: f.name,
    classroom: f.classroom,
    guardianPhone: f.guardianPhone,
    balanceCents: f.balanceCents,
    daysOverdue: f.daysOverdue,
    body: aiDrafts.get(f.studentId) ?? templateDraft(f, schoolName),
    source: aiDrafts.has(f.studentId) ? "ai" : "template",
  }));
  return NextResponse.json({ term: term ? { id: term.id, name: term.name } : null, schoolName, drafts });
}

/** Re-verify each learner + guardian phone, sanitize, and send via the
 *  school's SMS channel (credits debited per successful delivery). */
async function sendCampaign(schoolId: string, sentByName: string, body: any) {
  const raw = Array.isArray(body?.messages) ? body.messages : [];
  const messages: { studentId: string; body: string }[] = [];
  const seen = new Set<string>();
  for (const m of raw.slice(0, MAX_BATCH)) {
    const studentId = String(m?.studentId ?? "");
    const text = typeof m?.body === "string" ? m.body.trim().slice(0, SEND_CAP) : "";
    if (!studentId || seen.has(studentId)) continue; // one SMS per family — duplicates never double-charge
    seen.add(studentId);
    messages.push({ studentId, body: text });
  }
  if (!messages.length) return NextResponse.json({ error: `messages required (up to ${MAX_BATCH} per call)` }, { status: 400 });

  const students = await db.student.findMany({
    where: { id: { in: messages.map((m) => m.studentId) }, enrollments: { some: { schoolId, status: "ACTIVE" } } },
    select: { id: true, guardianName: true, guardianPhone: true },
  });
  const byId = new Map(students.map((s) => [s.id, s]));

  let sent = 0;
  const failed: { studentId: string; reason: string }[] = [];
  for (const m of messages) {
    const st = byId.get(m.studentId);
    if (!st) { failed.push({ studentId: m.studentId, reason: "Learner not found in this school" }); continue; }
    if (!st.guardianPhone) { failed.push({ studentId: m.studentId, reason: "No guardian phone on file" }); continue; }
    if (!m.body) { failed.push({ studentId: m.studentId, reason: "Empty message" }); continue; }
    const msg = await sendSms({
      db, schoolId, studentId: st.id,
      recipientName: st.guardianName || "Guardian",
      recipientPhone: st.guardianPhone,
      body: m.body, category: "ARREARS", sentByName,
    });
    if (msg.status === "FAILED") failed.push({ studentId: m.studentId, reason: msg.errorReason ?? "Send failed" });
    else sent++;
  }
  return NextResponse.json({ sent, failed });
}
