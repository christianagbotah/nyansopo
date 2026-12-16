"use client";
// ── Command Center (wave 138 — the head's whole school in one palm) ──
// One mobile-first screen: today's learners-present rate, teachers on
// post (biometric clock-ins), fees collected today, device health, buses,
// library, visitors, actionable alerts and a merged live-activity feed —
// every register that matters, refreshing every 60s from a single
// roundtrip. Built for the phone first: big touch targets, 2×2 KPI
// grid, thumb-reachable quick actions.
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { apiGet } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ModuleHeader, LoadingBlock, EmptyState } from "@/components/ui-helpers";
import { cn } from "@/lib/utils";
import {
  Users, GraduationCap, HandCoins, Radar, Bus, BookOpen, DoorOpen, BellRing,
  Fingerprint, Banknote, CalendarCheck, Cctv, Megaphone, RefreshCcw, CircleAlert,
  TriangleAlert, ArrowUpRight,
} from "lucide-react";

const OPS = "/ops/command";

type Kpis = {
  studentsPresent: { present: number; marked: number; pct: number | null; enrolment: number };
  teachersOnPost: { onPost: number; late: number; total: number; byBiometric: number };
  feesToday: { cents: number; count: number };
  devices: { online: number; total: number };
  buses: { trips: number; riders: number };
  library: { out: number; overdue: number };
  visitors: { onSite: number };
  pendingLeaves: number;
};
type Alert = { id: string; label: string; module: string; tab?: string };
type Activity = { id: string; kind: string; at: string; label: string; detail?: string };
type Board = { date: string; kpis: Kpis; alerts: Alert[]; activity: Activity[] };

const KIND_UI: Record<string, { icon: any; tone: string }> = {
  PUNCH: { icon: Fingerprint, tone: "text-emerald-600 dark:text-emerald-300" },
  PAYMENT: { icon: HandCoins, tone: "text-amber-600 dark:text-amber-300" },
  VISITOR: { icon: DoorOpen, tone: "text-sky-600 dark:text-sky-300" },
  BUS: { icon: Bus, tone: "text-violet-600 dark:text-violet-300" },
  LIBRARY: { icon: BookOpen, tone: "text-rose-600 dark:text-rose-300" },
  SECURITY: { icon: Radar, tone: "text-red-600 dark:text-red-300" },
};

