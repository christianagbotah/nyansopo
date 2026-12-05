"use client";
// ── Wave 90 · Provider Settings — payment & SMS/OTP API keys from the UI ──
// The platform operator pastes keys from the Paystack / Flutterwave / Hubtel /
// Arkesel / Termii dashboards; they are stored AES-256-GCM encrypted and every
// integration picks them up on the next send/charge (env vars stay as fallback).
import { useEffect, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";
import { ModuleHeader, LoadingBlock } from "@/components/ui-helpers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { KeyRound, CreditCard, MessageSquareText, CheckCircle2, Save, Trash2, PlugZap, Globe } from "lucide-react";

type SettingRow = {
  key: string; label: string; group: "Payments" | "SMS & OTP" | "WhatsApp" | "Domain";
  placeholder: string; kind: "secret" | "id"; hint?: string;
  configured: boolean; masked: string; source: "stored" | "env" | "none";
  updatedAt: string | null; updatedByName: string | null;
};

export function ProviderSettings() {
  const [rows, setRows] = useState<SettingRow[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = () => {
    apiGet<{ settings: SettingRow[] }>("/api/admin/providers")
      .then((d) => setRows(d.settings))
      .catch((e) => toast({ title: "Load failed", description: e.message, variant: "destructive" }));
  };
  useEffect(load, []);

  async function save(key: string) {
    const value = (drafts[key] ?? "").trim();
    if (!value) return toast({ title: "Paste the key first", variant: "destructive" });
    setBusy(key);
    try {
      await apiPost("/api/admin/providers", { action: "set", key, value });
      toast({ title: "Key saved", description: "Encrypted — integrations pick it up on the next send/charge." });
      setDrafts((d) => ({ ...d, [key]: "" }));
      load();
    } catch (e: any) {
      toast({ title: "Save failed", description: e?.message, variant: "destructive" });
    } finally { setBusy(null); }
  }

  async function clear(key: string) {
    setBusy(key + ":clear");
    try {
      await apiPost("/api/admin/providers", { action: "clear", key });
      toast({ title: "Key removed", description: "Falls back to the server env var if one is set." });
      load();
    } catch (e: any) {
      toast({ title: "Remove failed", description: e?.message, variant: "destructive" });
    } finally { setBusy(null); }
  }

  async function test(key: string) {
    setBusy(key + ":test");
    try {
      const r = await apiPost<{ ok: boolean; message?: string; error?: string }>("/api/admin/providers", { action: "test", key });
      toast(r.ok
        ? { title: "Connection OK", description: r.message }
        : { title: "Test failed", description: r.error, variant: "destructive" });
    } catch (e: any) {
      toast({ title: "Test failed", description: e?.message, variant: "destructive" });
    } finally { setBusy(null); }
  }

  if (!rows) return <LoadingBlock label="Loading provider settings…" />;
  const groups = ["Payments", "SMS & OTP", "WhatsApp", "Domain"] as const;
  const icon = (g: string) => (g === "Payments" ? <CreditCard className="size-4" /> : g === "Domain" ? <Globe className="size-4" /> : <MessageSquareText className="size-4" />);

  return (
    <div>
      <ModuleHeader
        title="Provider Settings"
        description="Payment gateways and SMS/OTP providers — paste your API keys here; they are stored encrypted and used immediately. Environment variables remain the fallback."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        {groups.map((g) => (
          <section key={g} className="rounded-xl border bg-card p-4 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              {icon(g)}
              <h2 className="text-base font-semibold">{g}</h2>
              <Badge variant="secondary" className="ml-auto">{rows.filter((r) => r.group === g).filter((r) => r.configured).length}/{rows.filter((r) => r.group === g).length} configured</Badge>
            </div>
            <div className="space-y-5">
              {rows.filter((r) => r.group === g).map((r) => (
                <div key={r.key} className="rounded-lg border bg-background/50 p-4">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <KeyRound className="size-4 text-muted-foreground" />
                    <span className="text-sm font-medium">{r.label}</span>
                    <Badge variant={r.source === "stored" ? "default" : r.source === "env" ? "secondary" : "outline"} className="ml-auto">
                      {r.source === "stored" ? "Stored (encrypted)" : r.source === "env" ? "Server env" : "Not set"}
                    </Badge>
                  </div>
                  {r.configured && (
                    <p className="mb-2 text-xs text-muted-foreground">
                      <CheckCircle2 className="mr-1 inline size-3 text-primary" />
                      {r.masked}{r.updatedByName ? ` · saved by ${r.updatedByName}` : ""}
                    </p>
                  )}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      type={r.kind === "secret" ? "password" : "text"}
                      placeholder={r.placeholder}
                      value={drafts[r.key] ?? ""}
                      onChange={(e) => setDrafts((d) => ({ ...d, [r.key]: e.target.value }))}
                      autoComplete="off"
                      className="min-h-11"
                    />
                    <Button size="sm" className="min-h-11 sm:shrink-0" disabled={busy === r.key} onClick={() => save(r.key)}>
                      <Save className="mr-1 size-4" /> Save
                    </Button>
                    {r.key === "PAYSTACK_SECRET_KEY" && (
                      <Button size="sm" variant="outline" className="min-h-11 sm:shrink-0" disabled={busy === r.key + ":test"} onClick={() => test(r.key)}>
                        <PlugZap className="mr-1 size-4" /> Test
                      </Button>
                    )}
                    {r.source === "stored" && (
                      <Button size="sm" variant="ghost" className="min-h-11 sm:shrink-0 text-destructive" disabled={busy === r.key + ":clear"} onClick={() => clear(r.key)}>
                        <Trash2 className="mr-1 size-4" /> Remove
                      </Button>
                    )}
                  </div>
                  {r.hint && <p className="mt-1.5 text-xs text-muted-foreground">{r.hint}</p>}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        OTP codes ride the same SMS gateways — configure Hubtel SMS, Arkesel or Termii above and one-time codes deliver through them.
        Webhook URLs for the payment gateways are shown in each school&apos;s Payments console.
      </p>
    </div>
  );
}
