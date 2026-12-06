import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { db } from "@/lib/db";
import { providerKey } from "@/lib/provider-keys";

/* ── Wave 96 · WhatsApp delivery webhooks ─────────────────────────────
 * Both WhatsApp providers confirm delivery with callbacks:
 *
 *   META (WhatsApp Cloud API) — set the callback URL in Meta Business
 *   Manager → WhatsApp → Configuration. GET is the subscription handshake
 *   (hub.mode/hub.verify_token/hub.challenge with WHATSAPP_VERIFY_TOKEN);
 *   POST carries entry[].changes[].value.statuses[] whose id is the
 *   providerRef we stored at send time. When WHATSAPP_META_APP_SECRET is
 *   configured the x-hub-signature-256 header (HMAC-SHA256 over the raw
 *   body) is verified and mismatches are dropped — production-readiness
 *   hardening so a forged callback cannot flip delivery states.
 *
 *   TWILIO — set the "A message changes status" webhook to this same URL;
 *   Twilio posts form-encoded MessageSid (our providerRef) + MessageStatus.
 *   When WHATSAPP_TWILIO_TOKEN is configured the X-Twilio-Signature header
 *   (HMAC-SHA1/base64 over URL + sorted params) is verified the same way.
 *
 * Every callback maps a provider status onto the shared SmsMessage.status
 * (SENT | DELIVERED | FAILED — read receipts are recorded but not surfaced
 * as a separate state). Unknown refs are ignored 200 — the webhook must
 * never 500 on a provider's retry. */
const META_STATUS: Record<string, string> = {
  sent: "SENT",
  delivered: "DELIVERED",
  read: "DELIVERED",
  failed: "FAILED",
  deleted: "FAILED",
};
const TWILIO_STATUS: Record<string, string> = {
  queued: "SENT", sent: "SENT", sending: "SENT",
  delivered: "DELIVERED", read: "DELIVERED",
  failed: "FAILED", undelivered: "FAILED",
};

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge") ?? "";
  const expected = (await providerKey("WHATSAPP_VERIFY_TOKEN")) ?? "";
  // no verify token configured → refuse every handshake (a stray crawler must
  // not be able to enumerate); Meta retries until the operator sets the key.
  if (mode === "subscribe" && expected && token === expected) {
    return new NextResponse(challenge, { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

async function applyStatus(ref: string, status: string) {
  if (!ref || !status) return;
  // scope to WhatsApp rows only — an SMS gateway ref must never be touched
  await db.smsMessage.updateMany({
    where: { providerRef: ref, channel: "WHATSAPP" },
    data: { status },
  });
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export async function POST(req: NextRequest) {
  const raw = await req.text();
  const contentType = req.headers.get("content-type") ?? "";
  try {
    // Twilio posts application/x-www-form-urlencoded
    if (contentType.includes("form")) {
      // signature verification: X-Twilio-Signature = base64(HMAC-SHA1(authToken,
      // fullUrl + sorted "k=v" params concatenated)) — enforced only when the
      // auth token is configured, so an operator without the key loses nothing.
      const twilioToken = await providerKey("WHATSAPP_TWILIO_TOKEN");
      if (twilioToken) {
        const sig = req.headers.get("x-twilio-signature") ?? "";
        const params = new URLSearchParams(raw);
        const plaintext = new URL(req.url).toString() + Array.from(params.keys()).sort().map((k) => `${k}${params.get(k) ?? ""}`).join("");
        const expected = createHmac("sha1", twilioToken).update(plaintext).digest("base64");
        if (!sig || !safeEqual(sig, expected)) {
          return NextResponse.json({ ok: false, error: "invalid twilio signature" }, { status: 403 });
        }
      }
      const form = new URLSearchParams(raw);
      const sid = String(form.get("MessageSid") ?? "");
      const rawStatus = String(form.get("MessageStatus") ?? "");
      const status = TWILIO_STATUS[rawStatus];
      if (sid && status) await applyStatus(sid, status);
      return NextResponse.json({ ok: true });
    }
    // Meta posts JSON — x-hub-signature-256 = "sha256=" + hex(HMAC-SHA256(raw
    // body, WHATSAPP_META_APP_SECRET)) when the app secret is configured.
    const metaSecret = await providerKey("WHATSAPP_META_APP_SECRET");
    if (metaSecret) {
      const sigHeader = req.headers.get("x-hub-signature-256") ?? "";
      const expected = "sha256=" + createHmac("sha256", metaSecret).update(raw).digest("hex");
      if (!sigHeader || !safeEqual(sigHeader, expected)) {
        return NextResponse.json({ ok: false, error: "invalid meta signature" }, { status: 403 });
      }
    }
    const payload: any = JSON.parse(raw);
    for (const entry of payload?.entry ?? []) {
      for (const change of entry?.changes ?? []) {
        for (const s of change?.value?.statuses ?? []) {
          const status = META_STATUS[String(s?.status ?? "")];
          if (s?.id && status) await applyStatus(String(s.id), status);
        }
      }
    }
    return NextResponse.json({ ok: true });
  } catch {
    // malformed callbacks still 200 — providers retry on non-2xx and a poison
    // payload must not wedge their queue
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
