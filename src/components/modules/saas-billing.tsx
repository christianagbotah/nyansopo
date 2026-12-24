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
import { School, CreditCard, Hourglass, ReceiptText, AlertTriangle, Banknote, Pencil, Play, CalendarClock, Ban, CheckCircle2, Building2, ShieldCheck, PauseCircle, ArrowUpCircle, Hourglass as HourglassIcon, RefreshCw } from "lucide-react";

const cedi = (cents: number) => `₵${(cents / 100).toFixed(2)}`;
const fmtDate = (d: string | Date | null | undefined) =>
  d ? new Date(d).toLocaleDateString("en-GH", { day: "numeric", month: "short", year: "numeric" }) : "—";

type Plan = { id: string; code: string; name: string; description: string; pricePerStudentPerTermCents: number; trialDays: number; maxStudents: number | null; features: string; active: boolean; sortOrder: number };
type Sub = { id: string; schoolId: string; status: string; currentPeriodEnd: string | null; graceUntil: string | null; plan: Plan; school: { id: string; name: string; code: string } };
type Payment = { id: string; amountCents: number; channel: string; reference: string | null; paidAt: string; recordedByName: string | null };
type Invoice = { id: string; number: string; schoolId: string; termLabel: string; studentCount: number; amountCents: number; status: string; dueAt: string | null; paidAt: string | null; note: string | null; payments: Payment[]; subscription: { plan: Plan } | null };

