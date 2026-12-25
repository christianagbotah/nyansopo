import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { platformAuth } from "@/lib/platform-auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { audit } from "@/lib/audit";
import { parseJsonBody } from "@/lib/api-helpers";

/* ── Wave 145 · Operator profile & security ──────────────────────────────
 * The operator portal's account page: the platform operator (SYSTEM_ADMIN)
 * updates their own contact details and rotates their password. The user row
 * lives in the platform's main database (no tenant claim on their session),
 * so `db` here resolves to the platform database directly.
 *
 *   GET                        → the operator's current profile row
 *   POST  profile.update       → fullName / phone / title
 *   POST  password.change      → verify current, hash the new (scrypt)
 *
 * Password changes never invalidate live sessions (the signed cookie carries
 * only the user id) — this matches the school-side behaviour.
 * ──────────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

const ProfileBody = z.object({
  action: z.literal("profile.update"),
  fullName: z.string().trim().min(3, "Your full name is required"),
  phone: z.string().trim().max(24).catch(""),
  title: z.string().trim().max(80).catch(""),
});

const PasswordBody = z.object({
  action: z.literal("password.change"),
  currentPassword: z.string().min(1, "Enter your current password"),
  newPassword: z.string().min(8, "The new password must be at least 8 characters"),
});

export async function GET(req: NextRequest) {
  const auth = await platformAuth(req);
  if (!auth.ok) return auth.res;
  if (auth.user.role !== "SYSTEM_ADMIN")
    return NextResponse.json({ error: "Platform operator access only" }, { status: 403 });
  const u = await db.user.findUnique({
    where: { id: auth.user.id },
    select: {
      id: true, email: true, fullName: true, phone: true, title: true, role: true,
      lastLoginAt: true, createdAt: true,
    },
  });
  if (!u) return NextResponse.json({ error: "Account not found" }, { status: 404 });
  return NextResponse.json({ profile: u });
}

export async function POST(req: NextRequest) {
  const auth = await platformAuth(req);
  if (!auth.ok) return auth.res;
  if (auth.user.role !== "SYSTEM_ADMIN")
    return NextResponse.json({ error: "Platform operator access only" }, { status: 403 });

  // one discriminated parse — the body stream is read exactly once (an
  // earlier action-sneak-peek + a second parse left the stream drained)
  const parsed = await parseJsonBody(req, z.discriminatedUnion("action", [ProfileBody, PasswordBody]));
  if (!parsed.ok) return parsed.res;

  if (parsed.data.action === "profile.update") {
    const { fullName, phone, title } = parsed.data;
    const updated = await db.user.update({
      where: { id: auth.user.id },
      data: { fullName, phone: phone || null, title: title || null },
      select: { id: true, email: true, fullName: true, phone: true, title: true, role: true, lastLoginAt: true, createdAt: true },
    });
    await audit({
      schoolId: "",
      actor: { id: auth.user.id, fullName: auth.user.fullName, role: auth.user.role },
      action: "PROFILE_UPDATE",
      entityType: "user",
      entityId: auth.user.id,
      entityLabel: auth.user.email,
      summary: "Platform operator updated their profile",
      req,
    });
    return NextResponse.json({ profile: updated });
  }

  // parsed.data.action === "password.change"
  const { currentPassword, newPassword } = parsed.data;
  const u = await db.user.findUnique({ where: { id: auth.user.id }, select: { password: true } });
  if (!u || !(await verifyPassword(u.password, currentPassword))) {
    return NextResponse.json({ error: "Your current password is not correct" }, { status: 400 });
  }
  if (currentPassword === newPassword) {
    return NextResponse.json({ error: "The new password must be different from the current one" }, { status: 400 });
  }
  await db.user.update({ where: { id: auth.user.id }, data: { password: await hashPassword(newPassword) } });
  await audit({
    schoolId: "",
    actor: { id: auth.user.id, fullName: auth.user.fullName, role: auth.user.role },
    action: "PASSWORD_CHANGE",
    entityType: "user",
    entityId: auth.user.id,
    entityLabel: auth.user.email,
    summary: "Platform operator changed their password",
    req,
  });
  return NextResponse.json({ ok: true });
}
