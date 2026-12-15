import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { opsAuth } from "@/lib/ops-auth";
import { audit } from "@/lib/audit";
import { hashPassword } from "@/lib/password";
import { getRequestTenant } from "@/lib/tenant-als";
import { control } from "@/lib/control";
import { notifyGuardian } from "@/lib/whatsapp";

// ── PARENT OPEN DAY (wave 124) — bulk guardian portal provisioning ────────
// The parent portal existed but a school could not operationally put 500
// guardians on it: RBAC's user.create is one-by-one with hand-typed
// passwords and manual student ids. This route turns the parents directory
// into an onboarding engine:
//   GET  — the coverage board: guardian groups (keyed by normalised phone),
//          each with wards, portal account state, invite history
//   POST invite  { keys[] } — create PARENT accounts for chosen guardian
//          groups (one account links ALL their children), hashed 6-digit
//          PIN, credentials delivered by WhatsApp (SMS fallback)
//   POST resend  { userId } — new PIN + fresh delivery (also the forgot-
//          password lane)
//   POST revoke  { userId } — remove the account (user row + control-plane
//          index in tenant schools) — the record keeps its audit trail
//
// Login identifier: Ghanaian parents answer phones, not email — accounts
// are keyed to the guardian phone (p<phone>.<school-slug>@nyansapo.gh)
// unless a real guardianEmail is on record. Tenant schools also get a
// control-plane UserIndex row so login routing finds their database.
// ──────────────────────────────────────────────────────────────────────────

/** Ghanaian mobile → E.164-ish digits: "0244 001 118" → "233244001118". */
export function normalizePhone(raw: string): string | null {
  const d = String(raw ?? "").replace(/\D+/g, "");
  if (!d) return null;
  let n = d;
  if (n.startsWith("00233")) n = n.slice(2);
  else if (n.startsWith("233")) n = n;
  else if (n.startsWith("0")) n = `233${n.slice(1)}`;
  // local mobile without the leading 0 (9 digits)
  else if (n.length === 9) n = `233${n}`;
  return /^233\d{9}$/.test(n) ? n : (/^\d{7,15}$/.test(n) ? n : null);
}

const slugPart = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 16) || "school";

/** A readable 6-digit PIN — the digits parents can type on a phone. */
const newPin = () => String(Math.floor(100000 + Math.random() * 900000));

async function GET_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const auth = await opsAuth(req, schoolId, "GET", { perms: ["students.view"] });
  if (!auth.ok) return auth.res;

  const [school, enrollments, parentUsers, inviteMsgs] = await Promise.all([
    db.school.findUnique({ where: { id: schoolId }, select: { id: true, name: true } }),
    db.enrollment.findMany({
      where: { schoolId, status: "ACTIVE" },
      select: {
        studentId: true,
        student: {
          select: {
            id: true, firstName: true, lastName: true, nyansapoIndex: true, status: true,
            guardianName: true, guardianPhone: true, guardianEmail: true,
          },
        },
        classroom: { select: { id: true, name: true } },
      },
    }),
    db.user.findMany({
      where: { schoolId, role: "PARENT" },
      select: { id: true, email: true, fullName: true, phone: true, linkedStudentIds: true, lastLoginAt: true, status: true },
    }),
    db.smsMessage.findMany({
      where: { schoolId, category: "PORTAL_INVITE" },
      select: { recipientPhone: true, sentAt: true, channel: true, status: true },
      orderBy: { sentAt: "desc" },
    }),
  ]);
  if (!school) return NextResponse.json({ error: "School not found" }, { status: 404 });

  // last invite per normalised phone
  const inviteByPhone = new Map<string, { sentAt: Date; channel: string; status: string }>();
  for (const m of inviteMsgs) {
    const p = normalizePhone(m.recipientPhone);
    if (p && !inviteByPhone.has(p)) inviteByPhone.set(p, { sentAt: m.sentAt, channel: m.channel, status: m.status });
  }
  // account lookup by ward (a parent user links children through linkedStudentIds)
  const accountByStudent = new Map<string, { id: string; email: string; lastLoginAt: Date | null; status: string }>();
  for (const u of parentUsers) {
    let ids: string[] = [];
    try { ids = u.linkedStudentIds ? (JSON.parse(u.linkedStudentIds) as string[]) : []; } catch { ids = []; }
    for (const sid of ids) accountByStudent.set(sid, { id: u.id, email: u.email, lastLoginAt: u.lastLoginAt, status: u.status });
  }

  // group ACTIVE learners by normalised guardian phone (on-roll roster only)
  const groups = new Map<string, {
    key: string; phone: string; guardianName: string; email: string | null;
    wards: { id: string; name: string; nyansapoIndex: string; classroom: string }[];
    account: { id: string; email: string; lastLoginAt: Date | null } | null;
    invite: { sentAt: Date; channel: string; status: string } | null;
  }>();
  for (const e of enrollments) {
    const s = e.student;
    if (s.status !== "ACTIVE") continue;
    const phone = normalizePhone(s.guardianPhone);
    if (!phone) continue; // guardians without a usable phone can't be invited
    let g = groups.get(phone);
    if (!g) {
      const inv = inviteByPhone.get(phone) ?? null;
      g = { key: phone, phone, guardianName: s.guardianName || "Guardian", email: s.guardianEmail?.trim() || null, wards: [], account: null, invite: inv };
      groups.set(phone, g);
    }
    if (!g.email && s.guardianEmail?.trim()) g.email = s.guardianEmail.trim();
    g.wards.push({ id: s.id, name: `${s.firstName} ${s.lastName}`, nyansapoIndex: s.nyansapoIndex, classroom: e.classroom.name });
  }
  // resolve accounts + coverage
  let withAccount = 0;
  for (const g of groups.values()) {
    const acc = g.wards.map((w) => accountByStudent.get(w.id)).find(Boolean);
    if (acc) { g.account = acc; withAccount++; }
  }
  const list = [...groups.values()]
    .map((g) => ({ ...g, wards: g.wards.sort((a, b) => a.classroom.localeCompare(b.classroom)) }))
    .sort((a, b) => Number(!!b.account) - Number(!!a.account) || a.guardianName.localeCompare(b.guardianName));

  const learners = enrollments.filter((e) => e.student.status === "ACTIVE").length;
  const covered = list.filter((g) => g.account).reduce((s, g) => s + g.wards.length, 0);
  const noPhone = enrollments.filter((e) => e.student.status === "ACTIVE" && !normalizePhone(e.student.guardianPhone)).length;

  return NextResponse.json({
    school: { id: school.id, name: school.name, slug: slugPart(school.name) },
    groups: list,
    coverage: {
      guardians: list.length,
      withAccount,
      learners,
      learnersCovered: covered,
      noPhone,
      pct: list.length ? Math.round((withAccount / list.length) * 100) : 0,
    },
  });
}
export const GET = tenantRoute(GET_impl);