const fmtAgo = (isoAt: string) => {
  const s = Math.floor((Date.now() - new Date(isoAt).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

export function CommandCenter() {
  const { currentSchoolId, session, setModule, schools } = useStore();
  const base = currentSchoolId ? `/api/school/${currentSchoolId}${OPS}` : "";
  const schoolName = schools.find((s) => s.id === currentSchoolId)?.name ?? "your school";

  const [board, setBoard] = useState<Board | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = () => {
    if (!base) return;
    apiGet<Board>(base).then(setBoard).catch((e: Error) => setLoadErr(e.message));
  };
  useEffect(load, [base]);

  /* the live feed refreshes itself every 60s — the head can leave this
     screen open on his desk phone all day */
  useEffect(() => {
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [base]);

  const manualRefresh = () => {
    setRefreshing(true);
    apiGet<Board>(base).then(setBoard).catch(() => undefined).finally(() => setRefreshing(false));
  };

  if (!board) {
    return loadErr ? (
      <EmptyState icon={<CircleAlert className="size-8" />} title="Command center unavailable" hint={loadErr} />
    ) : (
      <LoadingBlock label="Assembling the school…" />
    );
  }

  const k = board.kpis;
  const firstName = (session?.fullName ?? "Head").split(" ").slice(-1)[0];

  return (
    <div className="space-y-4">
      <ModuleHeader
        title={`${greeting()}, ${firstName}`}
        description={`${schoolName} · ${new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })} — the whole school, one screen.`}
        actions={
          <Button variant="outline" size="sm" onClick={manualRefresh} className="min-h-9" aria-label="Refresh now">
            <RefreshCcw className={cn("size-4", refreshing && "animate-spin")} /> Refresh
          </Button>
        }
      />

      {/* ── primary KPI grid — 2×2 on a phone, 4 across on desktop ── */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <button
          onClick={() => setModule("attendance")}
          className="group rounded-xl border bg-card p-4 text-left shadow-sm transition-all hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex items-center justify-between">
            <Users className="size-5 text-primary" />
            <ArrowUpRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums sm:text-3xl">
            {k.studentsPresent.pct != null ? `${k.studentsPresent.pct}%` : "—"}
          </p>
          <p className="text-xs font-medium text-muted-foreground">
            Learners present {k.studentsPresent.marked ? `(${k.studentsPresent.present}/${k.studentsPresent.marked})` : "· not taken yet"}
          </p>
        </button>

        <button
          onClick={() => setModule("staffduty", { tab: "register" })}
          className="group rounded-xl border bg-card p-4 text-left shadow-sm transition-all hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex items-center justify-between">
            <GraduationCap className="size-5 text-primary" />
            <ArrowUpRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums sm:text-3xl">
            {k.teachersOnPost.onPost}
            <span className="text-base font-medium text-muted-foreground">/{k.teachersOnPost.total}</span>
          </p>
          <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
            Staff on post
            {k.teachersOnPost.byBiometric > 0 && (
              <Badge variant="outline" className="h-4 gap-0.5 px-1 text-[9px] text-emerald-600 dark:text-emerald-300">
                <Fingerprint className="size-2.5" /> {k.teachersOnPost.byBiometric} auto
              </Badge>
            )}
          </p>
        </button>

        <button
          onClick={() => setModule("fees")}
          className="group rounded-xl border bg-card p-4 text-left shadow-sm transition-all hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex items-center justify-between">
            <HandCoins className="size-5 text-primary" />
            <ArrowUpRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums sm:text-3xl">
            ₵{Math.round(k.feesToday.cents / 100).toLocaleString()}
          </p>
          <p className="text-xs font-medium text-muted-foreground">
            Collected today · {k.feesToday.count} payment{k.feesToday.count === 1 ? "" : "s"}
          </p>
        </button>

        <button
          onClick={() => setModule("cctv")}
          className="group rounded-xl border bg-card p-4 text-left shadow-sm transition-all hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex items-center justify-between">
            <Radar className="size-5 text-primary" />
            <ArrowUpRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums sm:text-3xl">
            {k.devices.online}
            <span className="text-base font-medium text-muted-foreground">/{k.devices.total}</span>
          </p>
          <p className="text-xs font-medium text-muted-foreground">Devices online (terminals + cameras)</p>
        </button>
      </div>

      {/* ── second tier: campus counters ── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <CounterChip icon={<Bus className="size-4" />} label="Buses today" value={k.buses.trips ? `${k.buses.trips} trip${k.buses.trips === 1 ? "" : "s"} · ${k.buses.riders} aboard` : "no trips logged"} onClick={() => setModule("transport")} />
        <CounterChip icon={<BookOpen className="size-4" />} label="Library out" value={`${k.library.out} book${k.library.out === 1 ? "" : "s"}${k.library.overdue ? ` · ${k.library.overdue} overdue` : ""}`} tone={k.library.overdue ? "warn" : "default"} onClick={() => setModule("library")} />
        <CounterChip icon={<DoorOpen className="size-4" />} label="Visitors on site" value={`${k.visitors.onSite}`} onClick={() => setModule("frontoffice", { tab: "visitors" })} />
        <CounterChip icon={<BellRing className="size-4" />} label="Pending leave" value={`${k.pendingLeaves}`} tone={k.pendingLeaves ? "warn" : "default"} onClick={() => setModule("staffduty", { tab: "leave" })} />
      </div>

      {/* ── actionable alerts ── */}
      {board.alerts.length > 0 && (
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardContent className="space-y-1.5 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <TriangleAlert className="size-4 text-amber-500" /> Needs your attention ({board.alerts.length})
            </p>
            {board.alerts.slice(0, 4).map((a) => (
              <button
                key={a.id}
                onClick={() => setModule(a.module as any, a.tab ? { tab: a.tab } : undefined)}
                className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-2 text-left text-sm hover:bg-amber-500/10"
              >
                <span className="truncate">{a.label}</span>
                <ArrowUpRight className="size-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
              </button>
            ))}
          </CardContent>
        </Card>
      )}

      {/* ── live activity feed ── */}
      <Card>
        <CardContent className="p-0">
          <p className="flex items-center gap-2 border-b px-4 py-3 text-sm font-semibold">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
            </span>
            Live activity
            <span className="ml-auto text-xs font-normal text-muted-foreground">auto-refreshes every minute</span>
          </p>
          {!board.activity.length ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nothing yet today — punches, payments and visitors land here as they happen.</p>
          ) : (
            <ul className="divide-y">
              {board.activity.map((a) => {
                const ui = KIND_UI[a.kind] ?? KIND_UI.SECURITY;
                const Icon = ui.icon;
                return (
                  <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg bg-muted", ui.tone)}>
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{a.label}</p>
                      {a.detail && <p className="truncate text-xs text-muted-foreground">{a.detail}</p>}
                    </div>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{fmtAgo(a.at)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* ── quick actions — a thumb-wide row of the head's daily moves ── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <QuickAction icon={<CalendarCheck className="size-5" />} label="Take attendance" onClick={() => setModule("attendance")} />
        <QuickAction icon={<Banknote className="size-5" />} label="Fee reminders" onClick={() => setModule("sms")} />
        <QuickAction icon={<Cctv className="size-5" />} label="Camera wall" onClick={() => setModule("cctv")} />
        <QuickAction icon={<Megaphone className="size-5" />} label="Broadcast SMS" onClick={() => setModule("sms")} />
      </div>
    </div>
  );
}

function CounterChip({ icon, label, value, tone = "default", onClick }: {
  icon: React.ReactNode; label: string; value: string; tone?: "default" | "warn"; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex min-h-16 items-center gap-3 rounded-xl border bg-card px-4 py-3 text-left shadow-sm transition-all hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg bg-muted", tone === "warn" ? "text-amber-600 dark:text-amber-300" : "text-muted-foreground")}>{icon}</span>
      <span className="min-w-0">
        <span className="block truncate text-xs font-medium text-muted-foreground">{label}</span>
        <span className="block truncate text-sm font-semibold">{value}</span>
      </span>
    </button>
  );
}

function QuickAction({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border bg-card p-4 text-center shadow-sm transition-all hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary">{icon}</span>
      <span className="text-xs font-semibold">{label}</span>
    </button>
  );
}
