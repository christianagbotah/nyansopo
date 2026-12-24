import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { effectivePermissions, parseRolePerms, landingFor, ROLE_LEVELS } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import { hashPassword, isHashed, verifyPassword } from "@/lib/password";
import { mintSessionToken, SESSION_COOKIE, SESSION_TTL_S } from "@/lib/session-token";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { resolveTenantByEmail, enterTenantSession } from "@/lib/tenant";
import { control } from "@/lib/control";
import { parseJsonBody } from "@/lib/api-helpers";

/* ── Wave 82 · Login hardening ──────────────────────────────────────────
 * POST: IP rate-limited (10 attempts / 5 min), password verified via scrypt
 * (legacy plaintext rows upgrade transparently on the first good login),
 * session minted as an HTTP-only signed cookie, and the event — success or
 * failure — lands in the audit trail. Generic error copy either way so the
 * endpoint never confirms which emails exist.
 *
 * Wave 132 · account lockout: 5 consecutive wrong passwords for ONE user
 * lock that account 15 minutes regardless of source IP (the IP limiter
 * alone is bypassed by distributed brute force). Enumeration discipline:
 * probes and wrong passwords ALWAYS get the generic 401; only a CORRECT
 * password during a lock learns the account is locked (423) — the holder
 * of the right password is the legitimate user who needs to know.
 * DELETE: clears the cookie (the logout endpoint the client's sign-out calls).
 * ──────────────────────────────────────────────────────────────────── */

const LOGIN_LIMIT = 10;
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const ACCOUNT_LOCK_THRESHOLD = 5;
const ACCOUNT_LOCK_MS = 15 * 60 * 1000;

function secureCookies(req: NextRequest): boolean {
  return req.headers.get("x-forwarded-proto") === "https";
}

