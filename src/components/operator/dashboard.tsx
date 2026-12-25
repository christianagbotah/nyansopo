"use client";
/* ── Wave 145 · Operator dashboard — the platform at a glance ──────────────
 * KPIs, the trial watchlist (schools whose trial ends soon or has ended),
 * open invoices awaiting settlement, and a composed activity feed built
 * from the control plane's own money trail (settlements, invoices, tenant
 * provisions) — no extra model needed.
 * ──────────────────────────────────────────────────────────────────────── */
import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Banknote, Building2, CheckCircle2, Clock, ExternalLink, Hourglass, Landmark,
  ReceiptText, ShieldCheck, UserPlus, Users,
} from "lucide-react";
import {
  ConsoleError, ConsoleLoading, StatCard, StatusBadge, cedi, relTime,
  type OperatorData,
} from "./data";

type ActivityItem = { at: string; icon: "payment" | "invoice" | "tenant" | "sent"; title: string; detail: string };

export function OperatorDashboard({
  data, error, refresh, onOpenClient, onGoLedger, onGoClients,
}: {
  data: OperatorData | null;
  error: string | null;
  refresh: () => Promise<void>;
  onOpenClient: (id: string) => void;
  onGoLedger: () => void;
  onGoClients: () => void;
}) {
  const schools = useMemo(() => (data?.tenants ?? []).filter((t) => t.kind === "SCHOOL"), [data]);

  const watchlist = useMemo(
    () => schools.filter((t) => t.status === "TRIALING").sort((a, b) => (a.daysLeft ?? 999) - (b.daysLeft ?? 999)),
    [schools],
  );
  const openInvoices = useMemo(() => (data?.invoices ?? []).filter((i) => i.status === "SENT"), [data]);

  const activity = useMemo<ActivityItem[]>(() => {
    if (!data) return [];
    const items: ActivityItem[] = [];
    for (const i of data.invoices) {
      if (i.status === "PAID" && i.paidAt) {
        items.push({ at: i.paidAt, icon: "payment", title: `${cedi(i.amountCents)} collected — ${i.tenantName}`, detail: `${i.number} · ${i.termLabel} · ${i.studentCount} students` });
      }
      items.push({ at: i.createdAt, icon: i.status === "SENT" ? "sent" : "invoice", title: `${i.status === "SENT" ? "Invoice issued" : "Invoice " + i.number} — ${i.tenantName}`, detail: `${cedi(i.amountCents)} · ${i.termLabel}` });
      for (const p of i.payments) {
        items.push({ at: p.recordedAt, icon: "payment", title: `${p.channel} settlement — ${i.tenantName}`, detail: `${cedi(p.amountCents)} recorded by ${p.recordedBy}${p.reference ? ` · ref ${p.reference}` : ""}` });
      }
    }
    for (const t of schools) {
      items.push({ at: t.createdAt, icon: "tenant", title: `Provisioned — ${t.name}`, detail: `${t.planName} · ${t.town ?? ""}${t.region ? `, ${t.region}` : ""}` });
    }
    return items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 9);
  }, [data, schools]);

  if (error) return <ConsoleError message={error} onRetry={() => refresh()} />;
  if (!data) return <ConsoleLoading label="Loading the platform…" />;

  const s = data.summary;
  const f = data.fin;

  return (
    <div className="space-y-6">
      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={<Building2 />} label="Client schools" value={s.schools} sub={`${s.users} platform users indexed`} onClick={onGoClients} />
        <StatCard icon={<CheckCircle2 />} label="Active" value={s.active} tone="primary" sub={`${f.payingSchools} paying this term`} onClick={onGoClients} />
        <StatCard icon={<Hourglass />} label="Trialing" value={s.trialing} tone={s.trialEnded ? "danger" : "default"} sub={s.trialEnded ? `${s.trialEnded} trial(s) past end — act now` : "all inside their trial window"} onClick={onGoClients} />
        <StatCard icon={<Banknote />} label="Collected this term" value={cedi(f.collectedTermCents)} tone="gold" sub={`${f.collectedTermInvoices} paid invoice${f.collectedTermInvoices === 1 ? "" : "s"}`} onClick={onGoLedger} />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={<ReceiptText />} label="Outstanding" value={cedi(f.outstandingCents)} tone={f.outstandingCents > 0 ? "danger" : "default"} sub={`${f.outstandingInvoices} open invoice${f.outstandingInvoices === 1 ? "" : "s"}`} onClick={onGoLedger} />
        <StatCard icon={<ShieldCheck />} label="Suspended" value={s.suspended} sub={s.suspended ? "accounts refused at sign-in" : "none — healthy"} />
        <StatCard icon={<Users />} label="Platform users" value={s.users} sub="across every tenant index" />
        <StatCard icon={<Building2 />} label="Expired trials" value={s.expired} sub="soft enforcement: reads open, writes 402" onClick={onGoClients} />
      </div>

      {/* trial watchlist */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2"><Clock className="size-4 text-primary" /> Trial watchlist</CardTitle>
        </CardHeader>
        <CardContent>
          {watchlist.length === 0 ? (
            <p className="text-sm text-muted-foreground py-2">No schools are trialing right now — the ledger carries the story.</p>
          ) : (
            <ul className="divide-y divide-border">
              {watchlist.slice(0, 6).map((t) => (
                <li key={t.id} className="py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <button type="button" className="font-medium text-sm hover:underline min-h-9" onClick={() => onOpenClient(t.id)}>{t.name}</button>
                  <StatusBadge status={t.status} />
                  <Badge variant="outline" className="text-[11px]">{t.planName}</Badge>
                  <span className={`text-xs ml-auto ${t.trialEnded ? "text-destructive font-semibold" : "text-muted-foreground"}`}>
                    {t.trialEnded
                      ? `trial ended ${t.daysLeft !== null ? Math.abs(t.daysLeft) : 0} day(s) ago — needs a decision`
                      : t.daysLeft !== null ? `${t.daysLeft} day${t.daysLeft === 1 ? "" : "s"} of trial left` : "trial running"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        {/* open invoices */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2"><ReceiptText className="size-4 text-primary" /> Awaiting settlement</CardTitle>
          </CardHeader>
          <CardContent>
            {openInvoices.length === 0 ? (
              <p className="text-sm text-muted-foreground py-2">Nothing outstanding — every invoice this term is settled.</p>
            ) : (
              <ul className="divide-y divide-border">
                {openInvoices.slice(0, 6).map((i) => (
                  <li key={i.id} className="py-2.5 flex items-center gap-3">
                    <div className="min-w-0">
                      <button type="button" className="font-medium text-sm hover:underline" onClick={() => onOpenClient(i.tenantId)}>{i.tenantName}</button>
                      <div className="text-xs text-muted-foreground font-mono">{i.number} · {i.termLabel}</div>
                    </div>
                    <span className="ml-auto font-semibold tabular-nums">{cedi(i.amountCents)}</span>
                    <Button size="sm" variant="outline" className="h-8 gap-1.5" onClick={() => onOpenClient(i.tenantId)}>Settle<ExternalLink className="size-3" /></Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* activity feed */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2"><Landmark className="size-4 text-primary" /> Recent activity</CardTitle>
          </CardHeader>
          <CardContent>
            {activity.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-2"><Skeleton className="size-4" /> Nothing recorded yet.</div>
            ) : (
              <ul className="space-y-3 max-h-96 overflow-y-auto nice-scroll pr-1">
                {activity.map((a, ix) => (
                  <li key={`${a.at}-${ix}`} className="flex gap-3">
                    <span className={`mt-0.5 grid place-items-center size-7 rounded-full shrink-0 ${
                      a.icon === "payment" ? "bg-emerald-600/10 text-emerald-700 dark:text-emerald-300"
                      : a.icon === "tenant" ? "bg-primary/10 text-primary"
                      : "bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    }`}>
                      {a.icon === "payment" ? <Banknote className="size-3.5" /> : a.icon === "tenant" ? <UserPlus className="size-3.5" /> : <ReceiptText className="size-3.5" />}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium leading-snug">{a.title}</div>
                      <div className="text-xs text-muted-foreground truncate">{a.detail} · {relTime(a.at)}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
