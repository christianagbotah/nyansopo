import { PrismaClient } from "@prisma/client";
import { toGhanaIntl } from "@/lib/sms-gateway";
import { providerKey } from "@/lib/provider-keys";

/* ── Wave 96 · The WhatsApp channel — the app Ghanaian parents answer on ──
 * WhatsApp is where Ghana communicates; SMS is the fallback of record. This
 * module mirrors lib/sms.ts provider-for-provider:
 *
 *   · META      — WhatsApp Cloud API (graph.facebook.com). Needs
 *                 WHATSAPP_META_TOKEN + WHATSAPP_META_PHONE_ID (Provider
 *                 Settings page, encrypted at rest — wave-90 seam).
 *   · TWILIO    — Twilio WhatsApp (From/To as whatsapp:+233…). Needs
 *                 WHATSAPP_TWILIO_SID + WHATSAPP_TWILIO_TOKEN + WHATSAPP_TWILIO_FROM.
 *   · SIMULATED — default. A Ghana-format number "delivers"; anything else
 *                 fails — the demo/offline story stays fully walkable.
 *
 * Message records land in the SAME SmsMessage log with channel="WHATSAPP"
 * (the History tab badges them), carry their provider message id in
 * providerRef, and never touch the school's SMS credit balance — WhatsApp
 * bills on the provider side (Meta conversation pricing / Twilio per
 * message), so debiting SMS credits would double-charge.
 *
 * notifyGuardian() is the routing seam every automated event rides: when the
 * school switched WhatsApp on AND prefers it, a reachable WhatsApp number
 * wins; any failure (no number, provider error, invalid format) falls back
 * to the SMS path — a guardian never misses a receipt because a channel was
 * down.
 * ──────────────────────────────────────────────────────────────────────── */

export type WaSendResult = { ok: boolean; ref?: string | null; error?: string };

const GHANA_PHONE_OK = (p: string) => /^\+?233\d{9}$|^0\d{9}$/.test(p.replace(/[\s-]/g, ""));

/** Normalise a Ghana-local or international number to +233XXXXXXXXX (WhatsApp needs intl). */
export function waNormalise(phone: string): string | null {
  const intl = toGhanaIntl(phone);
  return intl ?? null;
}

/** Provider dispatch — one attempt, never throws. */
async function dispatch(
  provider: string,
  args: { to: string; body: string },
): Promise<WaSendResult> {
  const to = waNormalise(args.to);
  if (!to) return { ok: false, error: "Invalid Ghana number format" };

  if (provider === "META") {
    const token = await providerKey("WHATSAPP_META_TOKEN");
    const phoneId = await providerKey("WHATSAPP_META_PHONE_ID");
    if (!token || !phoneId) return { ok: false, error: "WhatsApp Cloud API keys not configured (set WHATSAPP_META_TOKEN / WHATSAPP_META_PHONE_ID on the Provider Settings page)" };
    try {
      const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: to.replace(/^\+/, ""),
          type: "text",
          text: { preview_url: true, body: args.body },
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const json: any = await res.json().catch(() => ({}));
      if (res.ok && json?.messages?.[0]?.id) return { ok: true, ref: json.messages[0].id };
      return { ok: false, error: json?.error?.message ?? `Cloud API HTTP ${res.status}` };
    } catch (e: any) {
      return { ok: false, error: `Cloud API unreachable: ${e?.message ?? "network error"}` };
    }
  }

  if (provider === "TWILIO") {
    const sid = await providerKey("WHATSAPP_TWILIO_SID");
    const token = await providerKey("WHATSAPP_TWILIO_TOKEN");
    const from = await providerKey("WHATSAPP_TWILIO_FROM");
    if (!sid || !token || !from) return { ok: false, error: "Twilio WhatsApp keys not configured (set WHATSAPP_TWILIO_SID / WHATSAPP_TWILIO_TOKEN / WHATSAPP_TWILIO_FROM on the Provider Settings page)" };
    try {
      const form = new URLSearchParams({
        From: from.startsWith("whatsapp:") ? from : `whatsapp:${from}`,
        To: `whatsapp:${to}`,
        Body: args.body,
      });
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization: "Basic " + Buffer.from(`${sid}:${token}`).toString("base64"),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
        signal: AbortSignal.timeout(15_000),
      });
      const json: any = await res.json().catch(() => ({}));
      if (res.ok && json?.sid) return { ok: true, ref: json.sid };
      return { ok: false, error: json?.message ?? `Twilio HTTP ${res.status}` };
    } catch (e: any) {
      return { ok: false, error: `Twilio unreachable: ${e?.message ?? "network error"}` };
    }
  }

  // SIMULATED — a Ghana-format number "delivers"; anything else fails
  return { ok: GHANA_PHONE_OK(args.to), error: "Invalid Ghana number format" };
}

