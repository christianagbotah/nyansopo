"use client";
// ── Wave 90 · Platform Billing — Nyansapo charging schools ────────────────
// Plans (per-student-per-term), subscriptions (auto-trial → active → past-due),
// invoices (NSB-YYYY-NNNNNN) and payment recording. Operator console.
import { useEffect, useMemo, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";
import { useStore } from "@/lib/store";
import { ModuleHeader, LoadingBlock, StatCard } from "@/components/ui-helpers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { School, CreditCard, Hourglass, ReceiptText, AlertTriangle, Banknote, Pencil, Play, CalendarClock, Ban, CheckCircle2 } from "lucide-react";

const cedi = (cents: number) => `₵${(cents / 100).toFixed(2)}`;
const fmtDate = (d: string | Date | null | undefined) =>
  d ? new Date(d).toLocaleDateString("en-GH", { day: "numeric", month: "short", year: "numeric" }) : "—";

type Plan = { id: string; code: string; name: string; description: string; pricePerStudentPerTermCents: number; trialDays: number; maxStudents: number | null; features: string; active: boolean; sortOrder: number };
type Sub = { id: string; schoolId: string; status: string; currentPeriodEnd: string | null; graceUntil: string | null; plan: Plan; school: { id: string; name: string; code: string } };
type Payment = { id: string; amountCents: number; channel: string; reference: string | null; paidAt: string; recordedByName: string | null };
type Invoice = { id: string; number: string; schoolId: string; termLabel: string; studentCount: number; amountCents: number; status: string; dueAt: string | null; paidAt: string | null; note: string | null; payments: Payment[]; subscription: { plan: Plan } | null };

const STATUS_TONE: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  TRIALING: "secondary", ACTIVE: "default", PAST_DUE: "destructive", EXPIRED: "destructive", CANCELLED: "outline",
  PAID: "default", SENT: "secondary", OVERDUE: "destructive", DRAFT: "outline", VOID: "outline",
};

