import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { platformAuth } from "@/lib/platform-auth";
import { PROVIDER_SETTINGS, PROVIDER_KEYS } from "@/lib/provider-registry";
import { providerKey, invalidateProviderKeys } from "@/lib/provider-keys";
import { encryptSecret, maskSecret } from "@/lib/secrets";
import { db } from "@/lib/db";

/* ── Wave 90 · Provider settings API — payment & SMS/OTP keys from the UI ──
 * GET lists every known key with masked value + source (stored | env | none).
 * POST actions: set (encrypt + upsert), clear (delete row), test (live call
 * where the provider offers a cheap validation endpoint — Paystack balance).
 * ──────────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

async function GET_impl(req: NextRequest) {
  const auth = await platformAuth(req);
  if (!auth.ok) return auth.res;
  const rows = await db.providerSetting.findMany();
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const settings = await Promise.all(
    PROVIDER_SETTINGS.map(async (def) => {
      const row = byKey.get(def.key);
      const value = await providerKey(def.key);
      return {
        ...def,
        configured: !!value,
        masked: value ? maskSecret(value) : "",
        source: row ? ("stored" as const) : value ? ("env" as const) : ("none" as const),
        updatedAt: row?.updatedAt ?? null,
        updatedByName: row?.updatedByName ?? null,
      };
    }),
  );
  return NextResponse.json({ settings });
}
export const GET = tenantRoute(GET_impl);

async function POST_impl(req: NextRequest) {
  const auth = await platformAuth(req);
  if (!auth.ok) return auth.res;
  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? "");
  const key = String(body.key ?? "");
  if (!PROVIDER_KEYS.has(key)) return NextResponse.json({ error: `Unknown provider key: ${key}` }, { status: 400 });

  if (action === "set") {
    const value = String(body.value ?? "").trim();
    if (!value) return NextResponse.json({ error: "Value is required" }, { status: 400 });
    if (value.includes("••")) return NextResponse.json({ error: "That looks like a masked value — paste the real key" }, { status: 400 });
    await db.providerSetting.upsert({
      where: { key },
      create: { key, value: encryptSecret(value), updatedById: auth.user.id, updatedByName: auth.user.fullName ?? auth.user.email },
      update: { value: encryptSecret(value), updatedById: auth.user.id, updatedByName: auth.user.fullName ?? auth.user.email },
    });
    invalidateProviderKeys();
    const resolved = await providerKey(key);
    return NextResponse.json({ ok: true, key, masked: maskSecret(resolved ?? value) });
  }

  if (action === "clear") {
    await db.providerSetting.deleteMany({ where: { key } });
    invalidateProviderKeys();
    return NextResponse.json({ ok: true, key, masked: maskSecret((await providerKey(key)) ?? "") });
  }

  if (action === "test") {
    // Paystack exposes a free balance endpoint — the one live validation worth doing.
    if (key === "PAYSTACK_SECRET_KEY") {
      const secret = await providerKey(key);
      if (!secret) return NextResponse.json({ ok: false, error: "No key configured" }, { status: 400 });
      try {
        const res = await fetch("https://api.paystack.co/balance", {
          headers: { authorization: `Bearer ${secret}`, accept: "application/json" },
          signal: AbortSignal.timeout(15_000),
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json?.status === true) {
          const bal = json?.data?.[0]?.balance ? `Balance: ₵${(Number(json.data[0].balance) / 100).toFixed(2)}` : "Key accepted";
          return NextResponse.json({ ok: true, message: bal });
        }
        return NextResponse.json({ ok: false, error: json?.message || `Paystack rejected the key (HTTP ${res.status})` });
      } catch (e: any) {
        return NextResponse.json({ ok: false, error: `Paystack unreachable: ${e?.message ?? "network error"}` });
      }
    }
    const value = await providerKey(key);
    return NextResponse.json({ ok: !!value, message: value ? "Key present — it will be used on the next send/charge" : "No key configured" });
  }

  return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
}
export const POST = tenantRoute(POST_impl);