export async function POST(req: NextRequest) {
  const ip = clientIp(req);
  const rl = rateLimit(`login:${ip}`, LOGIN_LIMIT, LOGIN_WINDOW_MS);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Too many sign-in attempts. Try again in about ${Math.ceil(rl.retryAfterS / 60)} minute${Math.ceil(rl.retryAfterS / 60) === 1 ? "" : "s"}.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterS) } }
    );
  }

  // zod gate: malformed JSON or non-string fields now 400 instead of 500
  const LoginBody = z.object({
    email: z.string().transform((s) => s.trim().toLowerCase()),
    password: z.string(),
  });
  const parsed = await parseJsonBody(req, LoginBody);
  if (!parsed.ok) return parsed.res;

  try {
    const { email: ident, password } = parsed.data;
    // ── platform operator usernames ── the Lightworld platform console
    // (nyansapoadmin.lightworldtech.com) signs in with a bare username
    // ("lightworld") as well as an email — the control plane's alias table
    // maps it onto the platform-staff account BEFORE the tenant routing. An
    // unknown username stays as typed: the user lookup below then misses and
    // answers with the same generic 401 an unknown email gets (enumeration
    // discipline is preserved — a probe never learns whether a username,
    // email or account exists).
    let cleanEmail = ident;
    if (!ident.includes("@")) {
      const alias = await control.operatorAlias
        .findUnique({ where: { username: ident } })
        .catch(() => null);
      if (alias) cleanEmail = alias.email.trim().toLowerCase();
    }
    // ── wave 111 · SaaS login routing ── whose database holds this account?
    // The control plane's email→tenant index answers; customer-school emails
    // route the request into the school's own database before the user row is
    // even loaded (every subsequent `db` call — lookup, password migration,
    // audit — lands there). Unknown emails fall through to the main database
    // exactly as before: platform staff, association officers, demo accounts.
    const resolved = await resolveTenantByEmail(cleanEmail).catch(() => null);
    let tenantId: string | null = null;
    if (resolved?.tenant) {
      if (resolved.tenant.status === "SUSPENDED") {
        return NextResponse.json({ error: "Your school's Nyansapo account is suspended. Contact support." }, { status: 403 });
      }
      tenantId = resolved.tenant.id;
      enterTenantSession(resolved.tenant);
    }
    const user = await db.user.findUnique({
      where: { email: cleanEmail },
      include: { associationNode: true, school: true, schoolGroup: { include: { schools: true } } },
    });
    const ok = !!user && (await verifyPassword(user.password, String(password ?? "")));
    if (!user || !ok) {
      // wave 132 — count consecutive failures on the account and lock at the
      // threshold. Locked accounts do not extend the lock on further wrong
      // passwords (the window stands), and every branch returns the SAME
      // generic copy so probes learn nothing.
      if (user && (!user.lockedUntil || user.lockedUntil.getTime() <= Date.now())) {
        const failed = (user.failedLogins ?? 0) + 1;
        if (failed >= ACCOUNT_LOCK_THRESHOLD) {
          await db.user.update({
            where: { id: user.id },
            data: { failedLogins: 0, lockedUntil: new Date(Date.now() + ACCOUNT_LOCK_MS) },
          });
          await audit({
            schoolId: user.schoolId ?? "",
            actor: { id: user.id, fullName: user.fullName, role: user.role },
            action: "LOCK",
            entityType: "auth",
            entityId: user.id,
            entityLabel: user.email,
            summary: `Account locked for 15 minutes after ${ACCOUNT_LOCK_THRESHOLD} failed sign-in attempts`,
            req,
          });
        } else {
          await db.user.update({ where: { id: user.id }, data: { failedLogins: failed } });
        }
      }
      await audit({
        schoolId: user?.schoolId ?? "",
        actor: { id: user?.id ?? null, fullName: cleanEmail || "(blank email)", role: null },
        action: "LOGIN",
        entityType: "auth",
        entityId: user?.id ?? null,
        entityLabel: cleanEmail || null,
        summary: `Failed sign-in attempt from ${ip}`,
        req,
      });
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }
    // correct password — but a live lock still refuses (only the rightful
    // user ever sees this message; probes above stayed generic)
    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      const mins = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      return NextResponse.json(
        { error: `Too many failed attempts — this account is locked for ${mins} more minute${mins === 1 ? "" : "s"}. Ask an administrator to unlock it, or try again later.` },
        { status: 423 }
      );
    }
    if (user.status === "SUSPENDED") {
      return NextResponse.json({ error: "This account is suspended. Contact your administrator." }, { status: 403 });
    }

    // transparent migration: pre-wave-82 plaintext rows hash on first good login
    const data: { lastLoginAt: Date; password?: string; failedLogins?: number; lockedUntil?: null } = { lastLoginAt: new Date() };
    if (!isHashed(user.password)) data.password = await hashPassword(String(password));
    // wave 132 — a successful sign-in clears the failure counter and any
    // expired lock residue
    if (user.failedLogins !== 0 || user.lockedUntil) {
      data.failedLogins = 0;
      data.lockedUntil = null;
    }

    await db.user.update({ where: { id: user.id }, data });

    await audit({
      schoolId: user.schoolId ?? "",
      actor: { id: user.id, fullName: user.fullName, role: user.role },
      action: "LOGIN",
      entityType: "auth",
      entityId: user.id,
      entityLabel: user.email,
      summary: `Signed in from ${ip}`,
      req,
    });

    // role configuration for this school (wave 10): tuned system roles + custom roles
    const cfg = user.schoolId ? await db.roleConfig.findFirst({ where: { schoolId: user.schoolId, role: user.role, active: true } }) : null;
    const configPerms = cfg ? parseRolePerms(cfg.permissions) : null;

    const res = NextResponse.json({
      user: {
        id: user.id, email: user.email, fullName: user.fullName, phone: user.phone,
        role: user.role, title: user.title,
        associationNodeId: user.associationNodeId,
        schoolGroupId: user.schoolGroupId,
        schoolId: user.schoolId,
        associationNodeName: user.associationNode?.name ?? null,
        schoolName: user.school?.name ?? null,
        groupName: user.schoolGroup?.name ?? null,
        permissions: effectivePermissions(user.role, user.permissionsJson, configPerms),
        roleLabel: cfg?.label ?? null,
        roleLevel: cfg?.level ?? ROLE_LEVELS[user.role] ?? null,
        roleBackoffice: cfg?.isCustom ? true : undefined,
        landingModule: landingFor(user.role, cfg?.landingModule ?? null),
        staffId: user.staffId ?? null,
        studentId: user.studentId ?? null,
      },
    });
    res.cookies.set(SESSION_COOKIE, mintSessionToken(user.id, tenantId), {
      httpOnly: true,
      sameSite: "lax",
      secure: secureCookies(req),
      path: "/",
      maxAge: SESSION_TTL_S,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}

/** Logout — clears the session cookie. Best-effort from the client store. */
export async function DELETE(req: NextRequest) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies(req),
    path: "/",
    maxAge: 0,
  });
  return res;
}