export function SaasBilling() {
  const [data, setData] = useState<{ plans: Plan[]; subscriptions: Sub[]; invoices: Invoice[]; summary: any; schoolNames: Record<string, string>; channels: string[] } | null>(null);
  const [tab, setTab] = useState("overview");
  const [busy, setBusy] = useState(false);

  // dialogs
  const [planDraft, setPlanDraft] = useState<Partial<Plan> | null>(null);
  const [activateFor, setActivateFor] = useState<string | null>(null); // schoolId
  const [activatePlan, setActivatePlan] = useState<string>("");
  const [payFor, setPayFor] = useState<Invoice | null>(null);
  const [payChannel, setPayChannel] = useState("MOMO");
  const [payRef, setPayRef] = useState("");

  const { schools } = useStore();
  const load = () => {
    apiGet<typeof data>("/api/saas/billing")
      .then(setData)
      .catch((e) => toast({ title: "Load failed", description: e.message, variant: "destructive" }));
  };
  useEffect(load, []);

  async function act(body: any, okMsg: string) {
    setBusy(true);
    try {
      await apiPost("/api/saas/billing", body);
      toast({ title: okMsg });
      load();
      return true;
    } catch (e: any) {
      toast({ title: "Action failed", description: e?.message, variant: "destructive" });
      return false;
    } finally { setBusy(false); }
  }

  const subscribedSchoolIds = useMemo(() => new Set((data?.subscriptions ?? []).map((s) => s.schoolId)), [data]);
  if (!data) return <LoadingBlock label="Loading billing…" />;
  const s = data.summary;

  return (
    <div>
      <ModuleHeader
        title="Platform Billing"
        description="Plans, subscriptions and invoices for schools using Nyansapo — per-student-per-term pricing, soft enforcement (schools are never locked out mid-term)."
      />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="plans">Plans</TabsTrigger>
          <TabsTrigger value="subscriptions">Subscriptions</TabsTrigger>
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
        </TabsList>

        {/* ── Overview ── */}
        <TabsContent value="overview" className="mt-4 space-y-4">
          <div className="grid gap-4 grid-cols-2 lg:grid-cols-3">
            <StatCard icon={<School className="size-4" />} label="Schools on platform" value={s.schools} sub={`${Object.keys(data.schoolNames).length} with a subscription`} />
            <StatCard icon={<CreditCard className="size-4" />} label="Active subscriptions" value={s.activeSubscriptions} tone="primary" />
            <StatCard icon={<Hourglass className="size-4" />} label="Trialing" value={s.trialing} sub="30-day trials running" />
            <StatCard icon={<Banknote className="size-4" />} label="Collected" value={cedi(s.collectedTermCents)} tone="gold" sub="paid invoices to date" />
            <StatCard icon={<ReceiptText className="size-4" />} label="Outstanding" value={cedi(s.outstandingCents)} sub="unpaid invoices" />
            <StatCard icon={<AlertTriangle className="size-4" />} label="Overdue invoices" value={s.overdueInvoices} tone={s.overdueInvoices > 0 ? "danger" : "default"} sub="past due date" />
          </div>
          <div className="rounded-xl border bg-card p-4 sm:p-6">
            <h3 className="mb-3 text-sm font-semibold">Start a subscription</h3>
            <p className="mb-4 text-xs text-muted-foreground">Activate a plan for a school — an invoice is raised automatically at the plan&apos;s per-student rate × enrolled students.</p>
            <div className="flex flex-wrap gap-2">
              {(schools ?? []).filter((sc) => !subscribedSchoolIds.has(sc.id)).map((sc) => (
                <Button key={sc.id} size="sm" variant="outline" className="min-h-10" onClick={() => { setActivateFor(sc.id); setActivatePlan(data.plans.find((p) => p.code === "growth")?.id ?? data.plans[0]?.id ?? ""); }}>
                  <Play className="mr-1 size-4" /> {sc.name}
                </Button>
              ))}
              {(schools ?? []).length > 0 && (schools ?? []).every((sc) => subscribedSchoolIds.has(sc.id)) && (
                <p className="text-xs text-muted-foreground">Every school already has a subscription — manage them under Subscriptions.</p>
              )}
            </div>
          </div>
        </TabsContent>

        {/* ── Plans ── */}
        <TabsContent value="plans" className="mt-4">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Price is per student per term, in Ghana cedis.</p>
            <Button size="sm" onClick={() => setPlanDraft({ active: true, trialDays: 30, pricePerStudentPerTermCents: 0 })}>New plan</Button>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {data.plans.map((p) => (
              <div key={p.id} className={`rounded-xl border bg-card p-5 ${p.active ? "" : "opacity-60"}`}>
                <div className="mb-1 flex items-center justify-between">
                  <h3 className="text-base font-semibold">{p.name}</h3>
                  <Button size="icon" variant="ghost" onClick={() => setPlanDraft({ ...p, features: JSON.parse(p.features || "[]").join("\n") } as any)}>
                    <Pencil className="size-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">{p.description}</p>
                <p className="mt-3 text-2xl font-bold">{cedi(p.pricePerStudentPerTermCents)}<span className="text-xs font-normal text-muted-foreground"> / student / term</span></p>
                <ul className="mt-3 space-y-1">
                  {JSON.parse(p.features || "[]").map((f: string) => (
                    <li key={f} className="flex items-start gap-1.5 text-xs"><CheckCircle2 className="mt-0.5 size-3.5 text-primary" />{f}</li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-muted-foreground">{p.trialDays}-day trial{p.maxStudents ? ` · up to ${p.maxStudents} students` : " · unlimited students"}{p.active ? "" : " · inactive"}</p>
              </div>
            ))}
          </div>
        </TabsContent>

        {/* ── Subscriptions ── */}
        <TabsContent value="subscriptions" className="mt-4">
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="p-3 font-medium">School</th><th className="p-3 font-medium">Plan</th><th className="p-3 font-medium">Status</th>
                  <th className="p-3 font-medium">Period ends</th><th className="p-3 font-medium">Students</th><th className="p-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.subscriptions.map((sub) => {
                  const students = data.invoices.find((i) => i.schoolId === sub.schoolId)?.studentCount ?? 0;
                  return (
                    <tr key={sub.id} className="border-t">
                      <td className="p-3 font-medium">{sub.school.name}<div className="text-xs text-muted-foreground">{sub.school.code}</div></td>
                      <td className="p-3">{sub.plan.name} <span className="text-xs text-muted-foreground">({cedi(sub.plan.pricePerStudentPerTermCents)}/st/term)</span></td>
                      <td className="p-3"><Badge variant={STATUS_TONE[sub.status] ?? "outline"}>{sub.status.replace("_", " ")}</Badge></td>
                      <td className="p-3">{fmtDate(sub.currentPeriodEnd)}{sub.graceUntil ? <div className="text-xs text-muted-foreground">grace until {fmtDate(sub.graceUntil)}</div> : null}</td>
                      <td className="p-3">{students}</td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1.5">
                          <Button size="sm" variant="outline" className="min-h-9" onClick={() => { setActivateFor(sub.schoolId); setActivatePlan(sub.plan.id); }}><Play className="mr-1 size-3.5" /> Renew</Button>
                          <Button size="sm" variant="outline" className="min-h-9" onClick={() => act({ action: "sub.extend-grace", schoolId: sub.schoolId, days: 14 }, "Grace extended by 14 days")}><CalendarClock className="mr-1 size-3.5" /> +14d grace</Button>
                          {sub.status !== "CANCELLED" && (
                            <Button size="sm" variant="ghost" className="min-h-9 text-destructive" onClick={() => act({ action: "sub.cancel", schoolId: sub.schoolId }, "Subscription cancelled")}><Ban className="mr-1 size-3.5" /> Cancel</Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* ── Invoices ── */}
        <TabsContent value="invoices" className="mt-4">
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="p-3 font-medium">Invoice</th><th className="p-3 font-medium">School</th><th className="p-3 font-medium">Term</th>
                  <th className="p-3 font-medium">Students</th><th className="p-3 font-medium">Amount</th><th className="p-3 font-medium">Status</th>
                  <th className="p-3 font-medium">Due</th><th className="p-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.invoices.map((inv) => (
                  <tr key={inv.id} className="border-t">
                    <td className="p-3 font-mono text-xs">{inv.number}</td>
                    <td className="p-3">{data.schoolNames[inv.schoolId] ?? inv.schoolId}</td>
                    <td className="p-3">{inv.termLabel}</td>
                    <td className="p-3">{inv.studentCount}</td>
                    <td className="p-3 font-semibold">{cedi(inv.amountCents)}</td>
                    <td className="p-3"><Badge variant={STATUS_TONE[inv.status] ?? "outline"}>{inv.status}</Badge>{inv.paidAt ? <div className="mt-1 text-xs text-muted-foreground">paid {fmtDate(inv.paidAt)}</div> : null}</td>
                    <td className="p-3">{fmtDate(inv.dueAt)}</td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1.5">
                        {["SENT", "OVERDUE", "DRAFT"].includes(inv.status) && (
                          <Button size="sm" className="min-h-9" onClick={() => { setPayFor(inv); setPayRef(""); }}><Banknote className="mr-1 size-3.5" /> Record payment</Button>
                        )}
                        {["SENT", "OVERDUE", "DRAFT"].includes(inv.status) && (
                          <Button size="sm" variant="ghost" className="min-h-9 text-destructive" onClick={() => act({ action: "invoice.void", invoiceId: inv.id }, "Invoice voided")}>Void</Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>

      {/* ── plan editor ── */}
      <Dialog open={!!planDraft} onOpenChange={(o) => !o && setPlanDraft(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{planDraft?.id ? "Edit plan" : "New plan"}</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="mb-1 block text-xs font-medium">Code</label><Input className="min-h-11" value={planDraft?.code ?? ""} onChange={(e) => setPlanDraft({ ...planDraft, code: e.target.value })} placeholder="growth" /></div>
              <div><label className="mb-1 block text-xs font-medium">Name</label><Input className="min-h-11" value={planDraft?.name ?? ""} onChange={(e) => setPlanDraft({ ...planDraft, name: e.target.value })} placeholder="Growth" /></div>
            </div>
            <div><label className="mb-1 block text-xs font-medium">Description</label><Input className="min-h-11" value={planDraft?.description ?? ""} onChange={(e) => setPlanDraft({ ...planDraft, description: e.target.value })} /></div>
            <div className="grid grid-cols-3 gap-3">
              <div><label className="mb-1 block text-xs font-medium">₵ / student / term</label><Input className="min-h-11" type="number" step="0.01" value={planDraft?.pricePerStudentPerTermCents ? (planDraft.pricePerStudentPerTermCents / 100) : ""} onChange={(e) => setPlanDraft({ ...planDraft, pricePerStudentPerTermCents: Math.round(Number(e.target.value || 0) * 100) })} /></div>
              <div><label className="mb-1 block text-xs font-medium">Trial days</label><Input className="min-h-11" type="number" value={planDraft?.trialDays ?? 30} onChange={(e) => setPlanDraft({ ...planDraft, trialDays: Number(e.target.value) })} /></div>
              <div><label className="mb-1 block text-xs font-medium">Max students</label><Input className="min-h-11" type="number" placeholder="∞" value={planDraft?.maxStudents ?? ""} onChange={(e) => setPlanDraft({ ...planDraft, maxStudents: e.target.value ? Number(e.target.value) : null })} /></div>
            </div>
            <div><label className="mb-1 block text-xs font-medium">Features (one per line)</label><textarea className="min-h-28 w-full rounded-md border bg-background p-3 text-sm" value={(planDraft?.features as string) ?? ""} onChange={(e) => setPlanDraft({ ...planDraft, features: e.target.value })} /></div>
            <div className="flex items-center gap-2"><Switch checked={planDraft?.active !== false} onCheckedChange={(v) => setPlanDraft({ ...planDraft, active: v })} /><span className="text-sm">Active (offered to schools)</span></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPlanDraft(null)}>Cancel</Button>
            <Button disabled={busy} onClick={() => act({ action: "plan.upsert", ...planDraft, features: String(planDraft?.features ?? "").split("\n").map((f) => f.trim()).filter(Boolean) }, "Plan saved").then((ok) => ok && setPlanDraft(null))}>Save plan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── activate / renew ── */}
      <Dialog open={!!activateFor} onOpenChange={(o) => !o && setActivateFor(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Activate subscription</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <p className="text-sm text-muted-foreground">
              {(schools ?? []).find((sc) => sc.id === activateFor)?.name ?? "This school"} — an invoice will be raised at the plan&apos;s rate × enrolled students for the current term.
            </p>
            <div>
              <label className="mb-1 block text-xs font-medium">Plan</label>
              <Select value={activatePlan} onValueChange={setActivatePlan}>
                <SelectTrigger className="min-h-11"><SelectValue placeholder="Choose a plan" /></SelectTrigger>
                <SelectContent>
                  {data.plans.filter((p) => p.active).map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name} — {cedi(p.pricePerStudentPerTermCents)}/student/term</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActivateFor(null)}>Cancel</Button>
            <Button disabled={busy || !activatePlan} onClick={() => act({ action: "sub.activate", schoolId: activateFor, planId: activatePlan }, "Subscription activated — invoice raised").then((ok) => ok && setActivateFor(null))}>Activate</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── record payment ── */}
      <Dialog open={!!payFor} onOpenChange={(o) => !o && setPayFor(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Record payment — {payFor?.number}</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <p className="text-sm">{data.schoolNames[payFor?.schoolId ?? ""]} · {payFor?.termLabel} · <strong>{cedi(payFor?.amountCents ?? 0)}</strong></p>
            <div>
              <label className="mb-1 block text-xs font-medium">Channel</label>
              <Select value={payChannel} onValueChange={setPayChannel}>
                <SelectTrigger className="min-h-11"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(data.channels ?? ["MOMO"]).map((c) => <SelectItem key={c} value={c}>{c === "MOMO" ? "MoMo" : c.charAt(0) + c.slice(1).toLowerCase()}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div><label className="mb-1 block text-xs font-medium">Reference (MoMo txn id / teller no.)</label><Input className="min-h-11" value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="optional" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayFor(null)}>Cancel</Button>
            <Button disabled={busy} onClick={() => act({ action: "invoice.mark-paid", invoiceId: payFor?.id, channel: payChannel, reference: payRef || undefined }, "Payment recorded — invoice settled").then((ok) => ok && setPayFor(null))}>Record payment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
