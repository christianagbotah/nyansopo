"use client";
// ── Wave 91 · Self-service signup — choose a package, no payment upfront ──
// A proprietor creates account + school in one flow and lands inside a
// full-featured trial. The trial clock + enforcement live in lib/saas.ts.
// Wave 113: `initialPlanCode` lets the landing's pricing cards open the
// wizard with that package already selected.
import { useEffect, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";
import { useStore, type ModuleId } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { CheckCircle2, ArrowLeft, ArrowRight, Rocket } from "lucide-react";

type Plan = { id: string; code: string; name: string; description: string; pricePerStudentPerTermCents: number; trialDays: number; features: string[] };
type PlansPayload = { plans: Plan[]; term?: string; trialEndsAt?: string | null };

const REGIONS = [
  "Greater Accra", "Ashanti", "Eastern", "Central", "Western", "Western North", "Volta", "Oti",
  "Northern", "Savannah", "North East", "Upper East", "Upper West", "Bono", "Bono East", "Ahafo",
];

export function SignupWizard({ open, onOpenChange, initialPlanCode }: { open: boolean; onOpenChange: (o: boolean) => void; initialPlanCode?: string }) {
  const { setSession, setSchools, setModule } = useStore();
  const [step, setStep] = useState(0);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [trialEndsAt, setTrialEndsAt] = useState<Date | null>(null);
  const [planId, setPlanId] = useState("");
  const [busy, setBusy] = useState(false);

  // account + school
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [town, setTown] = useState("");
  const [region, setRegion] = useState("Greater Accra");
  // wave 92 — tenant web address (adomschool → adomschool-nyansapo.lightworldtech.com)
  const [subdomain, setSubdomain] = useState("");
  const [avail, setAvail] = useState<{ state: "idle" | "checking" | "ok" | "bad"; reason?: string; fullDomain?: string }>({ state: "idle" });

  useEffect(() => {
    const slug = subdomain.trim().toLowerCase();
    if (!slug) { setAvail({ state: "idle" }); return; }
    setAvail({ state: "checking" });
    const t = setTimeout(() => {
      apiGet<any>(`/api/public/subdomain?slug=${encodeURIComponent(slug)}`)
        .then((r) => setAvail(r.available ? { state: "ok", fullDomain: r.fullDomain } : { state: "bad", reason: r.reason }))
        .catch(() => setAvail({ state: "idle" }));
    }, 450);
    return () => clearTimeout(t);
  }, [subdomain]);

  useEffect(() => {
    if (!open) return;
    apiGet<PlansPayload>("/api/public/plans")
      .then((d) => {
        setPlans(d.plans);
        setTrialEndsAt(d.trialEndsAt ? new Date(d.trialEndsAt) : null);
        setPlanId((prev) => {
          if (prev) return prev;
          const wanted = d.plans.find((p) => p.code === initialPlanCode);
          return wanted?.id ?? d.plans[0]?.id ?? "";
        });
      })
      .catch(() => setPlans([{ id: "", code: "trial", name: "Free trial", description: "Full access during your trial", pricePerStudentPerTermCents: 0, trialDays: 30, features: [] }]));
  }, [open, initialPlanCode]);

  async function submit() {
    setBusy(true);
    try {
      const res = await apiPost<{ user: any; dns?: any }>(`/api/onboard`, { fullName, email, phone, password, schoolName, town, region, planId, subdomain: subdomain.trim().toLowerCase() || undefined });
      if (res.dns?.pending) toast({ title: "Web address reserved", description: `${res.dns.fullDomain ?? subdomain} activates once Cloudflare keys are added (Provider Settings).` });
      setSession(res.user);
      const ctx = await apiGet<any>(`/api/context`);
      setSchools(ctx.schools);
      setModule("setup" as ModuleId);
      onOpenChange(false);
      toast({ title: `Akwaaba, ${fullName.split(" ")[0]}!`, description: "Your school is ready — let's finish setting it up." });
    } catch (e: any) {
      toast({ title: "Signup failed", description: e?.message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  const canNext = step === 0 ? fullName.trim().length >= 3 && /[^@\s]+@[^@\s]+\.[^@\s]+/.test(email) && password.length >= 8 : true;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 pr-8 text-xl"><Rocket className="size-5 shrink-0 text-primary" /> Create your school — free trial</DialogTitle>
        </DialogHeader>

        {step === 0 && (
          <div className="grid gap-4">
            <p className="text-sm text-muted-foreground">No payment now — you get the full system free for the trial period, then choose to continue.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label htmlFor="su-name" className="mb-1 block text-xs font-medium">Your full name</label><Input id="su-name" className="min-h-11" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ama Serwaa" autoComplete="name" /></div>
              <div><label htmlFor="su-phone" className="mb-1 block text-xs font-medium">Phone</label><Input id="su-phone" className="min-h-11" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="024 000 0000" autoComplete="tel" /></div>
              <div><label htmlFor="su-email" className="mb-1 block text-xs font-medium">Email (your login)</label><Input id="su-email" className="min-h-11" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@school.edu.gh" autoComplete="email" /></div>
              <div><label htmlFor="su-pass" className="mb-1 block text-xs font-medium">Password (8+ characters)</label><Input id="su-pass" className="min-h-11" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2"><label htmlFor="su-school" className="mb-1 block text-xs font-medium">School name</label><Input id="su-school" className="min-h-11" value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="Great Kings & Queens Academy" /></div>
              <div><label htmlFor="su-town" className="mb-1 block text-xs font-medium">Town / city</label><Input id="su-town" className="min-h-11" value={town} onChange={(e) => setTown(e.target.value)} placeholder="Adenta" /></div>
            </div>
            <div><label htmlFor="su-region" className="mb-1 block text-xs font-medium">Region</label>
              <select id="su-region" className="min-h-11 w-full rounded-md border bg-background px-3 text-sm" value={region} onChange={(e) => setRegion(e.target.value)}>
                {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="su-sub" className="mb-1 block text-xs font-medium">Your school web address <span className="text-muted-foreground">(optional)</span></label>
              <Input id="su-sub" className="min-h-11" value={subdomain} onChange={(e) => setSubdomain(e.target.value)} placeholder="adomschool" autoComplete="off" />
              {avail.state === "checking" && <p className="mt-1 text-xs text-muted-foreground">Checking availability…</p>}
              {avail.state === "ok" && <p className="mt-1 text-xs text-primary">{avail.fullDomain ?? subdomain} — available, will be created for you</p>}
              {avail.state === "bad" && <p className="mt-1 text-xs text-destructive">{avail.reason}</p>}
              {avail.state === "idle" && <p className="mt-1 text-xs text-muted-foreground">Gives your school its own address, e.g. adomschool → adomschool-nyansapo.lightworldtech.com</p>}
            </div>
            <div className="flex justify-end">
              <Button className="min-h-11" disabled={!canNext || busy} onClick={() => setStep(1)}>Choose your package <ArrowRight className="ml-1 size-4" /></Button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-3">
              {plans.map((p) => (
                <button key={p.id} type="button" onClick={() => setPlanId(p.id)}
                  className={`rounded-xl border-2 p-4 text-left transition ${planId === p.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"}`}>
                  <div className="text-sm font-bold">{p.name}</div>
                  <div className="mt-1"><span className="text-2xl font-bold leading-tight">₵{(p.pricePerStudentPerTermCents / 100).toFixed(0)}</span> <span className="text-xs font-normal text-muted-foreground">/student/term</span></div>
                  <div className="mt-1 text-xs text-muted-foreground">{p.description}</div>
                  <ul className="mt-3 space-y-1">
                    {(p.features ?? []).slice(0, 4).map((f) => <li key={f} className="flex items-start gap-1 text-xs"><CheckCircle2 className="mt-0.5 size-3.5 text-primary" />{f}</li>)}
                  </ul>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Your school gets its <strong>own private database</strong> and a <strong>free trial{trialEndsAt ? ` until ${trialEndsAt.toLocaleDateString("en-GH", { day: "numeric", month: "short", year: "numeric" })} (end of the current school term)` : " running to the end of the current school term"}</strong>. When it ends, the system becomes read-only until you subscribe — your data is never deleted.</p>
            <div className="flex justify-between">
              <Button variant="outline" className="min-h-11" onClick={() => setStep(0)}><ArrowLeft className="mr-1 size-4" /> Back</Button>
              <Button className="min-h-11" disabled={busy || !planId} onClick={submit}>{busy ? "Creating your school…" : "Start free trial"}</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