/* wave 113 — the control-plane operator rows */
type TenantRow = {
  id: string; slug: string; name: string; dbName: string; kind: string; status: string;
  planCode: string; planName: string; pricePerStudentPerTermCents: number;
  adminName: string; adminEmail: string; adminPhone: string | null;
  town: string | null; region: string | null; trialStart: string | null; trialEnd: string | null;
  createdAt: string; users: number; trialEnded: boolean; daysLeft: number | null;
};
/* wave 115 — the platform money ledger (control-plane invoices) */
type PlatPayment = { id: string; amountCents: number; channel: string; reference: string | null; recordedBy: string; recordedAt: string };
type PlatInvoice = {
  id: string; number: string; tenantId: string; tenantName: string; planCode: string; termLabel: string;
  studentCount: number; amountCents: number; status: string; dueAt: string | null; paidAt: string | null;
  note: string | null; createdAt: string; payments: PlatPayment[];
};
type OperatorData = {
  tenants: TenantRow[];
  domainTemplate: string | null;
  plans: { code: string; name: string; pricePerStudentPerTermCents: number; moduleCount: number }[];
  summary: { schools: number; trialing: number; trialEnded: number; active: number; suspended: number; expired: number; users: number };
  invoices: PlatInvoice[];
  fin: { collectedTermCents: number; collectedTermInvoices: number; outstandingCents: number; outstandingInvoices: number; payingSchools: number };
  channels: string[];
  swept: number;
};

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

  // wave 113 — control-plane operator console (SYSTEM_ADMIN only)
  const [operator, setOperator] = useState<OperatorData | null>(null);
  const [setPlanFor, setSetPlanFor] = useState<TenantRow | null>(null);
  const [nextPlanCode, setNextPlanCode] = useState("");
  // wave 115 — settling a platform invoice (payment = activation)
  const [payInv, setPayInv] = useState<PlatInvoice | null>(null);
  const [payCh, setPayCh] = useState("MOMO");
  const [platRef, setPlatRef] = useState("");

  const { schools, session, navTarget } = useStore();
  const isPlatformOperator = session?.role === "SYSTEM_ADMIN";
  /* wave 122 — billing tab deep links (Start search / All-pages browse); the
     operator-only tabs fall back to Overview for group owners */
  const [appliedTarget, setAppliedTarget] = useState<any>(null);
  if (navTarget !== appliedTarget) {
    setAppliedTarget(navTarget);
    const t = navTarget?.tab;
    const allowed = ["overview", "plans", "subscriptions", "invoices", ...(isPlatformOperator ? ["operator", "ledger"] : [])];
    if (t && allowed.includes(t)) setTab(t);
  }
  const loadOperator = () => {
    apiGet<OperatorData>("/api/platform/tenants")
      .then(setOperator)
      .catch((e) => toast({ title: "Operator load failed", description: e.message, variant: "destructive" }));
  };
  const load = () => {
    apiGet<typeof data>("/api/saas/billing")
      .then(setData)
      .catch((e) => toast({ title: "Load failed", description: e.message, variant: "destructive" }));
    if (isPlatformOperator) loadOperator();
  };
  useEffect(load, []);

  async function opAct(body: any, okMsg: string) {
    setBusy(true);
    try {
      await apiPost("/api/platform/tenants", body);
      toast({ title: okMsg });
      loadOperator();
      return true;
    } catch (e: any) {
      toast({ title: "Action failed", description: e?.message, variant: "destructive" });
      return false;
    } finally { setBusy(false); }
  }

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
  // open (SENT) platform invoice per tenant — drives the Invoice/Settle row action
  const openInvoiceByTenant = useMemo(() => {
    const m = new Map<string, PlatInvoice>();
    for (const i of operator?.invoices ?? []) if (i.status === "SENT") m.set(i.tenantId, i);
    return m;
  }, [operator]);
  if (!data) return <LoadingBlock label="Loading billing…" />;
  const s = data.summary;
  const os = operator?.summary;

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
          {isPlatformOperator && <TabsTrigger value="operator">Operator</TabsTrigger>}
          {isPlatformOperator && <TabsTrigger value="ledger">Platform ledger</TabsTrigger>}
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
        {/* ── Operator (wave 113 — the control-plane console, SYSTEM_ADMIN only) ── */}
        {isPlatformOperator && (
        <TabsContent value="operator" className="mt-4 space-y-4">
          {os && (
            <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
              <StatCard icon={<Building2 className="size-4" />} label="Tenant schools" value={os.schools} sub={`${operator?.tenants.reduce((a, t) => a + t.users, 0) ?? 0} indexed users`} />
              <StatCard icon={<Hourglass className="size-4" />} label="Trialing" value={os.trialing} tone={os.trialEnded > 0 ? "danger" : "primary"} sub={os.trialEnded > 0 ? `${os.trialEnded} past trial end` : "all in window"} />
              <StatCard icon={<ShieldCheck className="size-4" />} label="Active (paying)" value={os.active} />
              <StatCard icon={<PauseCircle className="size-4" />} label="Suspended / expired" value={os.suspended + os.expired} tone={os.suspended + os.expired > 0 ? "danger" : "default"} />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold">Trial-end sweep</h3>
              <p className="text-xs text-muted-foreground">Materializes the platform ledger: TRIALING tenants past their trial end become EXPIRED (reads stay open; writes stay 402 per the school-side enforcement). Runs automatically every time this console loads — the button forces it on demand.</p>
            </div>
            <Button size="sm" className="min-h-10" disabled={busy} onClick={() => opAct({ action: "tenant.sweep" }, "Sweep complete")}>
              <RefreshCw className="mr-1 size-4" /> Run sweep
            </Button>
          </div>

          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[980px] text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="p-3 font-medium">School</th><th className="p-3 font-medium">Web address</th><th className="p-3 font-medium">Plan</th><th className="p-3 font-medium">Status</th>
                  <th className="p-3 font-medium">Trial ends</th><th className="p-3 font-medium">Admin</th><th className="p-3 font-medium">Database</th><th className="p-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(operator?.tenants ?? []).map((t) => {
                  const open = t.kind === "SCHOOL" ? openInvoiceByTenant.get(t.id) : undefined;
                  const fullDomain = operator?.domainTemplate ? `${t.slug}${operator.domainTemplate}` : null;
                  return (
                  <tr key={t.id} className={`border-t ${t.kind === "DEMO" ? "bg-muted/20" : ""}`}>
                    <td className="p-3 font-medium">
                      {t.name}{t.kind === "DEMO" && <Badge variant="outline" className="ml-2">demo</Badge>}
                      <div className="text-xs text-muted-foreground">{t.town ? `${t.town}${t.region ? " · " + t.region : ""}` : t.slug}</div>
                    </td>
                    <td className="p-3">
                      {t.kind === "SCHOOL" && fullDomain ? (
                        <a href={`https://${fullDomain}`} target="_blank" rel="noreferrer" className="font-mono text-xs text-primary underline-offset-2 hover:underline">{fullDomain}</a>
                      ) : (
                        <span className="text-xs text-muted-foreground">{t.kind === "SCHOOL" ? "no web address yet" : "platform host"}</span>
                      )}
                    </td>
                    <td className="p-3">{t.planName} <span className="text-xs text-muted-foreground">({cedi(t.pricePerStudentPerTermCents)}/st/term)</span></td>
                    <td className="p-3">
                      <Badge variant={STATUS_TONE[t.status] ?? "outline"}>{t.status.replace("_", " ")}</Badge>
                      {t.trialEnded && <div className="mt-1 text-xs font-medium text-destructive">trial elapsed</div>}
                    </td>
                    <td className="p-3">{fmtDate(t.trialEnd)}{t.daysLeft !== null && t.status === "TRIALING" ? <div className="text-xs text-muted-foreground">{t.daysLeft <= 0 ? "elapsed" : `${t.daysLeft}d left`}</div> : null}</td>
                    <td className="p-3">
                      {t.adminName}
                      <div className="text-xs text-muted-foreground">{t.adminEmail}{t.adminPhone ? ` · ${t.adminPhone}` : ""}</div>
                    </td>
                    <td className="p-3 font-mono text-xs text-muted-foreground">{t.dbName}<div className="normal-case">{t.users} user{t.users === 1 ? "" : "s"}</div></td>
                    <td className="p-3">
                      {t.kind === "SCHOOL" && (
                      <div className="flex flex-wrap gap-1.5">
                        {t.status !== "ACTIVE" && t.status !== "SUSPENDED" && (
                          <Button size="sm" variant="outline" className="min-h-9" disabled={busy} onClick={() => opAct({ action: "tenant.activate", tenantId: t.id }, `${t.name} activated — one term of access`)}><Play className="mr-1 size-3.5" /> Activate</Button>
                        )}
                        {/* wave 115 — the money loop: raise an invoice, or settle the open one */}
                        {open ? (
                          <Button size="sm" variant="outline" className="min-h-9" disabled={busy} onClick={() => { setPayInv(open); setPlatRef(""); }}><Banknote className="mr-1 size-3.5" /> Settle {cedi(open.amountCents)}</Button>
                        ) : (
                          <Button size="sm" variant="outline" className="min-h-9" disabled={busy} onClick={() => opAct({ action: "tenant.invoice", tenantId: t.id }, `Invoice raised for ${t.name} — see Platform ledger`)}><ReceiptText className="mr-1 size-3.5" /> Invoice</Button>
                        )}
                        {t.status === "TRIALING" && !t.trialEnded && (
                          <Button size="sm" variant="outline" className="min-h-9" disabled={busy} onClick={() => opAct({ action: "tenant.extend-trial", tenantId: t.id, days: 30 }, "Trial extended by 30 days")}><HourglassIcon className="mr-1 size-3.5" /> +30d</Button>
                        )}
                        <Button size="sm" variant="outline" className="min-h-9" disabled={busy} onClick={() => { setSetPlanFor(t); setNextPlanCode(t.planCode); }}><ArrowUpCircle className="mr-1 size-3.5" /> Set plan</Button>
                        {t.status !== "SUSPENDED" ? (
                          <Button size="sm" variant="ghost" className="min-h-9 text-destructive" disabled={busy} onClick={() => opAct({ action: "tenant.suspend", tenantId: t.id }, `${t.name} suspended — sign-ins refused`)}><Ban className="mr-1 size-3.5" /> Suspend</Button>
                        ) : (
                          <Button size="sm" variant="ghost" className="min-h-9" disabled={busy} onClick={() => opAct({ action: "tenant.activate", tenantId: t.id }, `${t.name} restored`)}><CheckCircle2 className="mr-1 size-3.5" /> Restore</Button>
                        )}
                      </div>
                      )}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </TabsContent>
        )}

        {/* ── wave 115 · Platform ledger — the money loop (SYSTEM_ADMIN only) ── */}
        {isPlatformOperator && (
        <TabsContent value="ledger" className="mt-4 space-y-4">
          {operator && (
            <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
              <StatCard icon={<Banknote className="size-4" />} label="Collected this term" value={cedi(operator.fin.collectedTermCents)} tone="gold" sub={`${operator.fin.collectedTermInvoices} paid invoice${operator.fin.collectedTermInvoices === 1 ? "" : "s"}`} />
              <StatCard icon={<ReceiptText className="size-4" />} label="Outstanding" value={cedi(operator.fin.outstandingCents)} tone={operator.fin.outstandingCents > 0 ? "danger" : "default"} sub={`${operator.fin.outstandingInvoices} open invoice${operator.fin.outstandingInvoices === 1 ? "" : "s"}`} />
              <StatCard icon={<ShieldCheck className="size-4" />} label="Paying schools" value={operator.fin.payingSchools} tone="primary" sub="ACTIVE tenants" />
              <StatCard icon={<Building2 className="size-4" />} label="Tenant schools" value={operator.summary.schools} sub={`${operator.summary.users} indexed users`} />
            </div>
          )}
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[960px] text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="p-3 font-medium">Invoice</th><th className="p-3 font-medium">School</th><th className="p-3 font-medium">Term</th>
                  <th className="p-3 font-medium">Students</th><th className="p-3 font-medium">Amount</th><th className="p-3 font-medium">Status</th>
                  <th className="p-3 font-medium">Payment</th><th className="p-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(operator?.invoices ?? []).length === 0 && (
                  <tr><td colSpan={8} className="p-8 text-center text-sm text-muted-foreground">No platform invoices yet — raise one from a tenant row in the Operator tab.</td></tr>
                )}
                {(operator?.invoices ?? []).map((inv) => (
                  <tr key={inv.id} className="border-t">
                    <td className="p-3 font-mono text-xs">
                      {inv.number}
                      <div className="text-[11px] text-muted-foreground">{fmtDate(inv.createdAt)}</div>
                    </td>
                    <td className="p-3 font-medium">{inv.tenantName}</td>
                    <td className="p-3">{inv.termLabel}</td>
                    <td className="p-3">{inv.studentCount}</td>
                    <td className="p-3 font-semibold">{cedi(inv.amountCents)}</td>
                    <td className="p-3">
                      <Badge variant={STATUS_TONE[inv.status] ?? "outline"}>{inv.status}</Badge>
                      {inv.status === "PAID" && inv.paidAt ? <div className="mt-1 text-xs text-muted-foreground">paid {fmtDate(inv.paidAt)}</div> : inv.dueAt ? <div className="mt-1 text-xs text-muted-foreground">due {fmtDate(inv.dueAt)}</div> : null}
                    </td>
                    <td className="p-3">
                      {inv.payments.length ? inv.payments.map((p) => (
                        <div key={p.id} className="text-xs text-muted-foreground">
                          {p.channel === "MOMO" ? "MoMo" : p.channel.charAt(0) + p.channel.slice(1).toLowerCase()}{p.reference ? ` · ${p.reference}` : ""} · {p.recordedBy}
                        </div>
                      )) : <span className="text-xs text-muted-foreground">—</span>}
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1.5">
                        {inv.status === "SENT" && (
                          <Button size="sm" className="min-h-9" disabled={busy} onClick={() => { setPayInv(inv); setPlatRef(""); }}><Banknote className="mr-1 size-3.5" /> Record payment</Button>
                        )}
                        {inv.status === "SENT" && (
                          <Button size="sm" variant="ghost" className="min-h-9 text-destructive" disabled={busy} onClick={() => opAct({ action: "tenant.void-invoice", invoiceId: inv.id }, "Invoice voided")}>Void</Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
        )}
      </Tabs>

      {/* ── wave 113 · operator set-plan ── */}
      <Dialog open={!!setPlanFor} onOpenChange={(o) => !o && setSetPlanFor(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Set package — {setPlanFor?.name}</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <p className="text-sm text-muted-foreground">
              Changes the school&apos;s package everywhere: the control-plane row, the plan mirrored into their own database, and the module scope their sidebar and APIs enforce. Current: <strong>{setPlanFor?.planName}</strong>.
            </p>
            <div>
              <label className="mb-1 block text-xs font-medium">Package</label>
              <Select value={nextPlanCode} onValueChange={setNextPlanCode}>
                <SelectTrigger className="min-h-11"><SelectValue placeholder="Choose a package" /></SelectTrigger>
                <SelectContent>
                  {(operator?.plans ?? []).map((p) => (
                    <SelectItem key={p.code} value={p.code}>{p.name} — {cedi(p.pricePerStudentPerTermCents)}/student/term · {p.moduleCount} modules</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSetPlanFor(null)}>Cancel</Button>
            <Button disabled={busy || !nextPlanCode || nextPlanCode === setPlanFor?.planCode} onClick={() => opAct({ action: "tenant.set-plan", tenantId: setPlanFor?.id, planCode: nextPlanCode }, "Package updated — module scope applies on their next load").then((ok) => ok && setSetPlanFor(null))}>Update package</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── wave 115 · settle a platform invoice (payment = activation) ── */}
      <Dialog open={!!payInv} onOpenChange={(o) => !o && setPayInv(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Settle {payInv?.number}</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <p className="text-sm">{payInv?.tenantName} · {payInv?.termLabel} · {payInv?.studentCount} students · <strong>{cedi(payInv?.amountCents ?? 0)}</strong></p>
            <p className="text-xs text-muted-foreground">Recording the payment settles the invoice and activates the school for a full term — the money is the switch.</p>
            <div>
              <label className="mb-1 block text-xs font-medium">Channel</label>
              <Select value={payCh} onValueChange={setPayCh}>
                <SelectTrigger className="min-h-11"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(operator?.channels ?? ["MOMO"]).map((c) => (
                    <SelectItem key={c} value={c}>{c === "MOMO" ? "MoMo" : c.charAt(0) + c.slice(1).toLowerCase()}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div><label className="mb-1 block text-xs font-medium">Reference (MoMo txn id / teller no.)</label><Input className="min-h-11" value={platRef} onChange={(e) => setPlatRef(e.target.value)} placeholder="optional" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayInv(null)}>Cancel</Button>
            <Button disabled={busy || !payInv} onClick={() => opAct({ action: "tenant.payment", invoiceId: payInv?.id, channel: payCh, reference: platRef || undefined }, "Payment recorded — school activated for a full term").then((ok) => ok && setPayInv(null))}>Record payment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
