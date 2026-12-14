import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { platformAuth } from "@/lib/platform-auth";
import { createTermInvoice, SAAS_CHANNELS, type SaasChannel } from "@/lib/saas";
import { db } from "@/lib/db";

/* ── Wave 90 · Platform billing console API ──────────────────────────────
 * Plans, subscriptions, invoices and payments for Nyansapo-as-a-business.
 * Platform-operator gated. One route, action-dispatched POST (house style).
 * Money is integer GHS pesewas throughout.
 * ──────────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

// platform-operator gated — this response carries every school's subscription,
// invoice ledger and the platform's financial summary; a parent/teacher account
// must never see it (was an unauthenticated GET — closed in the
// production-readiness audit).
async function GET_impl(req: NextRequest) {
  const auth = await platformAuth(req);
  if (!auth.ok) return auth.res;

  const [plans, subscriptions, invoices, schoolCount] = await Promise.all([
    db.saasPlan.findMany({ orderBy: { sortOrder: "asc" } }),
    db.saasSubscription.findMany({ include: { school: { select: { id: true, name: true, code: true } }, plan: true }, orderBy: { createdAt: "asc" } }),
    db.saasInvoice.findMany({ include: { payments: true, subscription: { include: { plan: true } } }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.school.count(),
  ]);
  const paid = invoices.filter((i) => i.status === "PAID");
  const summary = {
    schools: schoolCount,
    activeSubscriptions: subscriptions.filter((s) => s.status === "ACTIVE").length,
    trialing: subscriptions.filter((s) => s.status === "TRIALING").length,
    overdueInvoices: invoices.filter((i) => i.status === "SENT" && i.dueAt && i.dueAt.getTime() < Date.now()).length,
    collectedTermCents: paid.reduce((a, i) => a + i.amountCents, 0),
    outstandingCents: invoices.filter((i) => ["SENT", "OVERDUE"].includes(i.status)).reduce((a, i) => a + i.amountCents, 0),
  };
  const schoolNames = new Map(subscriptions.map((s) => [s.schoolId, s.school.name]));
  return NextResponse.json({ plans, subscriptions, invoices, summary, schoolNames: Object.fromEntries(schoolNames), channels: SAAS_CHANNELS });
}
export const GET = tenantRoute(GET_impl);

async function POST_impl(req: NextRequest) {
  const auth = await platformAuth(req);
  if (!auth.ok) return auth.res;
  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? "");

  // ── plans ──
  if (action === "plan.upsert") {
    const code = String(body.code ?? "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
    const name = String(body.name ?? "").trim();
    const price = Math.max(0, Math.round(Number(body.pricePerStudentPerTermCents) || 0));
    if (!code || !name) return NextResponse.json({ error: "code and name are required" }, { status: 400 });
    const features = Array.isArray(body.features) ? body.features.map(String) : [];
    const data = {
      code, name,
      description: String(body.description ?? ""),
      pricePerStudentPerTermCents: price,
      trialDays: Math.max(0, Math.round(Number(body.trialDays) || 0)),
      maxStudents: body.maxStudents ? Math.round(Number(body.maxStudents)) : null,
      features: JSON.stringify(features),
      active: body.active !== false,
      sortOrder: Number(body.sortOrder) || 0,
    };
    const plan = body.id
      ? await db.saasPlan.update({ where: { id: String(body.id) }, data })
      : await db.saasPlan.create({ data });
    return NextResponse.json({ plan });
  }

  // ── subscription lifecycle ──
  if (action === "sub.activate") {
    const schoolId = String(body.schoolId ?? "");
    const planId = String(body.planId ?? "");
    const plan = await db.saasPlan.findUnique({ where: { id: planId } });
    if (!plan) return NextResponse.json({ error: "Plan not found" }, { status: 404 });
    const now = new Date();
    const periodEnd = new Date(now.getTime() + 120 * 24 * 60 * 60 * 1000); // one term
    const sub = await db.saasSubscription.upsert({
      where: { schoolId },
      create: { schoolId, planId, status: "ACTIVE", currentPeriodStart: now, currentPeriodEnd: periodEnd },
      update: { planId, status: "ACTIVE", currentPeriodStart: now, currentPeriodEnd: periodEnd, graceUntil: null, cancelledAt: null, note: body.note ?? null },
    });
    const invoice = await createTermInvoice({ schoolId, subscriptionId: sub.id, termLabel: body.termLabel });
    return NextResponse.json({ subscription: sub, invoice });
  }

  if (action === "sub.start-trial") {
    const schoolId = String(body.schoolId ?? "");
    const plan = body.planId
      ? await db.saasPlan.findUnique({ where: { id: String(body.planId) } })
      : await db.saasPlan.findFirst({ where: { active: true, code: "starter" } });
    if (!plan) return NextResponse.json({ error: "Plan not found" }, { status: 404 });
    const now = new Date();
    const sub = await db.saasSubscription.upsert({
      where: { schoolId },
      create: { schoolId, planId: plan.id, status: "TRIALING", currentPeriodStart: now, currentPeriodEnd: new Date(now.getTime() + plan.trialDays * 864e5) },
      update: { planId: plan.id, status: "TRIALING", currentPeriodStart: now, currentPeriodEnd: new Date(now.getTime() + plan.trialDays * 864e5), graceUntil: null, cancelledAt: null },
    });
    return NextResponse.json({ subscription: sub });
  }

  if (action === "sub.extend-grace") {
    const schoolId = String(body.schoolId ?? "");
    const days = Math.max(1, Math.round(Number(body.days) || 14));
    const base = new Date();
    const sub = await db.saasSubscription.update({
      where: { schoolId },
      data: { status: "PAST_DUE", graceUntil: new Date(base.getTime() + days * 864e5) },
    });
    return NextResponse.json({ subscription: sub });
  }

  if (action === "sub.cancel") {
    const sub = await db.saasSubscription.update({
      where: { schoolId: String(body.schoolId ?? "") },
      data: { status: "CANCELLED", cancelledAt: new Date() },
    });
    return NextResponse.json({ subscription: sub });
  }

  // ── invoices & payments ──
  if (action === "invoice.create") {
    const invoice = await createTermInvoice({ schoolId: String(body.schoolId ?? ""), termLabel: body.termLabel, note: body.note });
    if (!invoice) return NextResponse.json({ error: "No plan/subscription for this school" }, { status: 400 });
    return NextResponse.json({ invoice });
  }

  if (action === "invoice.mark-paid") {
    const invoice = await db.saasInvoice.findUnique({ where: { id: String(body.invoiceId ?? "") } });
    if (!invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    if (invoice.status === "PAID") return NextResponse.json({ error: "Invoice already paid" }, { status: 400 });
    const requestedChannel = String(body.channel);
    const channel: SaasChannel = (SAAS_CHANNELS as readonly string[]).includes(requestedChannel) ? requestedChannel as SaasChannel : "MOMO";
    const amountCents = Math.round(Number(body.amountCents) || invoice.amountCents);
    const [payment, updated] = await db.$transaction([
      db.saasPayment.create({
        data: { invoiceId: invoice.id, amountCents, channel, reference: body.reference ? String(body.reference) : null, recordedByName: auth.user.fullName ?? auth.user.email },
      }),
      db.saasInvoice.update({ where: { id: invoice.id }, data: { status: "PAID", paidAt: new Date() } }),
    ]);
    if (invoice.subscriptionId) {
      const now = new Date();
      await db.saasSubscription.update({
        where: { id: invoice.subscriptionId },
        data: { status: "ACTIVE", graceUntil: null, currentPeriodStart: now, currentPeriodEnd: new Date(now.getTime() + 120 * 864e5) },
      });
    }
    return NextResponse.json({ payment, invoice: updated });
  }

  if (action === "invoice.void") {
    const updated = await db.saasInvoice.update({
      where: { id: String(body.invoiceId ?? "") },
      data: { status: "VOID" },
    });
    return NextResponse.json({ invoice: updated });
  }

  return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
}
export const POST = tenantRoute(POST_impl);
