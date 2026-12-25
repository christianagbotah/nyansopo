"use client";
/* ── Wave 145 · Client management — directory + the per-client workflow ────
 * The operator's bread and butter: every school on the platform in one
 * searchable list, and per client a complete lifecycle workspace —
 * overview, subscription (activate / suspend / extend trial / change
 * plan), billing (invoice a term, settle a payment, void) and access
 * (indexed users, live domain). Actions POST to the control plane and
 * mirror into the school's own database automatically.
 * ──────────────────────────────────────────────────────────────────────── */
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";
import { toast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  ArrowLeft, Banknote, Building2, CalendarClock, CheckCircle2, ChevronRight, ExternalLink, FileText,
  Globe, Hourglass, KeyRound, Landmark, Mail, MapPin, PauseCircle, Phone, PlayCircle, ReceiptText,
  Search, ShieldCheck, UserPlus, Users, Wallet, XCircle, Clock,
} from "lucide-react";
import {
  ConsoleError, ConsoleLoading, StatCard, StatusBadge, cedi, dateStr, relTime,
  type ClientDetail, type InvoiceRow, type OperatorData, type PaymentRow,
} from "./data";

/* ═══════════════ Directory ═══════════════ */
export function ClientsDirectory({
  data, error, refresh, onOpenClient, onProvision,
}: {
  data: OperatorData | null; error: string | null; refresh: () => Promise<void>;
  onOpenClient: (id: string) => void; onProvision: () => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string>("ALL");
  const [plan, setPlan] = useState<string>("ALL");

  const schools = useMemo(() => (data?.tenants ?? []).filter((t) => t.kind === "SCHOOL"), [data]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return schools.filter((t) => {
      if (status !== "ALL" && (status === "TRIAL_END" ? !(t.status === "TRIALING" && t.trialEnded) : t.status !== status)) return false;
      if (plan !== "ALL" && t.planCode !== plan) return false;
      if (!q) return true;
      return [t.name, t.slug, t.adminName, t.adminEmail, t.town ?? "", t.region ?? ""].join(" ").toLowerCase().includes(q);
    });
  }, [schools, query, status, plan]);

  if (error) return <ConsoleError message={error} onRetry={() => refresh()} />;
  if (!data) return <ConsoleLoading label="Loading clients…" />;

  return (
    <div className="space-y-4">
      {/* toolbar */}
      <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" aria-hidden />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search schools, proprietors, towns…"
            className="pl-9"
            aria-label="Search clients"
          />
        </div>
        <div className="flex gap-2.5">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-[150px]" aria-label="Filter by status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All statuses</SelectItem>
              <SelectItem value="TRIALING">Trialing</SelectItem>
              <SelectItem value="TRIAL_END">Trial ended</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="SUSPENDED">Suspended</SelectItem>
              <SelectItem value="EXPIRED">Expired</SelectItem>
            </SelectContent>
          </Select>
          <Select value={plan} onValueChange={setPlan}>
            <SelectTrigger className="w-[140px]" aria-label="Filter by package"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All packages</SelectItem>
              {data.plans.map((p) => <SelectItem key={p.code} value={p.code}>{p.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button className="gap-1.5 whitespace-nowrap" onClick={onProvision}><UserPlus className="size-4" /> New client</Button>
        </div>
      </div>

      {/* table (desktop) */}
      <Card className="hidden md:block overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>School</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Package</TableHead>
                <TableHead className="text-right">Users</TableHead>
                <TableHead>Trial / period</TableHead>
                <TableHead className="w-10" aria-label="Open" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No clients match — try a different search or filter.</TableCell></TableRow>
              )}
              {rows.map((t) => (
                <TableRow key={t.id} className="cursor-pointer" onClick={() => onOpenClient(t.id)}>
                  <TableCell>
                    <div className="font-medium">{t.name}</div>
                    <div className="text-xs text-muted-foreground">{t.town ?? "—"}{t.region ? `, ${t.region}` : ""} · {t.adminEmail}</div>
                  </TableCell>
                  <TableCell><StatusBadge status={t.status} /></TableCell>
                  <TableCell><Badge variant="outline" className="text-[11px]">{t.planName}</Badge></TableCell>
                  <TableCell className="text-right tabular-nums">{t.users}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {t.status === "ACTIVE" ? "subscribed"
                      : t.trialEnded ? <span className="text-destructive font-semibold">trial ended</span>
                      : t.daysLeft !== null ? `${t.daysLeft} day${t.daysLeft === 1 ? "" : "s"} left` : "—"}
                  </TableCell>
                  <TableCell><ChevronRight className="size-4 text-muted-foreground" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* cards (mobile) */}
      <div className="md:hidden space-y-2.5">
        {rows.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">No clients match.</p>}
        {rows.map((t) => (
          <Card key={t.id} className="cursor-pointer" onClick={() => onOpenClient(t.id)}>
            <CardContent className="p-4 flex items-center gap-3">
              <span className="grid place-items-center size-10 rounded-xl bg-primary/10 text-primary shrink-0"><Building2 className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <div className="font-medium truncate">{t.name}</div>
                <div className="text-xs text-muted-foreground truncate">{t.planName} · {t.users} user{t.users === 1 ? "" : "s"}{t.daysLeft !== null && t.status === "TRIALING" ? ` · ${t.trialEnded ? "trial ended" : `${t.daysLeft}d left`}` : ""}</div>
              </div>
              <StatusBadge status={t.status} />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════ Client detail workspace ═══════════════ */
type Action = "activate" | "suspend" | "extend-trial" | "set-plan" | "invoice" | "payment" | "void-invoice" | null;

export function ClientDetail({
  tenantId, data, refresh, onBack, onProvision,
}: {
  tenantId: string;
  data: OperatorData | null;
  refresh: () => Promise<void>;
  onBack: () => void;
  onProvision: () => void;
}) {
  const [detail, setDetail] = useState<ClientDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState<Action>(null);
  const [extendDays, setExtendDays] = useState("30");
  const [newPlan, setNewPlan] = useState<string>("");
  const [payChannel, setPayChannel] = useState("MOMO");
  const [payRef, setPayRef] = useState("");
  const [invoiceTarget, setInvoiceTarget] = useState<InvoiceRow | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const d = await apiGet<ClientDetail>(`/api/platform/tenants/${tenantId}`);
      setDetail(d);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => { load(); }, [load]);

  /** run a control-plane action, then refresh console + detail */
  const act = async (payload: Record<string, unknown>, success: { title: string; description?: string }) => {
    setBusy(true);
    try {
      await apiPost("/api/platform/tenants", payload);
      toast({ title: success.title, description: success.description });
      setAction(null);
      await Promise.all([refresh(), load()]);
    } catch (e) {
      toast({ title: "Action failed", description: e instanceof Error ? e.message : String(e), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  if (loading && !detail) return <ConsoleLoading label="Opening the client workspace…" />;
  if (error) return <ConsoleError message={error} onRetry={() => load()} />;
  if (!detail) return null;

  const t = detail.tenant;
  const isDemo = t.kind === "DEMO";
  const openInvoice = detail.invoices.find((i) => i.status === "SENT") ?? null;

  const trialPct =
    t.trialStart && t.trialEnd
      ? Math.min(100, Math.max(0, ((Date.now() - new Date(t.trialStart).getTime()) / (new Date(t.trialEnd).getTime() - new Date(t.trialStart).getTime())) * 100))
      : null;

  return (
    <div className="space-y-5">
      {/* header */}
      <div className="flex flex-wrap items-start gap-3">
        <Button variant="ghost" size="sm" className="gap-1.5 -ml-2" onClick={onBack}><ArrowLeft className="size-4" /> All clients</Button>
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <h1 className="text-xl font-bold truncate">{t.name}</h1>
          <StatusBadge status={t.status} />
          {isDemo && <Badge variant="secondary">Platform demo</Badge>}
          {detail.plan && <Badge variant="outline">{detail.plan.name} · ₵{(detail.plan.pricePerStudentPerTermCents / 100).toFixed(0)}/student/term</Badge>}
          {detail.domain && (
            <a className="inline-flex items-center gap-1 text-xs text-primary hover:underline min-h-9" href={`https://${detail.domain}`} target="_blank" rel="noreferrer">
              <Globe className="size-3.5" /> {detail.domain} <ExternalLink className="size-3" />
            </a>
          )}
        </div>
        <div className="ml-auto flex gap-2">
          {!isDemo && t.status !== "ACTIVE" && (
            <Button size="sm" className="gap-1.5" disabled={busy} onClick={() => setAction("activate")}><PlayCircle className="size-4" /> Activate</Button>
          )}
          {!isDemo && t.status === "ACTIVE" && (
            <Button size="sm" variant="outline" className="gap-1.5" disabled={busy} onClick={() => setAction("suspend")}><PauseCircle className="size-4" /> Suspend</Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="subscription">Subscription</TabsTrigger>
          <TabsTrigger value="billing">Billing</TabsTrigger>
          <TabsTrigger value="access">Access</TabsTrigger>
        </TabsList>

        {/* ── Overview ── */}
        <TabsContent value="overview" className="mt-4 space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard icon={<Users />} label="Active students" value={detail.stats.students ?? "—"} sub={detail.stats.reachable ? "live from the school's database" : "database unreachable"} />
            <StatCard icon={<KeyRound />} label="Indexed users" value={t.users} sub="accounts routed at sign-in" />
            <StatCard icon={<CalendarClock />} label={t.status === "TRIALING" ? "Trial days left" : "Status"} value={t.status === "TRIALING" ? (t.trialEnded ? 0 : t.daysLeft ?? "—") : <StatusBadge status={t.status} />} sub={t.status === "TRIALING" ? (t.trialEnded ? "past trial end — needs a decision" : `ends ${dateStr(t.trialEnd)}`) : undefined} tone={t.trialEnded ? "danger" : "default"} />
            <StatCard icon={<Wallet />} label="Paid to date" value={cedi(detail.invoices.reduce((a, i) => a + i.payments.reduce((x, p) => x + p.amountCents, 0), 0))} sub={`${detail.invoices.filter((i) => i.status === "PAID").length} settled invoice(s)`} />
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            {/* school record */}
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Building2 className="size-4 text-primary" /> School record</CardTitle></CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                {[
                  { icon: MapPin, label: "Location", value: `${t.town ?? "—"}${t.region ? `, ${t.region}` : ""}` },
                  { icon: Mail, label: "Administrator", value: `${t.adminName} · ${t.adminEmail}` },
                  { icon: Phone, label: "Phone", value: t.adminPhone ?? "—" },
                  { icon: Landmark, label: "Database", value: t.dbName },
                  { icon: Globe, label: "Web address", value: detail.domain ?? `${t.slug} (DNS not configured)` },
                  { icon: Clock, label: "On the platform since", value: dateStr(t.createdAt) },
                ].map((r) => (
                  <div key={r.label} className="flex items-center gap-3">
                    <r.icon className="size-4 text-muted-foreground shrink-0" />
                    <span className="text-muted-foreground w-40 shrink-0">{r.label}</span>
                    <span className="font-medium truncate" title={r.value}>{r.value}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* trial progress */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2"><Hourglass className="size-4 text-primary" /> Trial &amp; lifecycle</CardTitle>
                <CardDescription>The free window runs to the end of the school&apos;s trial; after that, soft enforcement (reads open, writes refused).</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {trialPct !== null ? (
                  <div>
                    <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                      <span>{dateStr(t.trialStart)}</span>
                      <span>{dateStr(t.trialEnd)}</span>
                    </div>
                    <Progress value={trialPct} aria-label="Trial progress" />
                    <div className={`mt-1.5 text-xs ${t.trialEnded ? "text-destructive font-semibold" : "text-muted-foreground"}`}>
                      {t.trialEnded ? "The trial window has closed — activate, extend or invoice the term." : `${t.daysLeft} day(s) of trial remaining.`}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No trial window on record — this tenant was set up directly (activated or imported).</p>
                )}
                {detail.subscription && (
                  <div className="rounded-lg border bg-card p-3 text-sm space-y-1.5">
                    <div className="flex justify-between"><span className="text-muted-foreground">School-side subscription</span><StatusBadge status={detail.subscription.status} /></div>
                    {detail.subscription.currentPeriodEnd && (
                      <div className="flex justify-between"><span className="text-muted-foreground">Paid through</span><span className="font-medium">{dateStr(detail.subscription.currentPeriodEnd)}</span></div>
                    )}
                    {detail.subscription.note && <div className="text-xs text-muted-foreground pt-1 border-t">{detail.subscription.note}</div>}
                  </div>
                )}
                <Separator />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" className="gap-1.5" disabled={busy || isDemo} onClick={() => { setExtendDays("30"); setAction("extend-trial"); }}>
                    <Hourglass className="size-4" /> Extend trial
                  </Button>
                  <Button size="sm" variant="outline" className="gap-1.5" disabled={busy || isDemo} onClick={() => { setNewPlan(t.planCode); setAction("set-plan"); }}>
                    <FileText className="size-4" /> Change package
                  </Button>
                  {openInvoice ? (
                    <Button size="sm" className="gap-1.5 bg-[#0e5f3f] hover:bg-[#0c5236]" disabled={busy} onClick={() => { setInvoiceTarget(openInvoice); setPayChannel("MOMO"); setPayRef(""); setAction("payment"); }}>
                      <Banknote className="size-4" /> Settle {cedi(openInvoice.amountCents)}
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" className="gap-1.5" disabled={busy || isDemo} onClick={() => setAction("invoice")}>
                      <ReceiptText className="size-4" /> Bill this term
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── Subscription ── */}
        <TabsContent value="subscription" className="mt-4 space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard icon={<CheckCircle2 />} label="Package" value={detail.plan?.name ?? t.planCode} sub={detail.plan ? `${detail.plan.moduleCount} modules unlocked` : undefined} />
            <StatCard icon={<Banknote />} label="Rate" value={detail.plan ? `₵${(detail.plan.pricePerStudentPerTermCents / 100).toFixed(0)}` : "—"} sub="per student per term" tone="gold" />
            <StatCard icon={<Users />} label="Student cap" value={detail.plan?.maxStudents ?? "Unlimited"} sub={detail.plan ? `trial: ${detail.plan.trialDays} days` : undefined} />
            <StatCard icon={<ShieldCheck />} label="Enforcement" value={t.status === "TRIALING" && t.trialEnded ? "Soft-locked" : t.status === "ACTIVE" ? "None — paid" : t.status} sub={t.status === "TRIALING" && t.trialEnded ? "reads open · writes refused" : undefined} />
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Lifecycle controls</CardTitle>
              <CardDescription>Every change mirrors into the school&apos;s own database — the banner and enforcement their staff see update on next load.</CardDescription>
            </CardHeader>
            <CardContent className="grid sm:grid-cols-2 gap-3">
              <Button variant="outline" className="justify-start gap-2 h-auto py-3" disabled={busy || isDemo} onClick={() => setAction("activate")}>
                <PlayCircle className="size-5 text-emerald-600" />
                <span className="text-left"><span className="block font-medium">Activate a term</span><span className="block text-xs font-normal text-muted-foreground">Grant a full 120-day period — use when payment is confirmed offline.</span></span>
              </Button>
              <Button variant="outline" className="justify-start gap-2 h-auto py-3" disabled={busy || isDemo} onClick={() => setAction("extend-trial")}>
                <Hourglass className="size-5 text-amber-600" />
                <span className="text-left"><span className="block font-medium">Extend the trial</span><span className="block text-xs font-normal text-muted-foreground">More days on the house — the banner follows the new date.</span></span>
              </Button>
              <Button variant="outline" className="justify-start gap-2 h-auto py-3" disabled={busy || isDemo} onClick={() => { setNewPlan(t.planCode); setAction("set-plan"); }}>
                <FileText className="size-5 text-primary" />
                <span className="text-left"><span className="block font-medium">Change the package</span><span className="block text-xs font-normal text-muted-foreground">Move between Starter, Growth and Association — module scope follows.</span></span>
              </Button>
              {t.status === "SUSPENDED" ? (
                <Button variant="outline" className="justify-start gap-2 h-auto py-3" disabled={busy || isDemo} onClick={() => setAction("activate")}>
                  <PlayCircle className="size-5 text-emerald-600" />
                  <span className="text-left"><span className="block font-medium">Restore access</span><span className="block text-xs font-normal text-muted-foreground">Re-activate the tenant — sign-in works again immediately.</span></span>
                </Button>
              ) : (
                <Button variant="outline" className="justify-start gap-2 h-auto py-3 text-destructive hover:text-destructive" disabled={busy || isDemo} onClick={() => setAction("suspend")}>
                  <PauseCircle className="size-5" />
                  <span className="text-left"><span className="block font-medium">Suspend the school</span><span className="block text-xs font-normal text-muted-foreground">Refuses sign-in for every account — for non-payment or on request.</span></span>
                </Button>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Billing ── */}
        <TabsContent value="billing" className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" className="gap-1.5" disabled={busy || isDemo || !!openInvoice} onClick={() => setAction("invoice")}>
              <ReceiptText className="size-4" /> Bill this term
            </Button>
            {openInvoice && <span className="text-xs text-muted-foreground">Open invoice {openInvoice.number} already exists — settle or void it first.</span>}
          </div>
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Term</TableHead>
                    <TableHead className="text-right">Students</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Due / paid</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {detail.invoices.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No invoices yet — bill the term to start the money trail.</TableCell></TableRow>
                  )}
                  {detail.invoices.map((i) => (
                    <InvoiceRowView key={i.id} invoice={i} busy={busy} onPay={() => { setInvoiceTarget(i); setPayChannel("MOMO"); setPayRef(""); setAction("payment"); }} onVoid={() => { setInvoiceTarget(i); setAction("void-invoice"); }} />
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <p className="text-xs text-muted-foreground">
            Settling an invoice is the same event as activating the tenant: the ledger records the money, the control row flips to ACTIVE and the school&apos;s own subscription mirrors the new period.
          </p>
        </TabsContent>

        {/* ── Access ── */}
        <TabsContent value="access" className="mt-4 space-y-4">
          <div className="grid lg:grid-cols-2 gap-4 items-start">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2"><Users className="size-4 text-primary" /> Sign-in index</CardTitle>
                <CardDescription>Accounts routed to this school&apos;s database at sign-in (email → tenant map).</CardDescription>
              </CardHeader>
              <CardContent>
                {detail.users.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-2">No indexed users yet.</p>
                ) : (
                  <ScrollArea className="max-h-80">
                    <ul className="divide-y divide-border">
                      {detail.users.map((u) => (
                        <li key={u.id} className="py-2.5 flex items-center gap-3">
                          <span className="grid place-items-center size-8 rounded-full bg-primary/10 text-primary text-xs font-semibold">
                            {u.email.slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">{u.email}</div>
                            <div className="text-xs text-muted-foreground">{u.role ?? "role pending"} · added {relTime(u.createdAt)}</div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2"><Globe className="size-4 text-primary" /> Web address &amp; database</CardTitle>
                <CardDescription>The tenant&apos;s own corner of the platform.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Address</span>
                  {detail.domain ? (
                    <a className="inline-flex items-center gap-1 text-primary hover:underline font-medium" href={`https://${detail.domain}`} target="_blank" rel="noreferrer">{detail.domain}<ExternalLink className="size-3" /></a>
                  ) : <span className="font-medium">DNS not configured</span>}
                </div>
                <Separator />
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Slug</span><span className="font-mono text-xs">{t.slug}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Database</span><span className="font-mono text-xs">{t.dbName}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Reachable</span>
                  <Badge variant={detail.stats.reachable ? "default" : "destructive"} className={detail.stats.reachable ? "bg-emerald-600" : ""}>{detail.stats.reachable ? "live" : "unreachable"}</Badge>
                </div>
                <Separator />
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    { l: "Students", v: detail.stats.students },
                    { l: "Staff", v: detail.stats.staff },
                    { l: "Classrooms", v: detail.stats.classrooms },
                  ].map((x) => (
                    <div key={x.l} className="rounded-lg border bg-card p-2.5">
                      <div className="text-lg font-bold tabular-nums">{x.v ?? "—"}</div>
                      <div className="text-[11px] text-muted-foreground">{x.l}</div>
                    </div>
                  ))}
                </div>
                {!isDemo && (
                  <Button variant="outline" size="sm" className="w-full gap-1.5 mt-1" onClick={onProvision}>
                    <UserPlus className="size-4" /> Need another school? Provision one
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* ══ workflow dialogs ══ */}
      {/* activate */}
      <AlertDialog open={action === "activate"} onOpenChange={(o) => !o && setAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Activate {t.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Grants a full 120-day term of access (about one GES term). The control row flips to ACTIVE and the school&apos;s own subscription banner updates. Use the Billing tab instead when you want the payment recorded in the ledger.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={() => act({ action: "tenant.activate", tenantId: t.id }, { title: "Tenant activated", description: `${t.name} now has access for a full term.` })}>
              {busy ? "Working…" : "Activate"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* suspend */}
      <AlertDialog open={action === "suspend"} onOpenChange={(o) => !o && setAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Suspend {t.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Every account in this school will be refused at sign-in until you restore access. This is the lever for persistent non-payment — the data is kept safe and nothing is deleted. The school&apos;s proprietor is notified by their banner only after restore.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={busy} onClick={() => act({ action: "tenant.suspend", tenantId: t.id }, { title: "Tenant suspended", description: `${t.name} sign-in is now refused.` })}>
              {busy ? "Working…" : "Suspend the school"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* extend trial */}
      <Dialog open={action === "extend-trial"} onOpenChange={(o) => !o && setAction(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Extend the trial</DialogTitle>
            <DialogDescription>More days on the house for {t.name}. The banner and enforcement follow the new end date automatically.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label htmlFor="extend-days">Days to add</Label>
            <Select value={extendDays} onValueChange={setExtendDays}>
              <SelectTrigger id="extend-days"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["7", "14", "30", "45"].map((d) => <SelectItem key={d} value={d}>{d} days</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Current trial end: {dateStr(t.trialEnd)} → new end ≈ {t.trialEnd ? dateStr(new Date(Math.max(Date.now(), new Date(t.trialEnd).getTime()) + Number(extendDays) * 864e5).toISOString()) : "—"}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setAction(null)}>Cancel</Button>
            <Button disabled={busy} onClick={() => act({ action: "tenant.extend-trial", tenantId: t.id, days: Number(extendDays) }, { title: "Trial extended", description: `${extendDays} more days for ${t.name}.` })}>
              {busy ? "Working…" : `Extend by ${extendDays} days`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* change plan */}
      <Dialog open={action === "set-plan"} onOpenChange={(o) => !o && setAction(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Change the package</DialogTitle>
            <DialogDescription>The module scope this school sees changes on their next load. Billing keeps the rate of the new package.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2.5">
            {(data?.plans ?? []).map((p) => (
              <button
                key={p.code}
                type="button"
                onClick={() => setNewPlan(p.code)}
                className={`w-full flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${newPlan === p.code ? "border-primary bg-primary/5" : "hover:bg-secondary/60"}`}
              >
                <span className={`grid place-items-center size-5 rounded-full border-2 ${newPlan === p.code ? "border-primary" : "border-muted-foreground/40"}`}>
                  {newPlan === p.code && <span className="size-2.5 rounded-full bg-primary" />}
                </span>
                <span className="flex-1">
                  <span className="block font-medium text-sm">{p.name}</span>
                  <span className="block text-xs text-muted-foreground">{p.moduleCount} modules · ₵{(p.pricePerStudentPerTermCents / 100).toFixed(0)}/student/term</span>
                </span>
                {t.planCode === p.code && <Badge variant="secondary">current</Badge>}
              </button>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setAction(null)}>Cancel</Button>
            <Button disabled={busy || !newPlan || newPlan === t.planCode} onClick={() => act({ action: "tenant.set-plan", tenantId: t.id, planCode: newPlan }, { title: "Package changed", description: `${t.name} is now on ${data?.plans.find((p) => p.code === newPlan)?.name}.` })}>
              {busy ? "Working…" : "Apply package"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* bill the term */}
      <AlertDialog open={action === "invoice"} onOpenChange={(o) => !o && setAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bill {t.name} for this term?</AlertDialogTitle>
            <AlertDialogDescription>
              The invoice is priced at the package rate × the school&apos;s live student count ({detail.stats.students ?? "?"} active students on roll{detail.plan ? ` · ₵${(detail.plan.pricePerStudentPerTermCents / 100).toFixed(0)}/student` : ""}), numbered in the platform sequence (NSP-…), and due in 14 days.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={() => act({ action: "tenant.invoice", tenantId: t.id }, { title: "Invoice issued", description: "It is now awaiting settlement in the ledger." })}>
              {busy ? "Working…" : "Issue the invoice"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* record payment */}
      <Dialog open={action === "payment" && !!invoiceTarget} onOpenChange={(o) => !o && setAction(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Settle {invoiceTarget?.number}</DialogTitle>
            <DialogDescription>
              Record the money {t.name} paid. Settling IS activation: the ledger takes the payment, the tenant flips to ACTIVE for a full term and the school&apos;s own subscription mirrors it.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3.5">
            <div className="rounded-lg border bg-secondary/40 p-3 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Amount</span><span className="font-bold tabular-nums">{invoiceTarget ? cedi(invoiceTarget.amountCents) : ""}</span></div>
              <div className="flex justify-between mt-1"><span className="text-muted-foreground">For</span><span>{invoiceTarget?.termLabel} · {invoiceTarget?.studentCount} students</span></div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pay-channel">Channel</Label>
              <Select value={payChannel} onValueChange={setPayChannel}>
                <SelectTrigger id="pay-channel"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(data?.channels ?? ["MOMO", "PAYSTACK", "BANK", "CASH"]).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pay-ref">Reference <span className="text-muted-foreground font-normal">(MoMo transaction id / teller no.)</span></Label>
              <Input id="pay-ref" value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="e.g. MP-2411953-OMO" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setAction(null)}>Cancel</Button>
            <Button disabled={busy || !invoiceTarget} onClick={() => invoiceTarget && act({ action: "tenant.payment", invoiceId: invoiceTarget.id, channel: payChannel, reference: payRef || undefined }, { title: "Payment recorded", description: `${t.name} is ACTIVE for a full term.` })}>
              {busy ? "Working…" : "Record & activate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* void invoice */}
      <AlertDialog open={action === "void-invoice"} onOpenChange={(o) => !o && setAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Void {invoiceTarget?.number}?</AlertDialogTitle>
            <AlertDialogDescription>
              Cancels the open invoice (mistake, goodwill, changed terms). Paid invoices cannot be voided — correct money moves only forward.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Keep it</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={busy} onClick={() => invoiceTarget && act({ action: "tenant.void-invoice", invoiceId: invoiceTarget.id }, { title: "Invoice voided" })}>
              {busy ? "Working…" : "Void the invoice"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/* invoice row with inline payments + actions */
function InvoiceRowView({
  invoice, busy, onPay, onVoid,
}: { invoice: InvoiceRow; busy: boolean; onPay: () => void; onVoid: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <TableRow>
        <TableCell>
          <button type="button" className="font-mono text-xs font-semibold hover:underline min-h-9" onClick={() => setOpen(!open)} aria-expanded={open}>
            {invoice.number}
          </button>
          {invoice.payments.length > 0 && <div className="text-[11px] text-muted-foreground">{invoice.payments.length} payment(s)</div>}
        </TableCell>
        <TableCell className="text-sm">{invoice.termLabel}</TableCell>
        <TableCell className="text-right tabular-nums text-sm">{invoice.studentCount}</TableCell>
        <TableCell className="text-right tabular-nums font-medium">{cedi(invoice.amountCents)}</TableCell>
        <TableCell>
          <Badge variant={invoice.status === "PAID" ? "default" : invoice.status === "VOID" ? "secondary" : "outline"} className={invoice.status === "PAID" ? "bg-emerald-600" : invoice.status === "SENT" ? "border-amber-500/50 text-amber-700 dark:text-amber-300" : ""}>
            {invoice.status}
          </Badge>
        </TableCell>
        <TableCell className="text-xs text-muted-foreground">{invoice.status === "PAID" ? dateStr(invoice.paidAt) : `due ${dateStr(invoice.dueAt)}`}</TableCell>
        <TableCell className="text-right">
          {invoice.status === "SENT" ? (
            <div className="flex justify-end gap-1.5">
              <Button size="sm" className="h-8 gap-1 bg-[#0e5f3f] hover:bg-[#0c5236]" disabled={busy} onClick={onPay}><Banknote className="size-3.5" /> Settle</Button>
              <Button size="sm" variant="outline" className="h-8 text-destructive hover:text-destructive" disabled={busy} onClick={onVoid}><XCircle className="size-3.5" /> Void</Button>
            </div>
          ) : <span className="text-xs text-muted-foreground">{relTime(invoice.paidAt ?? invoice.createdAt)}</span>}
        </TableCell>
      </TableRow>
      {open && (
        <TableRow className="bg-secondary/30 hover:bg-secondary/30">
          <TableCell colSpan={7} className="p-0">
            <div className="p-4 space-y-2">
              <div className="text-xs text-muted-foreground">{invoice.note}</div>
              {invoice.payments.length === 0 ? (
                <div className="text-xs text-muted-foreground italic">No payments recorded on this invoice yet.</div>
              ) : (
                invoice.payments.map((p: PaymentRow) => (
                  <div key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <Badge variant="outline">{p.channel}</Badge>
                    <span className="font-medium tabular-nums">{cedi(p.amountCents)}</span>
                    {p.reference && <span className="font-mono text-xs text-muted-foreground">ref {p.reference}</span>}
                    <span className="text-xs text-muted-foreground ml-auto">{p.recordedBy} · {relTime(p.recordedAt)}</span>
                  </div>
                ))
              )}
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