/** Which WhatsApp providers have their keys present (DB row or env) — powers
 *  the Settings status lines and the demo-mode hint. */
export async function waConfiguredStatus(): Promise<{ meta: boolean; twilio: boolean }> {
  const [metaToken, metaPhone, twSid, twToken, twFrom] = await Promise.all([
    providerKey("WHATSAPP_META_TOKEN"),
    providerKey("WHATSAPP_META_PHONE_ID"),
    providerKey("WHATSAPP_TWILIO_SID"),
    providerKey("WHATSAPP_TWILIO_TOKEN"),
    providerKey("WHATSAPP_TWILIO_FROM"),
  ]);
  return {
    meta: !!(metaToken && metaPhone),
    twilio: !!(twSid && twToken && twFrom),
  };
}

export type WhatsAppSendArgs = {
  db: PrismaClient;
  schoolId: string;
  studentId?: string | null;
  recipientName: string;
  recipientPhone: string;
  body: string;
  category: string;
  sentByName?: string;
};

/** Send one WhatsApp message, logging it in the shared message log.
 *  Never debits SMS credits (WhatsApp bills at the provider). Throws never. */
export async function sendWhatsApp({ db, schoolId, studentId, recipientName, recipientPhone, body, category, sentByName }: WhatsAppSendArgs) {
  const setting = await db.smsSetting.findUnique({ where: { schoolId } });
  if (!setting?.waEnabled) {
    return await db.smsMessage.create({
      data: { schoolId, studentId: studentId ?? null, recipientName, recipientPhone, body, category, status: "FAILED", creditsUsed: 0, sentByName: sentByName ?? null, errorReason: "WhatsApp is switched off in SMS Settings.", provider: setting?.waProvider ?? "SIMULATED", channel: "WHATSAPP" },
    });
  }
  const provider = ["META", "TWILIO"].includes(setting.waProvider) ? setting.waProvider : "SIMULATED";
  const result = await dispatch(provider, { to: recipientPhone, body });
  return await db.smsMessage.create({
    data: {
      schoolId, studentId: studentId ?? null, recipientName, recipientPhone, body, category,
      status: result.ok ? "SENT" : "FAILED", creditsUsed: 0,
      sentByName: sentByName ?? null, errorReason: result.ok ? null : result.error ?? "Send failed",
      provider, providerRef: result.ok ? (result.ref ?? null) : null, channel: "WHATSAPP",
    },
  });
}

/** Resolve a student's WhatsApp-reachable number: explicit whatsappPhone first,
 *  guardianPhone second (in Ghana both usually ride the same handset). */
export async function waNumberFor(db: PrismaClient, studentId: string | null | undefined, fallbackPhone: string): Promise<string> {
  if (studentId) {
    try {
      const s = await db.student.findUnique({ where: { id: studentId }, select: { whatsappPhone: true, guardianPhone: true } });
      if (s?.whatsappPhone?.trim()) return s.whatsappPhone.trim();
      if (s?.guardianPhone?.trim()) return s.guardianPhone.trim();
    } catch { /* fall through to the caller's number */ }
  }
  return fallbackPhone;
}

export type NotifyOutcome = Awaited<ReturnType<typeof sendWhatsApp>> & {
  channel: "WHATSAPP" | "SMS";
};

/** The routing seam every automated guardian notification rides.
 *  WhatsApp-first when the school switched it on AND prefers it AND the number
 *  is WhatsApp-reachable; SMS is the universal fallback — a receipt never
 *  silently dies because one channel hiccuped. Returns the winning message
 *  row (same shape as sendSms/sendWhatsApp, so callers read .status directly)
 *  with the winning channel attached for history/telemetry. */
export async function notifyGuardian(args: WhatsAppSendArgs): Promise<NotifyOutcome> {
  const setting = await args.db.smsSetting.findUnique({ where: { schoolId: args.schoolId } });
  const waOn = !!setting?.waEnabled && !!setting?.waPreferred;
  if (waOn) {
    const waNumber = await waNumberFor(args.db, args.studentId, args.recipientPhone);
    const waMsg = await sendWhatsApp({ ...args, recipientPhone: waNumber });
    if (waMsg.status !== "FAILED") return { ...waMsg, channel: "WHATSAPP" };
    // WhatsApp failed (off at provider, bad number, network) → SMS fallback.
    // Import lazily to avoid the circular import (sms.ts pulls whatsapp.ts).
    const { sendSms } = await import("@/lib/sms");
    const smsMsg = await sendSms({ ...args, body: args.body });
    return { ...smsMsg, channel: "SMS" };
  }
  const { sendSms } = await import("@/lib/sms");
  const message = await sendSms(args);
  return { ...message, channel: "SMS" };
}
