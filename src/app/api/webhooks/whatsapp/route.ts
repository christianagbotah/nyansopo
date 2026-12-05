import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { providerKey } from "@/lib/provider-keys";

/* ── Wave 96 · WhatsApp delivery webhooks ─────────────────────────────
 * Both WhatsApp providers confirm delivery with callbacks:
 *
 *   META (WhatsApp Cloud API) — set the callback URL in Meta Business
 *   Manager → WhatsApp → Configuration. GET is the subscription handshake
 *   (hub.mode/hub.verify_token/hub.challenge with WHATSAPP_VERIFY_TOKEN);
 *   POST carries entry[].changes[].value.statuses[] whose id is the
 *   providerRef we stored at send time.
 *
 *   TWILIO — set the "A message changes status" webhook to this same URL;
 *   Twilio posts form-encoded MessageSid (our providerRef) + MessageStatus.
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

export async function POST(req: NextRequest) {
  const contentType = req.headers.get("content-type") ?? "";
  try {
    // Twilio posts application/x-www-form-urlencoded
    if (contentType.includes("form")) {
      const form = await req.formData();
      const sid = String(form.get("MessageSid") ?? "");
      const rawStatus = String(form.get("MessageStatus") ?? "");
      const status = TWILIO_STATUS[rawStatus];
      if (sid && status) await applyStatus(sid, status);
      return NextResponse.json({ ok: true });
    }
    // Meta posts JSON
    const payload: any = await req.json();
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
