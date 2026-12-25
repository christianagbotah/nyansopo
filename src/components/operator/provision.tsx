"use client";
/* ── Wave 145 · Operator provisioning — a school, set up by hand ────────────
 * The signup wizard handles self-service; this is the operator's path for
 * phone-call onboarding and migration projects. One form provisions a
 * dedicated database, control-plane rows and the sign-in index; the
 * administrator's one-time credential is generated server-side and shown
 * exactly once for handover.
 * ──────────────────────────────────────────────────────────────────────── */
import { useMemo, useState } from "react";
import { apiPost } from "@/lib/api";
import { toast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { CheckCircle2, Copy, Database, ExternalLink, Globe, KeyRound, Loader2, PartyPopper, UserPlus } from "lucide-react";
import { cedi, type PlanLite } from "./data";

type ProvisionResult = {
  tenant: { id: string; slug: string; name: string; dbName: string };
  plan: { code: string; name: string };
  credentials: { email: string; password: string; generated: boolean };
  domain: string | null;
  dns: { ok: boolean; pending?: boolean; fullDomain?: string; error?: string } | null;
  trialEnd: string;
};

const GH_REGIONS = [
  "Greater Accra", "Ashanti", "Eastern", "Central", "Western", "Western North", "Volta", "Oti",
  "Northern", "Savannah", "North East", "Upper East", "Upper West", "Bono", "Bono East", "Ahafo",
];

export function ProvisionClient({
  plans, onDone, onOpenClient,
}: {
  plans: PlanLite[];
  onDone: () => Promise<void> | void;
  onOpenClient: (id: string) => void;
}) {
  const [schoolName, setSchoolName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [town, setTown] = useState("");
  const [region, setRegion] = useState("Greater Accra");
  const [planCode, setPlanCode] = useState(plans[0]?.code ?? "starter");
  const [setOwnPassword, setSetOwnPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ProvisionResult | null>(null);

  const slugPreview = useMemo(() => {
    const s = subdomain.trim().toLowerCase() || schoolName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 20);
    return s || "your-school";
  }, [subdomain, schoolName]);

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: `${label} copied` });
    } catch {
      toast({ title: "Copy failed", description: text, variant: "destructive" });
    }
  };

  const submit = async () => {
    setBusy(true);
    try {
      const res = await apiPost<ProvisionResult>("/api/platform/provision", {
        action: "tenant.provision",
        schoolName: schoolName.trim(),
        subdomain: subdomain.trim().toLowerCase() || undefined,
        adminName: adminName.trim(),
        adminEmail: adminEmail.trim().toLowerCase(),
        adminPhone: adminPhone.trim(),
        town: town.trim(),
        region,
        planCode,
        password: setOwnPassword ? password : undefined,
      });
      setResult(res);
      toast({ title: "School provisioned", description: `${res.tenant.name} is live on ${res.plan.name}.` });
      await onDone();
    } catch (e) {
      toast({ title: "Provisioning failed", description: e instanceof Error ? e.message : String(e), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const valid = schoolName.trim().length >= 3 && adminName.trim().length >= 3 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(adminEmail.trim()) && planCode && (!setOwnPassword || password.length >= 8);

  /* ── success panel: the one-time handover ── */
  if (result) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2"><PartyPopper className="size-5 text-primary" /> {result.tenant.name} is live</CardTitle>
          <CardDescription>A dedicated database was cloned, the control plane registered the tenant and the sign-in index routes their accounts. The trial runs to {new Date(result.trialEnd).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl border bg-secondary/40 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold"><KeyRound className="size-4 text-primary" /> Administrator sign-in</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {result.credentials.generated
                ? "This password was generated for you — it is shown ONCE. Copy it and share it securely with the school; they should change it after first sign-in."
                : "The password you set — share it securely with the school."}
            </p>
            <div className="grid gap-2">
              <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2">
                <span className="text-sm flex-1 font-mono truncate">{result.credentials.email}</span>
                <Button size="sm" variant="ghost" className="h-7 gap-1" onClick={() => copy(result.credentials.email, "Email")}><Copy className="size-3.5" /> Copy</Button>
              </div>
              <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2">
                <span className="text-sm flex-1 font-mono truncate">{result.credentials.password}</span>
                <Button size="sm" variant="ghost" className="h-7 gap-1" onClick={() => copy(result.credentials.password, "Password")}><Copy className="size-3.5" /> Copy</Button>
              </div>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-2.5 text-sm">
            <div className="flex items-center gap-2 rounded-lg border p-3"><Database className="size-4 text-muted-foreground" /><span className="font-mono text-xs">{result.tenant.dbName}</span></div>
            <div className="flex items-center gap-2 rounded-lg border p-3"><Globe className="size-4 text-muted-foreground" /><span className="text-xs truncate">{result.domain ?? `${result.tenant.slug} · DNS pending`}</span></div>
            <div className="flex items-center gap-2 rounded-lg border p-3"><CheckCircle2 className="size-4 text-primary" /><span className="text-xs">{result.plan.name} package</span></div>
            <div className="flex items-center gap-2 rounded-lg border p-3"><Badge variant="outline">TRIALING</Badge></div>
          </div>
          {result.dns && !result.dns.ok && (
            <p className="text-xs text-amber-600 dark:text-amber-400">The Cloudflare DNS record could not be created automatically ({result.dns.error ?? "unknown error"}) — create it manually or the school signs in via the platform host.</p>
          )}
          <Separator />
          <div className="flex flex-wrap gap-2">
            <Button className="gap-1.5" onClick={() => onOpenClient(result.tenant.id)}>Open the client <ExternalLink className="size-4" /></Button>
            <Button variant="outline" className="gap-1.5" onClick={() => { setResult(null); setSchoolName(""); setSubdomain(""); setAdminName(""); setAdminEmail(""); setAdminPhone(""); setTown(""); setPassword(""); }}>
              <UserPlus className="size-4" /> Provision another
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid lg:grid-cols-3 gap-5 items-start max-w-5xl">
      <Card className="lg:col-span-2">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">New client school</CardTitle>
          <CardDescription>Everything is created for real — a private database cloned from the template, the sign-in index and the trial on the chosen package.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* school */}
          <section className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">The school</div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="p-school">School name</Label>
                <Input id="p-school" value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="e.g. Adom School of Excellence" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-sub">Web address <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Input id="p-sub" value={subdomain} onChange={(e) => setSubdomain(e.target.value.toLowerCase())} placeholder={slugPreview} className="font-mono text-sm" />
                <p className="text-xs text-muted-foreground">Doubles as the database slug — <span className="font-mono">{slugPreview}</span>. Leave blank to derive it from the name.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-town">Town</Label>
                <Input id="p-town" value={town} onChange={(e) => setTown(e.target.value)} placeholder="e.g. Madina" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-region">Region</Label>
                <Select value={region} onValueChange={setRegion}>
                  <SelectTrigger id="p-region"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {GH_REGIONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </section>
          <Separator />
          {/* administrator */}
          <section className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">The administrator (proprietor)</div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="p-name">Full name</Label>
                <Input id="p-name" value={adminName} onChange={(e) => setAdminName(e.target.value)} placeholder="e.g. Mr. Adom Kwarteng" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-email">Email <span className="text-muted-foreground font-normal">(their sign-in)</span></Label>
                <Input id="p-email" type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="owner@school.edu.gh" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-phone">Phone <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Input id="p-phone" value={adminPhone} onChange={(e) => setAdminPhone(e.target.value)} placeholder="+233 24 000 0000" />
              </div>
            </div>
          </section>
          <Separator />
          {/* security */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">First sign-in</div>
                <p className="text-xs text-muted-foreground mt-1">Generate a strong one-time password, or set one you&apos;ll share.</p>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="p-own-pw" checked={setOwnPassword} onCheckedChange={setSetOwnPassword} aria-label="Set my own password" />
                <Label htmlFor="p-own-pw" className="text-sm">Set my own</Label>
              </div>
            </div>
            {setOwnPassword ? (
              <div className="space-y-1.5">
                <Label htmlFor="p-pw">Password <span className="text-muted-foreground font-normal">(min 8 characters)</span></Label>
                <Input id="p-pw" type="text" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" className="font-mono" />
              </div>
            ) : (
              <div className="rounded-lg border border-dashed bg-secondary/30 p-3 text-xs text-muted-foreground flex items-center gap-2">
                <KeyRound className="size-4 shrink-0" /> A one-time password will be generated and shown once after provisioning.
              </div>
            )}
          </section>
        </CardContent>
      </Card>

      {/* package rail */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Package</CardTitle>
          <CardDescription>The trial starts on this package.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {plans.map((p) => (
            <button
              key={p.code}
              type="button"
              onClick={() => setPlanCode(p.code)}
              className={`w-full flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${planCode === p.code ? "border-primary bg-primary/5" : "hover:bg-secondary/60"}`}
              aria-pressed={planCode === p.code}
            >
              <span className={`grid place-items-center size-5 rounded-full border-2 shrink-0 ${planCode === p.code ? "border-primary" : "border-muted-foreground/40"}`}>
                {planCode === p.code && <span className="size-2.5 rounded-full bg-primary" />}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-medium text-sm">{p.name}</span>
                <span className="block text-xs text-muted-foreground">{p.moduleCount} modules · {cedi(p.pricePerStudentPerTermCents)}/student/term</span>
              </span>
            </button>
          ))}
          {plans.length === 0 && <p className="text-sm text-muted-foreground">Loading the package catalogue…</p>}
          <Button className="w-full mt-2 gap-2" size="lg" disabled={!valid || busy} onClick={submit}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
            {busy ? "Provisioning…" : "Provision the school"}
          </Button>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Creates the database, registers the tenant (TRIALING) and indexes the administrator. DNS automation runs when Cloudflare keys are configured.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
