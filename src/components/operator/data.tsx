"use client";
// ── Wave 145 · Operator portal — shared types, data hook & UI atoms ───────
import { useCallback, useEffect, useState } from "react";
import { apiGet } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { AlertTriangle, Banknote, Building2, CheckCircle2, Clock, Loader2, PauseCircle, XCircle } from "lucide-react";

/* ── the console payload (GET /api/platform/tenants) ── */
export type TenantRow = {
  id: string; slug: string; name: string; dbName: string; kind: string; status: string;
  planCode: string; planName: string; pricePerStudentPerTermCents: number;
  adminName: string; adminEmail: string; adminPhone: string | null;
  town: string | null; region: string | null;
  trialStart: string | null; trialEnd: string | null; createdAt: string;
  users: number; trialEnded: boolean; daysLeft: number | null;
};

export type PlanLite = {
  code: string; name: string;
  pricePerStudentPerTermCents: number; moduleCount: number;
};

/* the editor's full catalogue row (GET /api/platform/plans) */
export type PlanRow = {
  id: string;
  code: string; name: string; description: string;
  pricePerStudentPerTermCents: number; maxStudents: number | null;
  trialDays: number; moduleCodes: string[]; features: string[];
  active: boolean; sortOrder: number; schoolCount: number;
};

export type InvoiceRow = {
  id: string; number: string; tenantId: string; tenantName: string;
  planCode: string; termLabel: string; studentCount: number;
  amountCents: number; status: string; dueAt: string | null; paidAt: string | null;
  note: string | null; createdAt: string;
  payments: PaymentRow[];
};

export type PaymentRow = {
  id: string; amountCents: number; channel: string;
  reference: string | null; recordedBy: string; recordedAt: string;
};

export type OperatorData = {
  tenants: TenantRow[];
  domainTemplate: string | null;
  plans: PlanLite[];
  summary: {
    schools: number; trialing: number; trialEnded: number; active: number;
    suspended: number; expired: number; users: number;
  };
  invoices: InvoiceRow[];
  fin: {
    collectedTermCents: number; collectedTermInvoices: number;
    outstandingCents: number; outstandingInvoices: number; payingSchools: number;
  };
  channels: string[];
  swept: number;
};

/* ── client-detail payload (GET /api/platform/tenants/[id]) ── */
export type ClientDetail = {
  tenant: TenantRow & { updatedAt: string };
  plan: {
    code: string; name: string; description: string;
    pricePerStudentPerTermCents: number; maxStudents: number | null;
    trialDays: number; features: string[]; moduleCount: number;
  } | null;
  domain: string | null;
  stats: {
    reachable: boolean; students: number | null; staff: number | null;
    classrooms: number | null; recentLogins: number | null;
  };
  subscription: {
    status: string; currentPeriodStart: string | null; currentPeriodEnd: string | null;
    graceUntil: string | null; cancelledAt: string | null; note: string | null;
  } | null;
  users: { id: string; email: string; role: string | null; createdAt: string }[];
  invoices: InvoiceRow[];
};

/* ── formatters & helpers ── */
export const cedi = (cents: number) =>
  `GH₵${(cents / 100).toLocaleString("en-GH", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

export const relTime = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (Math.abs(mins) < 1) return "just now";
  if (Math.abs(mins) < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (Math.abs(hrs) < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (Math.abs(days) < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

export const dateStr = (iso: string | null | undefined): string =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";

/* ── lifecycle status badge ── */
const STATUS_META: Record<string, { label: string; tone: string; icon: typeof CheckCircle2 }> = {
  TRIALING: { label: "Trialing", tone: "border-sky-600/30 bg-sky-600/10 text-sky-800 dark:text-sky-300", icon: Clock },
  ACTIVE: { label: "Active", tone: "border-emerald-600/30 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300", icon: CheckCircle2 },
  PAST_DUE: { label: "Past due", tone: "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300", icon: AlertTriangle },
  EXPIRED: { label: "Expired", tone: "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300", icon: AlertTriangle },
  SUSPENDED: { label: "Suspended", tone: "border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-300", icon: PauseCircle },
  CANCELLED: { label: "Cancelled", tone: "border-zinc-400/40 bg-zinc-400/10 text-zinc-600 dark:text-zinc-300", icon: XCircle },
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const meta = STATUS_META[status] ?? { label: status, tone: "border-zinc-400/40 bg-zinc-400/10 text-zinc-600 dark:text-zinc-300", icon: Building2 };
  const Icon = meta.icon;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", meta.tone, className)}>
      <Icon className="size-3" aria-hidden />
      {meta.label}
    </span>
  );
}

/* ── KPI stat card ── */
export function StatCard({
  icon, label, value, sub, tone = "default", onClick,
}: {
  icon: React.ReactNode; label: string; value: React.ReactNode; sub?: string;
  tone?: "default" | "primary" | "gold" | "danger"; onClick?: () => void;
}) {
  const tones = {
    default: "text-foreground",
    primary: "text-primary",
    gold: "text-[#b5860f] dark:text-[#e5b83b]",
    danger: "text-destructive",
  } as const;
  return (
    <Card className={cn("h-full", onClick && "cursor-pointer transition-shadow hover:shadow-md")} onClick={onClick}>
      <CardContent className="p-4 flex flex-col gap-1.5">
        <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium uppercase tracking-wide">
          <span className="text-primary/80 [&_svg]:size-4">{icon}</span>
          {label}
        </div>
        <div className={cn("text-2xl font-bold tabular-nums leading-tight", tones[tone])}>{value}</div>
        {sub && <div className="text-xs text-muted-foreground leading-snug">{sub}</div>}
      </CardContent>
    </Card>
  );
}

/* ── console data hook: load + refresh with a busy flag ── */
export function useOperatorData() {
  const [data, setData] = useState<OperatorData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const d = await apiGet<OperatorData>("/api/platform/tenants");
      setData(d);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  // initial console load (project convention: data-loading effects carry the
  // rule disable — the fetch is async, setData happens after the await)
  useEffect(() => { refresh(); }, [refresh]); // eslint-disable-line react-hooks/set-state-in-effect

  return { data, error, refresh };
}

/* ── full-screen loading / error frames for the console views ── */
export function ConsoleLoading({ label = "Loading the console…" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="grid place-items-center py-24 text-muted-foreground">
      <div className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" /> {label}</div>
    </div>
  );
}

export function ConsoleError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-md rounded-xl border border-destructive/40 bg-destructive/10 p-6 text-center">
      <AlertTriangle className="size-6 text-destructive mx-auto mb-2" />
      <div className="font-semibold">The console could not load</div>
      <p className="text-sm text-muted-foreground mt-1">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-4 text-sm font-medium text-primary underline underline-offset-2">
          Try again
        </button>
      )}
    </div>
  );
}

/* ── money icon re-export for views ── */
export const MoneyIcon = Banknote;
