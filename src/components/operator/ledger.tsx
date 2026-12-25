"use client";
/* ── Wave 145 · Platform ledger — the money trail ──────────────────────────
 * Every platform invoice and settlement across all tenants, with the
 * financial KPIs and per-channel totals. Settling an invoice here is the
 * same event as activating the tenant.
 * ──────────────────────────────────────────────────────────────────────── */
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Banknote, ExternalLink, ReceiptText, Search, ShieldCheck, TrendingUp } from "lucide-react";
import {
  ConsoleError, ConsoleLoading, StatCard, cedi, dateStr, relTime,
  type OperatorData, type PaymentRow,
} from "./data";

export function PlatformLedger({
  data, error, refresh, onOpenClient,
}: {
  data: OperatorData | null; error: string | null; refresh: () => Promise<void>;
  onOpenClient: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");

  const invoices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.invoices ?? []).filter((i) => {
      if (status !== "ALL" && i.status !== status) return false;
      if (!q) return true;
      return [i.number, i.tenantName, i.termLabel, i.planCode].join(" ").toLowerCase().includes(q);
    });
  }, [data, query, status]);

  const payments = useMemo(
    () =>
      (data?.invoices ?? [])
        .flatMap((i) => i.payments.map((p: PaymentRow) => ({ ...p, invoice: i })))
        .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime())
        .slice(0, 30),
    [data],
  );

  const byChannel = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of payments) m.set(p.channel, (m.get(p.channel) ?? 0) + p.amountCents);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [payments]);

  if (error) return <ConsoleError message={error} onRetry={() => refresh()} />;
  if (!data) return <ConsoleLoading label="Opening the ledger…" />;

  const f = data.fin;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={<Banknote />} label="Collected this term" value={cedi(f.collectedTermCents)} tone="gold" sub={`${f.collectedTermInvoices} paid invoice(s)`} />
        <StatCard icon={<ReceiptText />} label="Outstanding" value={cedi(f.outstandingCents)} tone={f.outstandingCents > 0 ? "danger" : "default"} sub={`${f.outstandingInvoices} open invoice(s)`} />
        <StatCard icon={<ShieldCheck />} label="Paying schools" value={f.payingSchools} tone="primary" sub="ACTIVE tenants" />
        <StatCard icon={<TrendingUp />} label="Avg per paying school" value={f.payingSchools ? cedi(Math.round(f.collectedTermCents / f.payingSchools)) : "—"} sub="this term" />
      </div>

      {/* channel breakdown */}
      {byChannel.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {byChannel.map(([ch, cents]) => (
            <span key={ch} className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs">
              <Banknote className="size-3.5 text-primary" />
              <span className="font-medium">{ch}</span>
              <span className="text-muted-foreground tabular-nums">{cedi(cents)}</span>
            </span>
          ))}
        </div>
      )}

      {/* toolbar */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search invoices — number, school, term…" className="pl-9" aria-label="Search invoices" />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[150px]" aria-label="Filter invoices by status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            <SelectItem value="SENT">Open</SelectItem>
            <SelectItem value="PAID">Paid</SelectItem>
            <SelectItem value="VOID">Void</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* invoices */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>School</TableHead>
                <TableHead>Term</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Due / paid</TableHead>
                <TableHead className="w-10" aria-label="Open client" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.length === 0 && (
                <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No invoices match.</TableCell></TableRow>
              )}
              {invoices.map((i) => (
                <TableRow key={i.id}>
                  <TableCell className="font-mono text-xs font-semibold">{i.number}</TableCell>
                  <TableCell className="text-sm font-medium">{i.tenantName}</TableCell>
                  <TableCell className="text-sm">{i.termLabel}</TableCell>
                  <TableCell className="text-right tabular-nums font-medium">{cedi(i.amountCents)}</TableCell>
                  <TableCell>
                    <Badge variant={i.status === "PAID" ? "default" : i.status === "VOID" ? "secondary" : "outline"} className={i.status === "PAID" ? "bg-emerald-600" : i.status === "SENT" ? "border-amber-500/50 text-amber-700 dark:text-amber-300" : ""}>
                      {i.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{i.status === "PAID" ? dateStr(i.paidAt) : `due ${dateStr(i.dueAt)}`}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm" className="h-8" onClick={() => onOpenClient(i.tenantId)} aria-label={`Open ${i.tenantName}`}>
                      <ExternalLink className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* recent settlements */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="px-4 py-3 border-b font-semibold text-sm">Recent settlements</div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>School</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Recorded by</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.length === 0 && (
                <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No settlements yet.</TableCell></TableRow>
              )}
              {payments.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="text-xs text-muted-foreground">{relTime(p.recordedAt)}</TableCell>
                  <TableCell className="text-sm font-medium">{p.invoice.tenantName}</TableCell>
                  <TableCell><Badge variant="outline">{p.channel}</Badge></TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{p.reference ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums font-medium">{cedi(p.amountCents)}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{p.recordedBy}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
