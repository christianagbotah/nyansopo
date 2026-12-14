import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { sortClassrooms } from "@/lib/classes";
import { db } from "@/lib/db";
import { opsAuth } from "@/lib/ops-auth";
import { sendSms, sendAutomated, renderTemplate } from "@/lib/sms";
import { publicInvoiceUrl } from "@/lib/urls";
import { sendWhatsApp, waConfiguredStatus, waNumberFor } from "@/lib/whatsapp";
import { gatewayConfigStatus } from "@/lib/sms-gateway";
import { audit } from "@/lib/audit";
import { canAny } from "@/lib/rbac";

// ── GET /api/school/[id]/ops/sms — settings, templates, history, audiences ──
async function GET_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const auth = await opsAuth(req, schoolId, "GET", { perms: ["sms.view"] });
  if (!auth.ok) return auth.res;
  const school = await db.school.findUnique({ where: { id: schoolId } });
  const curTerm = await db.term.findFirst({ where: { isCurrent: true, academicYear: { schoolId } } });
  const termName = curTerm?.name ?? "the term";
  const schoolName = school?.name ?? "the school";

  const url = new URL(req.url);
  const category = url.searchParams.get("category") ?? undefined;

  const setting = await db.smsSetting.findUnique({ where: { schoolId } });
  const templates = await db.smsTemplate.findMany({ where: { schoolId }, orderBy: { name: "asc" } });
  const messages = await db.smsMessage.findMany({
    where: { schoolId, ...(category && category !== "all" ? { category } : {}) },
    orderBy: { sentAt: "desc" },
    take: 60,
  });
  const total = await db.smsMessage.count({ where: { schoolId } });
  const delivered = await db.smsMessage.count({ where: { schoolId, status: "DELIVERED" } });

  // audiences: classes for targeted sending
  const classrooms =sortClassrooms(await db.classroom.findMany({ where: { schoolId }, }));
  const enrolled = await db.enrollment.findMany({ where: { schoolId, status: "ACTIVE" }, include: { student: true, classroom: true } });
  const automations = await db.smsAutomation.findMany({ where: { schoolId }, orderBy: { createdAt: "asc" } });

  // arrears audience (current term)
  const term = await db.term.findFirst({ where: { isCurrent: true, academicYear: { schoolId } } });
  let arrearsCount = 0;
  if (term) {
    const overdueInvoices = await db.invoice.findMany({ where: { schoolId, termId: term.id } });
    arrearsCount = overdueInvoices.filter((i) => i.totalCents - i.discountCents - i.paidCents > 0).length;
  }

  return NextResponse.json({
    gateway: await gatewayConfigStatus(),
    waStatus: await waConfiguredStatus(),
    setting: setting ? {
      provider: setting.provider, senderId: setting.senderId, credits: setting.credits,
      autoFeeReminders: setting.autoFeeReminders, autoAbsenceAlerts: setting.autoAbsenceAlerts,
      autoPaymentReceipts: setting.autoPaymentReceipts, autoLessonNoteAlerts: setting.autoLessonNoteAlerts,
      // per-event notification gates (iEduPro parity)
      evtInvoicePaid: setting.evtInvoicePaid, evtDailyFeesPaid: setting.evtDailyFeesPaid,
      evtLearnerBilled: setting.evtLearnerBilled, evtLearnerPresent: setting.evtLearnerPresent,
      evtLearnerAbsent: setting.evtLearnerAbsent, evtResultsPublished: setting.evtResultsPublished,
      evtPaymentReceipt: setting.evtPaymentReceipt, evtOverpaymentCredit: setting.evtOverpaymentCredit,
      // wave 96 — the WhatsApp channel
      waEnabled: setting.waEnabled, waProvider: setting.waProvider, waPreferred: setting.waPreferred,
    } : null,
    templates: templates.map((t) => ({ id: t.id, name: t.name, category: t.category, body: t.body, isDefault: t.isDefault })),
    messages: messages.map((m) => ({ id: m.id, recipientName: m.recipientName, recipientPhone: m.recipientPhone, body: m.body, category: m.category, status: m.status, sentByName: m.sentByName, sentAt: m.sentAt, errorReason: m.errorReason, channel: m.channel })),
    stats: { total, delivered, deliveredRate: total ? Math.round((delivered / total) * 100) : 0, credits: setting?.credits ?? 0 },
    classes: classrooms.map((c) => ({ id: c.id, name: c.name, learners: enrolled.filter((e) => e.classroomId === c.id).length })),
    guardians: enrolled.length,
    arrearsCount,
    automations: automations.map((a) => ({ id: a.id, name: a.name, trigger: a.trigger, recipients: a.recipients, body: a.body, offsetDays: a.offsetDays, active: a.active, lastRunAt: a.lastRunAt, sentCount: a.sentCount })),
  });
}
export const GET = tenantRoute(GET_impl);