/* ── helpers shared by invite / resend ─────────────────────────────────── */
async function deliverInvite(opts: {
  schoolId: string; schoolName: string; guardianName: string; phone: string;
  email: string; pin: string; sentByName: string; studentId: string;
}) {
  const body =
    `Good day ${opts.guardianName}. ${opts.schoolName} invites you to the Nyansapo Parent Portal — your private view of your child's fees, receipts, results and school news.\n\n` +
    `Sign in at the Nyansapo app with:\nEmail: ${opts.email}\nPIN: ${opts.pin}\n\n` +
    `Change the PIN after your first sign-in. Keep this message. Medaase.`;
  return notifyGuardian({
    db, schoolId: opts.schoolId, studentId: opts.studentId,
    recipientName: opts.guardianName, recipientPhone: opts.phone,
    body, category: "PORTAL_INVITE", sentByName: opts.sentByName,
  });
}

async function POST_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const body = await req.json().catch(() => ({}));
  const action: string = body.action;
  /* students.manage (not rbac.manage): the head AND class teachers may run
     Parent Open Day — creating portal accounts is roster work, not user
     administration (accounts carry only portal.self, everything is audited,
     and the school's own staff directory stays a super-admin concern) */
  const auth = await opsAuth(req, schoolId, "POST", { perms: ["students.manage"] });
  if (!auth.ok) return auth.res;
  const actor = auth.user;

  const school = await db.school.findUnique({ where: { id: schoolId }, select: { id: true, name: true } });
  if (!school) return NextResponse.json({ error: "School not found" }, { status: 404 });
  const slug = slugPart(school.name);
  const tenant = getRequestTenant();

  /* ── invite — create accounts for the given guardian keys (normalised
     phone numbers; pass ["*"] to invite every group without an account) ── */
  if (action === "invite") {
    let keys: string[] = Array.isArray(body.keys) ? body.keys.map(String) : [];
    // rebuild groups from the roster (server-side truth — the client's list
    // can be stale mid-invite)
    const enrollments = await db.enrollment.findMany({
      where: { schoolId, status: "ACTIVE" },
      select: {
        student: { select: { id: true, firstName: true, lastName: true, guardianName: true, guardianPhone: true, guardianEmail: true, status: true } },
      },
    });
    const byPhone = new Map<string, { name: string; email: string | null; ids: string[] }>();
    for (const e of enrollments) {
      const s = e.student;
      if (s.status !== "ACTIVE") continue;
      const p = normalizePhone(s.guardianPhone);
      if (!p) continue;
      let g = byPhone.get(p);
      if (!g) { g = { name: s.guardianName || "Guardian", email: s.guardianEmail?.trim() || null, ids: [] }; byPhone.set(p, g); }
      if (!g.email && s.guardianEmail?.trim()) g.email = s.guardianEmail.trim();
      g.ids.push(s.id);
    }
    if (keys.includes("*")) {
      const existing = new Set(
        (await db.user.findMany({ where: { schoolId, role: "PARENT" }, select: { linkedStudentIds: true } }))
          .flatMap((u) => { try { return u.linkedStudentIds ? (JSON.parse(u.linkedStudentIds) as string[]) : []; } catch { return []; } }),
      );
      keys = [...byPhone.entries()].filter(([, g]) => !g.ids.some((id) => existing.has(id))).map(([p]) => p);
    }

    const invited: { email: string; name: string; wards: number }[] = [];
    const skipped: { name: string; reason: string }[] = [];
    for (const key of keys) {
      const g = byPhone.get(key);
      if (!g) { skipped.push({ name: key, reason: "No matching guardian on the roster" }); continue; }
      const email = (g.email?.includes("@") ? g.email : `p${key}.${slug}@nyansapo.gh`).trim().toLowerCase();
      const exists = await db.user.findUnique({ where: { email } });
      if (exists) { skipped.push({ name: g.name, reason: `Account ${email} already exists` }); continue; }
      const pin = newPin();
      const user = await db.user.create({
        data: {
          email, password: await hashPassword(pin), fullName: g.name, phone: key,
          role: "PARENT", title: `Parent — ${g.ids.length} ward${g.ids.length > 1 ? "s" : ""}`, schoolId,
          linkedStudentIds: JSON.stringify(g.ids),
        },
      });
      /* tenant schools: login routing needs the control-plane index —
         without it the email falls through to the main database at sign-in
         and the account can never be found */
      if (tenant) {
        await control.userIndex.create({ data: { email, tenantId: tenant.tenant.id, userId: user.id, role: "PARENT" } }).catch(() => null);
      }
      const msg = await deliverInvite({
        schoolId, schoolName: school.name, guardianName: g.name, phone: key,
        email, pin, sentByName: actor.fullName, studentId: g.ids[0],
      });
      await audit({
        schoolId, actor, action: "CREATE", entityType: "User", entityId: user.id, entityLabel: email, req,
        summary: `Parent Open Day — portal account for ${g.name} (${key}, ${g.ids.length} ward${g.ids.length > 1 ? "s" : ""}) ${msg.status === "FAILED" ? "created but the invite FAILED to deliver" : `invite sent via ${msg.channel}`}`,
        after: { email, wards: g.ids.length, channel: msg.channel, delivered: msg.status },
      });
      invited.push({ email, name: g.name, wards: g.ids.length });
    }
    return NextResponse.json({
      invited, skipped,
      message: invited.length
        ? `${invited.length} guardian account${invited.length > 1 ? "s" : ""} created — credentials sent by WhatsApp (SMS fallback)${skipped.length ? `, ${skipped.length} skipped` : ""}`
        : `No new accounts — ${skipped.length} skipped (already invited or not on the roster)`,
    });
  }

  /* ── resend — fresh PIN + fresh delivery (the forgot-password lane) ── */
  if (action === "resend") {
    const target = await db.user.findFirst({ where: { id: String(body.userId ?? ""), schoolId, role: "PARENT" } });
    if (!target) return NextResponse.json({ error: "Parent account not found" }, { status: 404 });
    const phone = normalizePhone(target.phone ?? body.phone ?? "");
    if (!phone) return NextResponse.json({ error: "This account has no usable phone on record" }, { status: 400 });
    let ids: string[] = [];
    try { ids = target.linkedStudentIds ? (JSON.parse(target.linkedStudentIds) as string[]) : []; } catch { ids = []; }
    if (!ids.length) return NextResponse.json({ error: "This account has no wards linked — re-invite the guardian instead" }, { status: 400 });
    const pin = newPin();
    await db.user.update({ where: { id: target.id }, data: { password: await hashPassword(pin) } });
    const guardian = await db.student.findUnique({ where: { id: ids[0] }, select: { guardianName: true } });
    const msg = await deliverInvite({
      schoolId, schoolName: school.name, guardianName: guardian?.guardianName || target.fullName,
      phone, email: target.email, pin, sentByName: actor.fullName, studentId: ids[0],
    });
    await audit({
      schoolId, actor, action: "UPDATE", entityType: "User", entityId: target.id, entityLabel: target.email, req,
      summary: `Parent Open Day — PIN reset & invite re-sent to ${target.fullName} (${target.email}) via ${msg.channel}${msg.status === "FAILED" ? " — DELIVERY FAILED" : ""}`,
    });
    return NextResponse.json({ ok: true, message: msg.status === "FAILED" ? "New PIN set but the message FAILED to deliver — check SMS settings/credits" : `New PIN sent to ${target.fullName} via ${msg.channel}` });
  }

  /* ── revoke — remove the account; the audit trail keeps the history ── */
  if (action === "revoke") {
    const target = await db.user.findFirst({ where: { id: String(body.userId ?? ""), schoolId, role: "PARENT" } });
    if (!target) return NextResponse.json({ error: "Parent account not found" }, { status: 404 });
    await db.user.delete({ where: { id: target.id } });
    if (tenant) await control.userIndex.deleteMany({ where: { email: target.email, tenantId: tenant.tenant.id } }).catch(() => null);
    await audit({
      schoolId, actor, action: "DELETE", entityType: "User", entityId: target.id, entityLabel: target.email, req,
      summary: `Parent Open Day — portal access revoked for ${target.fullName} (${target.email})`,
    });
    return NextResponse.json({ ok: true, message: `Access revoked — ${target.fullName} can sign in again after a fresh invite` });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
export const POST = tenantRoute(POST_impl);