// ── POST /api/school/[id]/ops/sms ──
async function POST_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const body = await req.json().catch(() => ({}));
  const action: string = body.action;
  const auth = await opsAuth(req, schoolId, "POST", { perms: ["sms.send"] });
  if (!auth.ok) return auth.res;
  const user = auth.user;

  if (action === "save-settings") {
    const { provider, senderId, autoFeeReminders, autoAbsenceAlerts, autoPaymentReceipts, autoLessonNoteAlerts, waEnabled, waProvider, waPreferred } = body;
    const existing = await db.smsSetting.findUnique({ where: { schoolId } });
    // per-event gates: preserve the stored value when the caller omits the key
    // (legacy save-settings callers — smoke suites, provider switches — must
    // not silently disable notifications they never touched)
    const evtFields = [
      "evtInvoicePaid", "evtDailyFeesPaid", "evtLearnerBilled", "evtLearnerPresent",
      "evtLearnerAbsent", "evtResultsPublished", "evtPaymentReceipt", "evtOverpaymentCredit",
    ] as const;
    const evtData: Record<string, boolean> = {};
    for (const f of evtFields) {
      if (body[f] !== undefined) evtData[f] = Boolean(body[f]);
    }
    const data = {
      provider: ["ARKESEL", "TERMII", "HUBTEL"].includes(provider) ? provider : "SIMULATED", senderId: senderId ?? "NYANSAPO",
      autoFeeReminders: !!autoFeeReminders, autoAbsenceAlerts: !!autoAbsenceAlerts, autoPaymentReceipts: !!autoPaymentReceipts,
      // lesson-note toggle: preserve the stored value when the caller omits it
      ...(autoLessonNoteAlerts !== undefined ? { autoLessonNoteAlerts: !!autoLessonNoteAlerts } : existing ? {} : { autoLessonNoteAlerts: true }),
      // wave 96 — WhatsApp toggles: preserve stored values when omitted (legacy callers)
      ...(waEnabled !== undefined ? { waEnabled: !!waEnabled } : existing ? {} : { waEnabled: false }),
      ...(waProvider !== undefined ? { waProvider: ["META", "TWILIO"].includes(waProvider) ? waProvider : "SIMULATED" } : existing ? {} : { waProvider: "SIMULATED" }),
      ...(waPreferred !== undefined ? { waPreferred: !!waPreferred } : existing ? {} : { waPreferred: true }),
      ...evtData,
    };
    const setting = existing
      ? await db.smsSetting.update({ where: { schoolId }, data })
      : await db.smsSetting.create({
          data: {
            ...data, schoolId,
            // sensible per-event defaults for a brand-new settings row
            evtInvoicePaid: evtData.evtInvoicePaid ?? true, evtDailyFeesPaid: evtData.evtDailyFeesPaid ?? true,
            evtLearnerBilled: evtData.evtLearnerBilled ?? true, evtLearnerPresent: evtData.evtLearnerPresent ?? false,
            evtLearnerAbsent: evtData.evtLearnerAbsent ?? true, evtResultsPublished: evtData.evtResultsPublished ?? true,
            evtPaymentReceipt: evtData.evtPaymentReceipt ?? true, evtOverpaymentCredit: evtData.evtOverpaymentCredit ?? true,
          },
        });
    return NextResponse.json({ setting });
  }

  if (action === "topup") {
    // wave 87 — minting SMS credits is a finance action, not a send action:
    // bursar-level permission required, and every top-up lands in the audit
    // trail so free credits can never be self-granted silently.
    if (!canAny(user.permissions, ["fees.manage"])) {
      return NextResponse.json({ error: "Forbidden — only the finance office (fees.manage) can top up SMS credits" }, { status: 403 });
    }
    const credits = Math.max(1, Math.floor(Number(body.credits) || 500));
    const before = await db.smsSetting.findUnique({ where: { schoolId } });
    const setting = await db.smsSetting.upsert({ where: { schoolId }, update: { credits: { increment: credits } }, create: { schoolId, credits } });
    await audit({
      schoolId, actor: user, action: "ADJUST", entityType: "SmsSetting", entityId: schoolId, req,
      summary: `SMS credits topped up: +${credits} (balance ${before?.credits ?? 0} → ${setting.credits})`,
      before: before ? { credits: before.credits } : null,
      after: { credits: setting.credits },
    });
    return NextResponse.json({ credits: setting.credits });
  }

  if (action === "save-template") {
    const { id, name, category, body: tplBody } = body;
    if (!name || !tplBody) return NextResponse.json({ error: "Name and body are required" }, { status: 400 });
    const data = { name, category: category ?? "GENERAL", body: tplBody };
    let tpl;
    if (id) {
      // wave 87 — school-scoped update: a template id from another school must 404
      const existing = await db.smsTemplate.findUnique({ where: { id } });
      if (!existing || existing.schoolId !== schoolId) return NextResponse.json({ error: "Template not found" }, { status: 404 });
      tpl = await db.smsTemplate.update({ where: { id }, data });
    } else {
      tpl = await db.smsTemplate.create({ data: { ...data, schoolId } });
    }
    return NextResponse.json({ template: tpl });
  }

  if (action === "delete-template") {
    // wave 87 — school-scoped delete (was an unscoped delete-by-id)
    const tpl = await db.smsTemplate.findUnique({ where: { id: body.id } });
    if (!tpl || tpl.schoolId !== schoolId) return NextResponse.json({ error: "Template not found" }, { status: 404 });
    await db.smsTemplate.delete({ where: { id: tpl.id } });
    return NextResponse.json({ ok: true });
  }

  // ── automation rules (iedupro parity) ──────────────────
  const TRIGGERS = ["PAYMENT_RECEIVED", "INVOICE_ISSUED", "ABSENCE_MARKED", "RESULTS_PUBLISHED", "BILL_REMINDER"];
  if (action === "save-automation") {
    const { id, name, trigger, recipients, body: ruleBody, offsetDays } = body;
    if (!name?.trim() || !ruleBody?.trim()) return NextResponse.json({ error: "Rule name and message body are required" }, { status: 400 });
    if (!TRIGGERS.includes(trigger)) return NextResponse.json({ error: "Unknown trigger" }, { status: 400 });
    const data = {
      name: String(name).trim(), trigger, recipients: recipients ?? "GUARDIANS",
      body: String(ruleBody), offsetDays: Number.isFinite(Number(offsetDays)) ? Number(offsetDays) : 0,
    };
    const a = id ? await db.smsAutomation.update({ where: { id }, data }) : await db.smsAutomation.create({ data: { ...data, schoolId } });
    return NextResponse.json({ automation: a });
  }

  if (action === "toggle-automation") {
    const a = await db.smsAutomation.findUnique({ where: { id: body.id } });
    if (!a || a.schoolId !== schoolId) return NextResponse.json({ error: "Rule not found" }, { status: 404 });
    const updated = await db.smsAutomation.update({ where: { id: a.id }, data: { active: !a.active } });
    return NextResponse.json({ automation: updated });
  }

  if (action === "delete-automation") {
    const a = await db.smsAutomation.findUnique({ where: { id: body.id } });
    if (!a || a.schoolId !== schoolId) return NextResponse.json({ error: "Rule not found" }, { status: 404 });
    await db.smsAutomation.delete({ where: { id: a.id } });
    return NextResponse.json({ ok: true });
  }

  // run a BILL_REMINDER rule now: unpaid current-term invoices due within |offsetDays|
  if (action === "run-automation") {
    const a = await db.smsAutomation.findUnique({ where: { id: body.id } });
    if (!a || a.schoolId !== schoolId) return NextResponse.json({ error: "Rule not found" }, { status: 404 });
    if (a.trigger !== "BILL_REMINDER") return NextResponse.json({ error: "Only bill-reminder rules can be run manually — others fire on their events" }, { status: 400 });
    const term = await db.term.findFirst({ where: { isCurrent: true, academicYear: { schoolId } } });
    if (!term) return NextResponse.json({ error: "No current term" }, { status: 400 });
    const school = await db.school.findUnique({ where: { id: schoolId } });
    const invoices = await db.invoice.findMany({ where: { schoolId, termId: term.id, status: { in: ["UNPAID", "PARTIAL", "OVERDUE"] } }, include: { student: true } });
    const horizon = Date.now() + Math.max(0, a.offsetDays) * 864e5;
    const due = invoices.filter((i) => {
      const bal = i.totalCents - i.discountCents - i.paidCents;
      return bal > 0 && (!i.dueDate || i.dueDate.getTime() <= horizon);
    });
    if (!due.length) return NextResponse.json({ sent: 0, failed: 0, message: "No invoices due within the rule window — nothing to send." });
    const setting = await db.smsSetting.findUnique({ where: { schoolId } });
    if (setting && setting.credits < due.length) return NextResponse.json({ error: `Not enough credits (${setting.credits} left, ${due.length} needed)` }, { status: 400 });
    let sent = 0, failed = 0;
    for (const inv of due) {
      const s = inv.student;
      const msg = await sendAutomated({
        db, schoolId, trigger: "BILL_REMINDER", rule: a,
        defaultBody: `Friendly reminder: {student}'s term balance is {balance}. Kindly settle at the office or via MoMo. Thank you — {school}.`,
        vars: {
          student: `${s.firstName} ${s.lastName}`, school: school?.name ?? "the school",
          balance: `₵${((inv.totalCents - inv.discountCents - inv.paidCents) / 100).toFixed(2)}`,
          date: new Date().toLocaleDateString("en-GB"), term: term.name,
        },
        studentId: s.id, recipientName: s.guardianName, recipientPhone: s.guardianPhone, sentByName: user.fullName,
      });
      if (msg.status === "FAILED") failed++; else sent++;
    }
    await db.smsAutomation.update({ where: { id: a.id }, data: { lastRunAt: new Date() } });
    return NextResponse.json({ sent, failed });
  }

  // wave 96 — test-send one WhatsApp message from the settings card (channel
  // check without an audience). Returns the logged message so the UI can show
  // the provider verdict honestly.
  if (action === "test-whatsapp") {
    const to = String(body.to ?? "").trim();
    const text = String(body.body ?? "").trim() || `WhatsApp test from ${ (await db.school.findUnique({ where: { id: schoolId } }))?.name ?? "Nyansapo" } — if you can read this, the channel is live.`;
    if (!to) return NextResponse.json({ error: "A phone number is required" }, { status: 400 });
    const msg = await sendWhatsApp({ db, schoolId, recipientName: "WhatsApp test", recipientPhone: to, body: text, category: "TEST", sentByName: user.fullName });
    return NextResponse.json({ message: { id: msg.id, status: msg.status, channel: msg.channel, errorReason: msg.errorReason, provider: msg.provider } });
  }

  if (action === "send") {
    const { audience, body: message, templateId, channel: sendChannel = "SMS" } = body; // audience: ALL | ARREARS | CLASS:<id> | CUSTOM — channel: SMS | WHATSAPP | AUTO (wave 96)
    let text = message;
    if (!text && templateId) {
      const tpl = await db.smsTemplate.findUnique({ where: { id: templateId } });
      if (tpl) text = tpl.body;
    }
    if (!text) return NextResponse.json({ error: "Message body is required" }, { status: 400 });

    // resolve recipients
    let recipients: { studentId: string; name: string; guardianName: string; guardianPhone: string; classroom: string; balanceCents?: number; invoiceId?: string }[] = [];
    const enrolled = await db.enrollment.findMany({ where: { schoolId, status: "ACTIVE" }, include: { student: true, classroom: true } });
    if (audience === "ALL") {
      recipients = enrolled.map((e) => ({ studentId: e.studentId, name: `${e.student.firstName} ${e.student.lastName}`, guardianName: e.student.guardianName, guardianPhone: e.student.guardianPhone, classroom: e.classroom.name }));
    } else if (audience?.startsWith("CLASS:")) {
      const clsId = audience.slice(6);
      recipients = enrolled.filter((e) => e.classroomId === clsId).map((e) => ({ studentId: e.studentId, name: `${e.student.firstName} ${e.student.lastName}`, guardianName: e.student.guardianName, guardianPhone: e.student.guardianPhone, classroom: e.classroom.name }));
    } else if (audience?.startsWith("STUDENTS:")) {
      // CI3 bulk- invoice SMS: a hand-picked list of learner ids (bulk manage bar)
      const ids = audience.slice(9).split(",").filter(Boolean);
      const term = await db.term.findFirst({ where: { isCurrent: true, academicYear: { schoolId } } });
      const invoices = term ? await db.invoice.findMany({ where: { schoolId, termId: term.id, studentId: { in: ids } } }) : [];
      const owed = new Map(invoices.map((i) => [i.studentId, i.totalCents - i.discountCents - i.paidCents]));
      recipients = enrolled
        .filter((e) => ids.includes(e.studentId))
        .map((e) => ({ studentId: e.studentId, name: `${e.student.firstName} ${e.student.lastName}`, guardianName: e.student.guardianName, guardianPhone: e.student.guardianPhone, classroom: e.classroom.name, balanceCents: owed.get(e.studentId) ?? 0 }));
    } else if (audience === "ARREARS") {
      const term = await db.term.findFirst({ where: { isCurrent: true, academicYear: { schoolId } } });
      if (!term) return NextResponse.json({ error: "No current term" }, { status: 400 });
      const invoices = await db.invoice.findMany({ where: { schoolId, termId: term.id }, orderBy: { createdAt: "asc" }, include: { student: true } });
      const classByStudent: Record<string, string> = {};
      enrolled.forEach((e) => (classByStudent[e.studentId] = e.classroom.name));
      // wave 100 — the oldest unpaid invoice per debtor backs the {link}
      // placeholder: a guardian tapping the message opens THAT statement
      const oldestOwing = new Map<string, string>();
      for (const i of invoices) {
        if (i.totalCents - i.discountCents - i.paidCents <= 0) continue;
        if (!oldestOwing.has(i.studentId)) oldestOwing.set(i.studentId, i.id);
      }
      recipients = invoices
        .filter((i) => i.totalCents - i.discountCents - i.paidCents > 0)
        .map((i) => ({ studentId: i.studentId, name: `${i.student.firstName} ${i.student.lastName}`, guardianName: i.student.guardianName, guardianPhone: i.student.guardianPhone, classroom: classByStudent[i.studentId] ?? "", balanceCents: i.totalCents - i.discountCents - i.paidCents, invoiceId: oldestOwing.get(i.studentId) }));
    } else if (audience?.startsWith("PHONE:")) {
      // wave 92 — alumni outreach: raw `phone|name` pairs. Graduates are off
      // the roll, so the roll-based audiences never reach them; the alumni
      // register dials straight into the phone book instead.
      const pairs = audience.slice(6).split(";").filter(Boolean);
      recipients = pairs.map((p) => {
        const [phone, name] = p.split("|");
        const label = name?.trim() || "Alumnus";
        // studentId left unset — alumni are registry learners, not roll rows,
        // and a "" would violate the SmsMessage→Student FK
        return { studentId: undefined as unknown as string, name: label, guardianName: label, guardianPhone: (phone ?? "").trim(), classroom: "Alumni" };
      }).filter((r) => !!r.guardianPhone);
    } else {
      return NextResponse.json({ error: "Unknown audience" }, { status: 400 });
    }
    if (!recipients.length) return NextResponse.json({ error: "No recipients found for this audience" }, { status: 400 });

    const school = await db.school.findUnique({ where: { id: schoolId } });
    const term = await db.term.findFirst({ where: { isCurrent: true, academicYear: { schoolId } } });
    const schoolName = school?.name ?? "the school";
    const termName = term?.name ?? "the term";

    const setting = await db.smsSetting.findUnique({ where: { schoolId } });
    const waOnly = sendChannel === "WHATSAPP";
    if (!waOnly && setting && setting.credits < recipients.length) {
      return NextResponse.json({ error: `Not enough credits (${setting.credits} left, ${recipients.length} needed) — top up first.` }, { status: 400 });
    }

    let sent = 0, failed = 0, waSent = 0, smsSent = 0;
    for (const r of recipients) {
      const rendered = renderTemplate(text, {
        student: r.name, school: schoolName, class: r.classroom, guardian: r.guardianName,
        balance: r.balanceCents !== undefined ? `₵${(r.balanceCents / 100).toFixed(2)}` : "",
        amount: r.balanceCents !== undefined ? `₵${(r.balanceCents / 100).toFixed(2)}` : "",
        term: termName, date: new Date().toLocaleDateString("en-GB"), message: "",
        // wave 100 — {link} renders the public statement of the learner's
        // oldest unpaid invoice; empty when the deployment has no public base
        link: r.invoiceId ? publicInvoiceUrl(r.invoiceId) ?? "" : "",
      });
      // wave 96 — channel routing: WHATSAPP dials the student's WhatsApp number;
      // AUTO is WhatsApp-first with SMS fallback; SMS stays the classic path.
      let msg;
      if (waOnly || sendChannel === "AUTO") {
        const waNumber = await waNumberFor(db, r.studentId, r.guardianPhone);
        msg = await sendWhatsApp({ db, schoolId, studentId: r.studentId, recipientName: r.guardianName, recipientPhone: waNumber, body: rendered, category: "ANNOUNCEMENT", sentByName: user.fullName });
        if (msg.status !== "FAILED" && msg.channel === "WHATSAPP") waSent++;
        else if (sendChannel === "AUTO" && msg.status === "FAILED") {
          // WhatsApp failed → SMS fallback so the broadcast still lands
          msg = await sendSms({ db, schoolId, studentId: r.studentId, recipientName: r.guardianName, recipientPhone: r.guardianPhone, body: rendered, category: "ANNOUNCEMENT", sentByName: user.fullName });
          if (msg.status !== "FAILED") smsSent++;
        }
      } else {
        msg = await sendSms({ db, schoolId, studentId: r.studentId, recipientName: r.guardianName, recipientPhone: r.guardianPhone, body: rendered, category: "ANNOUNCEMENT", sentByName: user.fullName });
        if (msg.status !== "FAILED") smsSent++;
      }
      // promote FEES reminders to the right category when triggered from arrears
      if ((audience === "ARREARS" || audience?.startsWith("STUDENTS:")) && msg.status !== "FAILED") {
        await db.smsMessage.update({ where: { id: msg.id }, data: { category: "FEES" } });
      }
      if (msg.status === "FAILED") failed++; else sent++;
    }
    return NextResponse.json({ sent, failed, waSent, smsSent });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
export const POST = tenantRoute(POST_impl);
