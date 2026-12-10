"use client";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { apiGet, apiPost } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatCard, ModuleHeader, LoadingBlock, SeverityBadge, StatusBadge, EmptyState, FormGrid, FormField } from "@/components/ui-helpers";
import { fmtCedi, fmtDate, fmtDateTime, PAYMENT_LABELS, FLAG_LABELS, fmtDateShort } from "@/lib/format";
import { playSirenSound } from "@/lib/siren-sounds";
import { useToast } from "@/hooks/use-toast";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from "recharts";
import { Banknote, CalendarCheck, Flag, TrendingUp, Users, AlertTriangle, ArrowLeftRight, Inbox, UtensilsCrossed, Calculator, Package, Smartphone, Bus, Droplets, BookOpen, Baby, UserPlus, ClipboardList, MessageSquareText, BellRing, HandCoins, PiggyBank, Receipt, LayoutList, Filter, CalendarClock, Check, X, CalendarPlus, AlarmClock } from "lucide-react";

type Dash = {
  school: any; year: { name: string } | null; term: any;
  stats: { students: number; gender: { M: number; F: number }; staffCount: number; classes: number; billed: number; collected: number; arrears: number; collectionRate: number; flagged: number; riskHigh: number; pendingRequests: number; attendanceRate: number | null; teacherCount?: number; parentCount?: number; unpaidCount?: number; expensesTerm?: number };
  recentPayments: { id: string; receiptNo: string; amount: number; method: string; paidAt: string; student: string; category?: string }[];
  arrearsByClass: { name: string; billed: number; collected: number; arrears: number; students: number }[];
  attendanceTrend: { date: string; rate: number }[];
  flags: { id: string; type: string; severity: string; status: string; amountOwed: number | null; student: string; raisedAt: string; description: string }[];
  inquiries: any[];
};

type DailyTodayRow = { service: string; label: string; cents: number; txns: number };
type ClassroomBand = { classroom: string; m: number; f: number };
type MyClass = { classroomId: string; name: string; learners: number; presentToday: number; absentToday: number; registerTaken?: boolean };

type OpsOverview = {
  daily: { todayCharged: number; todayCollected: number; todayCount: number; monthCollected: number; outstanding: number };
  payroll: { latest: { period: string; status: string; net: number; employerSsnit: number } | null; currentPeriod: string; needsRun: boolean };
  inventory: { stockValue: number; lowStock: number; lowStockItems: { name: string; qty: number; reorder: number; unit: string }[] };
  sms: { credits: number; sentThisMonth: number; autoReceipts: boolean };
  transport: { routes: number; learners: number; capacity: number; fareRevenue: number };
  dailyToday: DailyTodayRow[];
  dailyTodayByMethod?: Record<string, { method: string; cents: number }[]>;
  incomeToday?: { totalCents: number; count: number; invoicesCents: number; dailyCents: number; byMethod: { method: string; cents: number }[] };
  dailyArrearsCents: number;
  classroomBands: ClassroomBand[];
  myClasses: MyClass[];
};

type PaymentsPayload = {
  date: string;
  total: number;
  count: number;
  byMethod: { method: string; cents: number }[];
  bySource: { invoices: number; daily: number };
  rows: { id: string; receiptNo: string; student: string; classroom: string; category: string; amountCents: number; legs: { method: string; amountCents: number; reference?: string | null }[]; paidAt: string; receivedByName: string | null; services: { service: string; cents: number }[] }[];
  services: { id: string; name: string }[];
  classrooms: { id: string; name: string }[];
};

// wave 72 — front-desk appointment requests addressed to the signed-in staff
// member (fetched from ops/frontoffice?action=my; no front-office permission
// needed — every staff-linked user answers their own door from Home)
type MyAppts = {
  staffLinked: boolean;
  requests: {
    id: string; title: string; withName: string; withRole: string;
    visitorPhone: string | null; visitorOrg: string | null; staffCategory: string | null;
    scheduledAt: string | null; durationMin: number | null; location: string | null;
    purpose: string | null; status: string; createdByName: string | null;
    rescheduledFrom: string | null; minutesUntil: number | null;
  }[];
  upcoming: {
    id: string; title: string; withName: string; scheduledAt: string | null;
    durationMin: number | null; location: string | null; status: string; minutesUntil: number | null;
  }[];
};

const SERVICE_ICONS: Record<string, React.ReactNode> = {
  MEAL: <UtensilsCrossed className="size-4 text-muted-foreground" />,
  DRINK: <Droplets className="size-4 text-muted-foreground" />,
  CLASS: <BookOpen className="size-4 text-muted-foreground" />,
  TRANSPORT: <Bus className="size-4 text-muted-foreground" />,
  CARE: <Baby className="size-4 text-muted-foreground" />,
  OTHER: <Package className="size-4 text-muted-foreground" />,
};

const GENDER_COLORS = { boys: "var(--chart-1)", girls: "var(--chart-2)" };

const hhmmAppt = (iso: string | null) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};
// tomorrow at 09:00 — the classic "have them come in the morning" offer
const tomorrowAt9 = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d.toISOString();
};
const apptCountdown = (mins: number | null) => {
  if (mins == null) return null;
  if (mins <= -60) return null;
  if (mins <= -1) return "started";
  if (mins <= 0) return "now";
  if (mins < 60) return `in ${mins} min`;
  if (mins < 1440) return `in ${Math.floor(mins / 60)} h`;
  return `in ${Math.floor(mins / 1440)} d`;
};

export function Dashboard() {
  const { currentSchoolId, setModule, session } = useStore();
  const { toast } = useToast();
  const [data, setData] = useState<Dash | null>(null);
  const [ops, setOps] = useState<OpsOverview | null>(null);
  const [err, setErr] = useState<string | null>(null);
  // CI3 modal_daily_revenue — “income received today” breakdown modal state
  const [revOpen, setRevOpen] = useState(false);
  const [revPreset, setRevPreset] = useState<{ source: string; serviceId: string }>({ source: "all", serviceId: "all" });
  const isTeacher = session?.role === "TEACHER";

  // wave 72 — my appointment requests (front-desk bookings addressed to me)
  const [myAppts, setMyAppts] = useState<MyAppts | null>(null);
  const [apptNote, setApptNote] = useState<Record<string, string>>({});
  const [apptBusy, setApptBusy] = useState<string | null>(null);
  const [pickAppt, setPickAppt] = useState<MyAppts["requests"][number] | null>(null);
  const [pickDate, setPickDate] = useState("");
  const [pickTime, setPickTime] = useState("");
  const chimedRef = useRef<Set<string>>(new Set());

  const loadMyAppts = () => {
    if (!currentSchoolId) return;
    apiGet<MyAppts>(`/api/school/${currentSchoolId}/ops/frontoffice?action=my`)
      .then((r) => {
        setMyAppts(r);
        // T-2-min nudge for my own upcoming meeting — the desk chime's
        // counterpart on the visited staff member's own screen
        for (const a of r.upcoming) {
          if (!a.scheduledAt || chimedRef.current.has(a.id)) continue;
          const mins = Math.round((new Date(a.scheduledAt).getTime() - Date.now()) / 60_000);
          if (mins <= 2 && mins >= -1) {
            chimedRef.current.add(a.id);
            try { playSirenSound("CHIME", 8); } catch { /* audio locked until first gesture */ }
            toast({ title: `Your ${hhmmAppt(a.scheduledAt)} meeting starts in ${Math.max(0, mins)} minute${Math.max(0, mins) === 1 ? "" : "s"}`, description: `${a.withName} — “${a.title}”${a.location ? ` · ${a.location}` : ""}. The front desk is showing the visitor in.` });
          }
        }
      })
      .catch(() => {/* not staff-linked or offline — the card simply stays away */ });
  };

  const respondAppt = async (id: string, decision: "ACCEPT" | "DECLINE" | "RESCHEDULE", note?: string, scheduledAt?: string) => {
    if (!currentSchoolId) return;
    setApptBusy(`${id}:${decision}`);
    try {
      await apiPost(`/api/school/${currentSchoolId}/ops/frontoffice`, {
        action: "appointment-respond", appointmentId: id, decision,
        scheduledAt, note: note?.trim() || undefined,
      });
      toast({
        title: decision === "ACCEPT" ? "Accepted — the front desk sees it live" : decision === "DECLINE" ? "Declined — the desk will relay to the visitor" : "New time proposed — the desk sees it live",
        description: decision === "RESCHEDULE" ? "The front desk will confirm and usher the visitor in at the new time." : undefined,
      });
      setApptNote((n) => ({ ...n, [id]: "" }));
      loadMyAppts();
    } catch (e: any) {
      toast({ title: "Could not respond", description: e.message, variant: "destructive" });
    }
    setApptBusy(null);
  };

  const load = () => {
    if (!currentSchoolId) return;
    apiGet<Dash>(`/api/school/${currentSchoolId}/dashboard`)
      .then(setData)
      .catch((e) => setErr(e.message));
    apiGet<OpsOverview>(`/api/school/${currentSchoolId}/ops/overview`).then(setOps).catch(() => null);
    loadMyAppts();
  };
  useEffect(load, [currentSchoolId]);

  // wave 72 — keep the appointment requests fresh (30 s + on focus) so a
  // booking that lands while the dashboard is open still shows up
  useEffect(() => {
    if (!currentSchoolId) return;
    const t = setInterval(loadMyAppts, 30_000);
    const onFocus = () => loadMyAppts();
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(t); window.removeEventListener("focus", onFocus); };
  }, [currentSchoolId]);

  if (err) return <div className="text-destructive text-sm">{err}</div>;
  if (!data) return <LoadingBlock label="Loading your school…" />;

  const { stats } = data;
  const attData = data.attendanceTrend.map((t) => ({ ...t, date: fmtDateShort(t.date) }));
  const genderData = [
    { name: "Boys", value: stats.gender.M },
    { name: "Girls", value: stats.gender.F },
  ];
  const bands = ops?.classroomBands ?? [];

  return (
    <div>
      <ModuleHeader
        title={`${data.school.name}`}
        description={`${data.term?.name ?? "Term"} · ${data.year?.name ?? "Academic Year"} · ${data.school.town}, ${data.school.region} — ${data.school.motto ?? ""}`}
        actions={
          <>
            <Badge variant="outline" className="gap-1.5"><TrendingUp className="size-3.5" /> {stats.collectionRate}% collected</Badge>
            {stats.pendingRequests > 0 && (
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setModule("admissions")}>
                <Inbox className="size-3.5" /> {stats.pendingRequests} record request{stats.pendingRequests > 1 ? "s" : ""}
              </Button>
            )}
          </>
        }
      />

      {/* wave 72 — appointment requests: the front desk books visitors in
          to see you; accept, decline or offer another time right here — the
          desk sees your answer land in real time on their board */}
      {!!myAppts && !!(myAppts.requests.length || myAppts.upcoming.length) && (
        <Card className="mt-4 border-amber-400/70 shadow-sm dark:border-amber-700/50">
          <CardHeader className="pb-3">
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">
              <CalendarClock className="size-4 text-amber-600" /> Appointment requests
              {!!myAppts.requests.length && (
                <Badge className="gap-1 bg-amber-500 text-white hover:bg-amber-500">
                  <BellRing className="size-3" /> {myAppts.requests.length} awaiting your response
                </Badge>
              )}
              <span className="ml-auto text-xs font-normal text-muted-foreground">from the front desk · answers reach the desk live</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {myAppts.requests.map((a) => (
              <div key={a.id} className="rounded-xl border p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-snug">{a.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {a.withName}{a.visitorOrg ? ` (${a.visitorOrg})` : ""} · {fmtDateTime(a.scheduledAt)}{a.durationMin ? ` · ${a.durationMin} min` : ""}{a.location ? ` · ${a.location}` : ""}
                    </p>
                    {a.purpose && <p className="mt-1 text-xs text-muted-foreground">{a.purpose}</p>}
                    {a.rescheduledFrom && <p className="mt-1 text-[11px] text-muted-foreground">moved from {fmtDateTime(a.rescheduledFrom)}</p>}
                  </div>
                  <Badge variant="outline" className="shrink-0">booked by {a.createdByName ?? "front desk"}</Badge>
                </div>
                <div className="mt-2.5 space-y-2">
                  <Input
                    value={apptNote[a.id] ?? ""}
                    onChange={(e) => setApptNote((n) => ({ ...n, [a.id]: e.target.value }))}
                    placeholder="Optional note to the front desk (e.g. at a GES workshop until noon)"
                    className="h-8 text-xs"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button size="sm" disabled={!!apptBusy} onClick={() => respondAppt(a.id, "ACCEPT", apptNote[a.id])}>
                      <Check /> Accept
                    </Button>
                    <Button size="sm" variant="outline" className="text-destructive" disabled={!!apptBusy} onClick={() => respondAppt(a.id, "DECLINE", apptNote[a.id])}>
                      <X /> Decline
                    </Button>
                    <span className="ml-1 text-xs text-muted-foreground">or offer another time:</span>
                    <Button size="sm" variant="outline" disabled={!!apptBusy} onClick={() => respondAppt(a.id, "RESCHEDULE", apptNote[a.id], new Date(Date.now() + 30 * 60_000).toISOString())}>
                      In 30 min
                    </Button>
                    <Button size="sm" variant="outline" disabled={!!apptBusy} onClick={() => respondAppt(a.id, "RESCHEDULE", apptNote[a.id], new Date(Date.now() + 60 * 60_000).toISOString())}>
                      In 1 hour
                    </Button>
                    <Button size="sm" variant="outline" disabled={!!apptBusy} onClick={() => respondAppt(a.id, "RESCHEDULE", apptNote[a.id], tomorrowAt9())}>
                      Tomorrow 09:00
                    </Button>
                    <Button size="sm" variant="outline" disabled={!!apptBusy} onClick={() => { setPickAppt(a); setPickDate(a.scheduledAt ? new Date(a.scheduledAt).toISOString().slice(0, 10) : ""); setPickTime(a.scheduledAt ? new Date(a.scheduledAt).toTimeString().slice(0, 5) : ""); }}>
                      <CalendarPlus /> Pick a time…
                    </Button>
                  </div>
                </div>
              </div>
            ))}
            {!!myAppts.upcoming.length && (
              <div className="rounded-xl bg-muted/50 p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Your upcoming meetings</p>
                <ul className="mt-1.5 space-y-1.5">
                  {myAppts.upcoming.map((a) => {
                    const cd = apptCountdown(a.minutesUntil);
                    const hot = cd && (cd === "now" || cd === "started" || cd === "in 1 min" || cd === "in 2 min");
                    return (
                      <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="min-w-0 truncate">{a.withName} — “{a.title}”{a.location ? ` · ${a.location}` : ""}</span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          {cd && hot && <Badge className="gap-1 bg-amber-500 text-white hover:bg-amber-500"><AlarmClock className="size-3" /> {cd}</Badge>}
                          <span className="text-xs text-muted-foreground">{hhmmAppt(a.scheduledAt)}{cd && !hot ? ` · ${cd}` : ""}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard icon={<Users className="size-4" />} label="Learners on roll" value={stats.students} sub={`${stats.gender.M} boys · ${stats.gender.F} girls · ${stats.classes} classes`} tone="primary" />
        {isTeacher ? (
          <>
            <StatCard icon={<CalendarCheck className="size-4" />} label="Attendance" value={stats.attendanceRate !== null ? `${stats.attendanceRate}%` : "—"} sub={`last ${data.attendanceTrend.length} school days`} tone="gold" />
            <StatCard icon={<Flag className="size-4" />} label="Flagged learners" value={stats.flagged} sub={`${stats.riskHigh} at high risk`} tone="danger" />
            <StatCard icon={<Users className="size-4" />} label="Staff on roll" value={stats.staffCount} sub="teaching & non-teaching" />
          </>
        ) : (
          <>
            <StatCard icon={<Banknote className="size-4" />} label="Collected this term" value={fmtCedi(stats.collected, { compact: true })} sub={`of ${fmtCedi(stats.billed, { compact: true })} billed`} tone="gold" />
            <StatCard icon={<AlertTriangle className="size-4" />} label="Arrears" value={fmtCedi(stats.arrears, { compact: true })} sub={`${stats.collectionRate}% collection rate`} tone="danger" />
            <StatCard icon={<CalendarCheck className="size-4" />} label="Attendance" value={stats.attendanceRate !== null ? `${stats.attendanceRate}%` : "—"} sub={`last ${data.attendanceTrend.length} school days`} />
          </>
        )}
      </div>

      {!isTeacher && (
        <>
          {/* ── CI3 key metrics — every card links into its module. Duplicates the
              top KPI row never: roll/attendance live up top, so this row shows
              people + today's cash + classes (CI3 dashboard tile set) ── */}
          <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <button onClick={() => setModule("staffhub")} className="rounded-xl border border-r-4 border-r-pink-500 bg-card p-4 text-left hover:bg-secondary/40 transition-colors">
              <div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Active teachers</span><ClipboardList className="size-4 text-pink-500" /></div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{stats.teacherCount ?? "—"}</div>
              <div className="text-[11px] text-muted-foreground">Teaching staff</div>
            </button>
            <button onClick={() => setModule("sms", { tab: "compose" })} className="rounded-xl border border-r-4 border-r-sky-500 bg-card p-4 text-left hover:bg-secondary/40 transition-colors">
              <div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Registered parents</span><MessageSquareText className="size-4 text-sky-500" /></div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{stats.parentCount ?? "—"}</div>
              <div className="text-[11px] text-muted-foreground">Guardians with portal logins</div>
            </button>
            <button onClick={() => { setRevPreset({ source: "all", serviceId: "all" }); setRevOpen(true); }} className="rounded-xl border border-r-4 border-r-emerald-500 bg-card p-4 text-left hover:bg-secondary/40 transition-colors">
              <div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Income received today</span><HandCoins className="size-4 text-emerald-500" /></div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{ops?.incomeToday ? fmtCedi(ops.incomeToday.totalCents, { compact: true }) : "—"}</div>
              <div className="text-[11px] text-muted-foreground">
                {ops?.incomeToday ? `${ops.incomeToday.count} payment${ops.incomeToday.count === 1 ? "" : "s"} · fees ₵${(ops.incomeToday.invoicesCents / 100).toFixed(0)} + daily ₵${(ops.incomeToday.dailyCents / 100).toFixed(0)}` : "click for the breakdown"}
              </div>
            </button>
            <button onClick={() => setModule("classes")} className="rounded-xl border border-r-4 border-r-amber-500 bg-card p-4 text-left hover:bg-secondary/40 transition-colors">
              <div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Classes</span><LayoutList className="size-4 text-amber-500" /></div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{stats.classes}</div>
              <div className="text-[11px] text-muted-foreground">Active classrooms</div>
            </button>
          </div>

          {/* ── CI3 quick actions ── */}
          <Card className="mt-4">
            <CardHeader className="pb-3"><CardTitle className="text-base">Quick actions</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: "Add student", hint: "admit a learner", icon: UserPlus, onClick: () => setModule("students", { tab: "directory" }) },
                { label: "Mark attendance", hint: "today's register", icon: CalendarCheck, onClick: () => setModule("attendance", { tab: "register" }) },
                { label: "Billing", hint: "invoices & items", icon: Banknote, onClick: () => setModule("fees", { tab: "invoices" }) },
                { label: "Take payment", hint: "cashier counter", icon: HandCoins, onClick: () => setModule("cashier", { tab: "portal" }) },
                { label: "Messages", hint: "SMS centre", icon: MessageSquareText, onClick: () => setModule("sms") },
                { label: "Bill reminders", hint: "chase arrears", icon: BellRing, onClick: () => setModule("fees", { tab: "arrears" }) },
              ].map((a) => (
                <button key={a.label} onClick={a.onClick} className="group rounded-xl border bg-card p-3 text-center transition-all hover:-translate-y-0.5 hover:shadow-md">
                  <span className="mx-auto grid size-10 place-items-center rounded-full bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors"><a.icon className="size-5" /></span>
                  <span className="mt-2 block text-xs font-semibold">{a.label}</span>
                  <span className="block text-[10px] text-muted-foreground">{a.hint}</span>
                </button>
              ))}
            </CardContent>
          </Card>

          {/* ── CI3 financial summary — gradient cards ── */}
          <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="rounded-xl bg-gradient-to-br from-pink-500 to-rose-600 p-4 text-white shadow-sm">
              <div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-white/80">Total due invoices</span><Receipt className="size-4" /></div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{fmtCedi(stats.arrears, { compact: true })}</div>
              <div className="text-[11px] text-white/80">outstanding this term</div>
            </div>
            <div className="rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-400 p-4 text-white shadow-sm">
              <div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-white/80">Total income</span><PiggyBank className="size-4" /></div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{fmtCedi(stats.collected, { compact: true })}</div>
              <div className="text-[11px] text-white/80">received this term</div>
            </div>
            <div className="rounded-xl bg-gradient-to-br from-violet-600 to-purple-500 p-4 text-white shadow-sm">
              <div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-white/80">Unpaid invoices</span><AlertTriangle className="size-4" /></div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{stats.unpaidCount ?? "—"}</div>
              <div className="text-[11px] text-white/80">learners still owing</div>
            </div>
            <div className="rounded-xl bg-gradient-to-br from-orange-600 to-amber-500 p-4 text-white shadow-sm">
              <div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-white/80">Termly expenses</span><Calculator className="size-4" /></div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{fmtCedi(stats.expensesTerm ?? 0, { compact: true })}</div>
              <div className="text-[11px] text-white/80">spent this term</div>
            </div>
          </div>
        </>
      )}

      {/* teacher mode — "my classes" grid: classrooms this teacher class-teaches,
          with today's register snapshot; deep-links into the register */}
      {isTeacher && !!ops?.myClasses?.length && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mt-3">
          {ops.myClasses.map((c) => (
            <button key={c.classroomId} onClick={() => setModule("attendance", { classroomId: c.classroomId })}
              className="text-left rounded-xl border bg-card hover:bg-secondary/40 transition-colors p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold leading-tight">{c.name}</span>
                <Users className="size-4 text-muted-foreground shrink-0" />
              </div>
              <div className="mt-1.5 text-xl font-bold tabular-nums">
                {c.learners}<span className="text-xs font-normal text-muted-foreground ml-1">learners</span>
              </div>
              <div className="text-[11px] text-muted-foreground">
                {c.registerTaken ? `${c.presentToday} present · ${c.absentToday} absent today` : "Register not taken today"}
              </div>
              <div className="mt-2 flex items-center gap-1 text-[11px] font-medium text-primary">
                <CalendarCheck className="size-3" /> Take today&rsquo;s register
              </div>
            </button>
          ))}
        </div>
      )}

      {/* ops strip — daily services, payroll, inventory, sms, transport (staff with money scope only) */}
      {ops && !isTeacher && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 mt-3">
          <button onClick={() => setModule("daily")} className="text-left rounded-xl border bg-card hover:bg-secondary/40 transition-colors p-4">
            <div className="flex items-center justify-between"><span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Tuck today</span><UtensilsCrossed className="size-4 text-muted-foreground" /></div>
            <div className="mt-1.5 text-xl font-bold tabular-nums text-primary">{fmtCedi(ops.daily.todayCollected, { compact: true })}</div>
            <div className="text-[11px] text-muted-foreground">{ops.daily.todayCount} charges · {fmtCedi(ops.daily.outstanding, { compact: true })} arrears</div>
          </button>
          <button onClick={() => setModule("payroll")} className="text-left rounded-xl border bg-card hover:bg-secondary/40 transition-colors p-4">
            <div className="flex items-center justify-between"><span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Payroll</span><Calculator className="size-4 text-muted-foreground" /></div>
            <div className="mt-1.5 text-xl font-bold tabular-nums">{ops.payroll.latest ? fmtCedi(ops.payroll.latest.net, { compact: true }) : "—"}</div>
            <div className="text-[11px] text-muted-foreground">{ops.payroll.needsRun ? <span className="text-amber-600 font-medium">Run {ops.payroll.currentPeriod} payroll</span> : `${ops.payroll.latest?.period} · ${ops.payroll.latest?.status.toLowerCase()}`}</div>
          </button>
          <button onClick={() => setModule("inventory")} className="text-left rounded-xl border bg-card hover:bg-secondary/40 transition-colors p-4">
            <div className="flex items-center justify-between"><span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Stock value</span><Package className="size-4 text-muted-foreground" /></div>
            <div className="mt-1.5 text-xl font-bold tabular-nums text-[#a97c0b]">{fmtCedi(ops.inventory.stockValue, { compact: true })}</div>
            <div className="text-[11px] text-muted-foreground">{ops.inventory.lowStock > 0 ? <span className="text-destructive font-medium">{ops.inventory.lowStock} items low</span> : "all stocked"}</div>
          </button>
          <button onClick={() => setModule("sms")} className="text-left rounded-xl border bg-card hover:bg-secondary/40 transition-colors p-4">
            <div className="flex items-center justify-between"><span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">SMS credits</span><Smartphone className="size-4 text-muted-foreground" /></div>
            <div className="mt-1.5 text-xl font-bold tabular-nums">{ops.sms.credits.toLocaleString()}</div>
            <div className="text-[11px] text-muted-foreground">{ops.sms.sentThisMonth} sent this month</div>
          </button>
          <button onClick={() => setModule("transport")} className="text-left rounded-xl border bg-card hover:bg-secondary/40 transition-colors p-4 col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between"><span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">On the buses</span><Bus className="size-4 text-muted-foreground" /></div>
            <div className="mt-1.5 text-xl font-bold tabular-nums">{ops.transport.learners}</div>
            <div className="text-[11px] text-muted-foreground">{ops.transport.routes} routes · {fmtCedi(ops.transport.fareRevenue, { compact: true })}/term</div>
          </button>
        </div>
      )}

      {/* daily-fees strip — per daily-service "received today" cards with a
          per-payment-method breakdown (CI3 parity); click opens the payments
          modal pre-filtered to that service with the full filter set */}
      {ops && !isTeacher && (ops.dailyToday?.length ?? 0) > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-3">
          {ops.dailyToday.map((d) => {
            const mix = ops.dailyTodayByMethod?.[d.service] ?? [];
            return (
              <button key={d.service} onClick={() => { setRevPreset({ source: "daily", serviceId: d.service }); setRevOpen(true); }}
                className="text-left rounded-xl border bg-card hover:bg-secondary/40 transition-colors p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground truncate">{d.label} · today</span>
                  {SERVICE_ICONS[cat(d.label)] ?? SERVICE_ICONS.OTHER}
                </div>
                <div className="mt-1.5 text-xl font-bold tabular-nums text-primary">{fmtCedi(d.cents, { compact: true })}</div>
                <div className="text-[11px] text-muted-foreground">{d.txns} charge{d.txns === 1 ? "" : "s"} received today</div>
                {mix.length > 0 && (
                  <div className="mt-1.5 space-y-0.5">
                    {mix.slice(0, 3).map((m) => (
                      <div key={m.method} className="flex justify-between text-[10px] text-muted-foreground">
                        <span className="truncate">{PAYMENT_LABELS[m.method] ?? m.method}</span>
                        <span className="tabular-nums font-medium">{fmtCedi(m.cents, { compact: true })}</span>
                      </div>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
          <button onClick={() => setModule("daily", { tab: "ledger" })}
            className="text-left rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 transition-colors p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium uppercase tracking-wide text-red-700 dark:text-red-300">Unpaid daily-fee balances</span>
              <AlertTriangle className="size-4 text-red-600 dark:text-red-400" />
            </div>
            <div className="mt-1.5 text-xl font-bold tabular-nums text-destructive">{fmtCedi(ops.dailyArrearsCents, { compact: true })}</div>
            <div className="text-[11px] text-red-700/80 dark:text-red-300/80">open the ledger to chase payments</div>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2"><CardTitle className="text-base">Attendance trend</CardTitle></CardHeader>
          <CardContent className="h-56">
            {attData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={attData} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="attGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="#888" />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} stroke="#888" unit="%" />
                  <Tooltip formatter={(v: any) => [`${v}%`, "Present"]} contentStyle={{ borderRadius: 10, border: "1px solid #e7ddc8" }} />
                  <Area type="monotone" dataKey="rate" stroke="var(--chart-1)" strokeWidth={2.2} fill="url(#attGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full grid place-items-center text-sm text-muted-foreground">No attendance sessions recorded yet — take the first register from the Attendance module.</div>
            )}
          </CardContent>
        </Card>

        {isTeacher ? (
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Today&apos;s classroom</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <div className="text-xs text-muted-foreground">Jump straight into the class toolchain.</div>
              <Button size="sm" variant="outline" className="w-full justify-start gap-2" onClick={() => setModule("attendance")}><CalendarCheck className="size-4" /> Take the register</Button>
              <Button size="sm" variant="outline" className="w-full justify-start gap-2" onClick={() => setModule("gradebook")}><Banknote className="hidden" /><TrendingUp className="size-4" /> Enter assessment marks</Button>
              <Button size="sm" variant="outline" className="w-full justify-start gap-2" onClick={() => setModule("reports")}><Users className="hidden" /><Flag className="size-4" /> Draft report remarks</Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Term collection</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div>
                <div className="flex justify-between text-sm mb-1"><span className="text-muted-foreground">Collected</span><span className="font-semibold">{fmtCedi(stats.collected)}</span></div>
                <div className="h-2.5 rounded-full bg-secondary overflow-hidden">
                  <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${stats.collectionRate}%` }} />
                </div>
              </div>
              <div className="flex justify-between text-sm pt-1 border-t">
                <span className="text-muted-foreground">Outstanding</span>
                <span className="font-semibold text-destructive">{fmtCedi(stats.arrears)}</span>
              </div>
              <div className="text-xs text-muted-foreground">
                Mid-term benchmark: schools should sit above 65% collection by the mid-term break.
              </div>
              <Button size="sm" variant="outline" className="w-full gap-1.5" onClick={() => setModule("fees")}>
                <Banknote className="size-4" /> Open Fees &amp; Billing
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {/* learner distribution — gender split donut + enrolment by classroom */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Learners by gender</CardTitle></CardHeader>
          <CardContent className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={genderData} dataKey="value" nameKey="name" innerRadius={44} outerRadius={68} paddingAngle={3} strokeWidth={0}>
                  <Cell fill={GENDER_COLORS.boys} />
                  <Cell fill={GENDER_COLORS.girls} />
                </Pie>
                <Tooltip formatter={(v: any) => [v, "learners"]} contentStyle={{ borderRadius: 10, border: "1px solid #e7ddc8" }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex items-center justify-center gap-4 -mt-2 pb-1">
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="size-2.5 rounded-full" style={{ background: GENDER_COLORS.boys }} /> Boys · {stats.gender.M}</span>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="size-2.5 rounded-full" style={{ background: GENDER_COLORS.girls }} /> Girls · {stats.gender.F}</span>
            </div>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2"><CardTitle className="text-base">Enrolment by classroom <span className="text-xs font-normal text-muted-foreground">— top 10, boys/girls stacked</span></CardTitle></CardHeader>
          <CardContent className="h-56">
            {bands.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bands} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                  <XAxis dataKey="classroom" tick={{ fontSize: 9 }} stroke="#888" interval={0} angle={-20} textAnchor="end" height={44} />
                  <YAxis tick={{ fontSize: 11 }} stroke="#888" allowDecimals={false} />
                  <Tooltip formatter={(v: any, n: any) => [v, n]} contentStyle={{ borderRadius: 10 }} />
                  <Bar dataKey="m" name="Boys" stackId="a" fill={GENDER_COLORS.boys} radius={[4, 0, 0, 0]} />
                  <Bar dataKey="f" name="Girls" stackId="a" fill={GENDER_COLORS.girls} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full grid place-items-center text-sm text-muted-foreground">No active enrolments yet.</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        {!isTeacher && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Arrears by class</CardTitle></CardHeader>
          <CardContent className="h-64">
            {data.arrearsByClass.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.arrearsByClass.slice(0, 8)} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 9 }} stroke="#888" interval={0} angle={-20} textAnchor="end" height={44} />
                  <YAxis tick={{ fontSize: 11 }} stroke="#888" />
                  <Tooltip formatter={(v: any) => [fmtCedi(Number(v)), "Arrears"]} contentStyle={{ borderRadius: 10 }} />
                  <Bar dataKey="arrears" fill="#c05621" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full grid place-items-center text-sm text-muted-foreground">No billing data yet.</div>
            )}
          </CardContent>
        </Card>
        )}

        <Card>
          <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base flex items-center gap-2"><Flag className="size-4 text-destructive" /> Active flags ({stats.flagged})</CardTitle>
            <Button size="sm" variant="ghost" onClick={() => setModule("students")}>View students</Button>
          </CardHeader>
          <CardContent className="space-y-2.5 max-h-64 overflow-y-auto nice-scroll">
            {data.flags.length === 0 && <div className="text-sm text-muted-foreground py-6 text-center">No active flags — clean register. 🎉</div>}
            {data.flags.map((f) => (
              <div key={f.id} className="rounded-lg border p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-medium text-sm">{f.student}</div>
                  <div className="flex items-center gap-1.5"><SeverityBadge severity={f.severity} /><StatusBadge status={f.status} /></div>
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {FLAG_LABELS[f.type] ?? f.type}{f.amountOwed ? ` — ${fmtCedi(f.amountOwed)}` : ""} · raised {fmtDate(f.raisedAt)}
                </div>
                <p className="text-xs mt-1.5 line-clamp-2 text-muted-foreground">{f.description}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        {!isTeacher && (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Recent receipts</CardTitle></CardHeader>
          <CardContent className="max-h-72 overflow-y-auto nice-scroll">
            <table className="w-full text-sm">
              <tbody>
                {data.recentPayments.map((p) => (
                  <tr key={p.id} className="border-b last:border-0">
                    <td className="py-2.5">
                      <div className="font-medium">{p.student}</div>
                      <div className="text-xs text-muted-foreground">{p.receiptNo} · {PAYMENT_LABELS[p.method] ?? p.method}{p.category === "DAILY" ? " · tuck" : ""}</div>
                    </td>
                    <td className="py-2.5 text-right text-muted-foreground text-xs">{fmtDate(p.paidAt)}</td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">{fmtCedi(p.amount)}</td>
                  </tr>
                ))}
                {!data.recentPayments.length && <tr><td className="py-6 text-center text-muted-foreground">No payments yet this term.</td></tr>}
              </tbody>
            </table>
          </CardContent>
        </Card>
        )}

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Attention needed</CardTitle></CardHeader>
          <CardContent className="space-y-2.5">
            <div className="flex items-center justify-between rounded-lg border border-orange-200 dark:border-orange-900 bg-orange-50 dark:bg-orange-950/40 p-3">
              <div className="flex items-center gap-2.5 text-sm">
                <AlertTriangle className="size-4.5 text-orange-600" />
                <span><b>{stats.riskHigh}</b> {stats.riskHigh === 1 ? "learner" : "learners"} at HIGH/CRITICAL risk</span>
              </div>
              <Button size="sm" variant="outline" onClick={() => setModule("ai")}>Open AI</Button>
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3 text-sm">
              <div className="flex items-center gap-2.5"><ArrowLeftRight className="size-4.5 text-primary" /> <span><b>{data.inquiries.length}</b> recent admission {data.inquiries.length === 1 ? "inquiry" : "inquiries"}</span></div>
              <Button size="sm" variant="outline" onClick={() => setModule("admissions")}>Review</Button>
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3 text-sm">
              <div className="flex items-center gap-2.5"><Flag className="size-4.5 text-destructive" /> <span><b>{stats.flagged}</b> active defaulter {stats.flagged === 1 ? "flag" : "flags"}</span></div>
              <Button size="sm" variant="outline" onClick={() => setModule("students")}>Manage</Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* CI3 modal_daily_revenue — “income received today” breakdown.
          key-remount applies the preset (source/service) as initial state on open */}
      {revOpen && (
        <DailyRevenueDialog
          key={`${revPreset.source}:${revPreset.serviceId}`}
          open={revOpen}
          onOpenChange={setRevOpen}
          preset={revPreset}
        />
      )}

      {/* wave 72 — propose another time for a front-desk appointment: the
          visited staff member picks the slot that works for them */}
      <Dialog open={!!pickAppt} onOpenChange={(o) => { if (!o) setPickAppt(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><CalendarPlus className="size-4" /> Propose another time</DialogTitle>
            <DialogDescription>
              {pickAppt ? <>“{pickAppt.title}” with {pickAppt.withName} — currently {fmtDateTime(pickAppt.scheduledAt)}. The front desk will relay your new time to the visitor.</> : null}
            </DialogDescription>
          </DialogHeader>
          <FormGrid cols={2}>
            <FormField label="Date" required>
              <Input type="date" value={pickDate} onChange={(e) => setPickDate(e.target.value)} />
            </FormField>
            <FormField label="Time" required>
              <Input type="time" value={pickTime} onChange={(e) => setPickTime(e.target.value)} />
            </FormField>
          </FormGrid>
          {pickAppt?.staffCategory && pickAppt.staffCategory !== "ADMINISTRATION" && (() => {
            if (!pickDate) return null;
            const d = new Date(`${pickDate}T${pickTime || "09:00"}:00`);
            const odd = d.getDay() === 0 || d.getDay() === 6 || d.getHours() < 7 || d.getHours() >= 17;
            return odd ? (
              <p className="rounded-md bg-red-50 dark:bg-red-950/40 p-2 text-xs text-red-700 dark:text-red-300">
                Odd hours — visitors cannot see you outside school hours (Mon–Fri 07:00–17:00). Pick a slot within school hours.
              </p>
            ) : null;
          })()}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPickAppt(null)}>Cancel</Button>
            <Button disabled={!!apptBusy} onClick={() => {
              if (!pickAppt || !pickDate || !pickTime) return;
              const at = new Date(`${pickDate}T${pickTime}:00`).toISOString();
              respondAppt(pickAppt.id, "RESCHEDULE", apptNote[pickAppt.id], at);
              setPickAppt(null);
            }}>{apptBusy ? "Sending…" : "Propose new time"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Ask Nyansapo copilot now mounts globally in AppShell (wave 63) */}
    </div>
  );
}

/* ── CI3 modal_daily_revenue.php parity — today's revenue breakdown modal.
   Date picker + source (all / invoice fees / daily fees) + payment-method,
   classroom and daily-service filters; summary cards (total, by source,
   by method — split-aware) and the full payment list underneath. */
function DailyRevenueDialog({ open, onOpenChange, preset }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  preset: { source: string; serviceId: string };
}) {
  const { currentSchoolId } = useStore();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [source, setSource] = useState(preset.source);
  const [method, setMethod] = useState("all");
  const [classroomId, setClassroomId] = useState("all");
  const [serviceId, setServiceId] = useState(preset.serviceId);
  const [rows, setRows] = useState<PaymentsPayload | null>(null);

  // fetch on open + whenever a filter changes (stale-while-revalidate: the
  // previous list stays visible until the new one lands; null shows LoadingBlock)
  useEffect(() => {
    if (!open || !currentSchoolId) return;
    let cancelled = false;
    apiGet<PaymentsPayload>(`/api/school/${currentSchoolId}/ops/overview?action=payments&date=${date}&source=${source}&method=${method}&classroomId=${classroomId}&serviceId=${serviceId}`)
      .then((d) => { if (!cancelled) setRows(d); })
      .catch(() => { if (!cancelled) setRows(null); });
    return () => { cancelled = true; };
  }, [open, currentSchoolId, date, source, method, classroomId, serviceId]);

  const methodOptions = [...(rows?.byMethod ?? [])];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Receipt className="size-4" /> Income received — {rows ? rows.count : "…"} payment{rows?.count === 1 ? "" : "s"}</DialogTitle>
          <DialogDescription>
            {rows ? <>Total <b className="text-primary">{fmtCedi(rows.total)}</b> — invoice fees {fmtCedi(rows.bySource.invoices)} · daily fees {fmtCedi(rows.bySource.daily)}</> : "loading…"}
          </DialogDescription>
        </DialogHeader>

        {/* filters — CI3 modal_daily_revenue: fee type / class / source */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div className="space-y-1">
            <Label className="text-xs">Date</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Source</Label>
            <Select value={source} onValueChange={setSource}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All income</SelectItem>
                <SelectItem value="invoices">Invoice fees</SelectItem>
                <SelectItem value="daily">Daily fees</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Method</Label>
            <Select value={method} onValueChange={setMethod}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All methods</SelectItem>
                {methodOptions.map((m) => <SelectItem key={m.method} value={m.method}>{PAYMENT_LABELS[m.method] ?? m.method}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Class</Label>
            <Select value={classroomId} onValueChange={setClassroomId}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All classes</SelectItem>
                {(rows?.classrooms ?? []).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Service</Label>
            <Select value={serviceId} onValueChange={setServiceId}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All services</SelectItem>
                {(rows?.services ?? []).map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* method mix chips */}
        {rows && rows.byMethod.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {rows.byMethod.map((m) => (
              <Badge key={m.method} variant="secondary" className="gap-1.5">
                {PAYMENT_LABELS[m.method] ?? m.method} · {fmtCedi(m.cents)}
              </Badge>
            ))}
          </div>
        )}

        {/* payment list */}
        {!rows ? (
          <LoadingBlock label="Loading payments…" />
        ) : rows.rows.length === 0 ? (
          <EmptyState icon={<Filter className="size-5" />} title="No payments match" hint="Try widening the filters or another date." />
        ) : (
          <div className="rounded-lg border overflow-hidden">
            <div className="max-h-[46vh] overflow-y-auto nice-scroll">
              <table className="w-full text-sm">
                <thead className="bg-secondary/60 sticky top-0 z-10">
                  <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                    <th className="px-3 py-2 font-semibold">Receipt</th>
                    <th className="px-3 py-2 font-semibold">Learner</th>
                    <th className="px-3 py-2 font-semibold">Class</th>
                    <th className="px-3 py-2 font-semibold">Method</th>
                    <th className="px-3 py-2 font-semibold text-right">Amount</th>
                    <th className="px-3 py-2 font-semibold text-right">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.rows.map((r) => (
                    <tr key={r.id} className="border-b last:border-0 hover:bg-secondary/30">
                      <td className="px-3 py-2.5">
                        <div className="font-mono text-xs">{r.receiptNo}</div>
                        <div className="text-[10px] text-muted-foreground">{r.category === "DAILY" ? "daily fees" : "invoice fees"}{r.services.length ? ` · ${r.services.map((s) => s.service).join(", ")}` : ""}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium">{r.student}</div>
                        {r.receivedByName && <div className="text-[10px] text-muted-foreground">by {r.receivedByName}</div>}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-muted-foreground">{r.classroom || "—"}</td>
                      <td className="px-3 py-2.5">
                        {r.legs.length > 1 ? (
                          <div className="space-y-0.5">
                            {r.legs.map((l, i) => (
                              <div key={i} className="text-[11px] flex items-center gap-1.5">
                                <Badge variant="outline" className="text-[9px] px-1 py-0">split</Badge>
                                <span>{PAYMENT_LABELS[l.method] ?? l.method}</span>
                                <span className="tabular-nums font-medium">{fmtCedi(l.amountCents, { compact: true })}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs">{PAYMENT_LABELS[r.legs[0]?.method] ?? r.legs[0]?.method ?? "—"}</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{fmtCedi(r.amountCents)}</td>
                      <td className="px-3 py-2.5 text-right text-xs text-muted-foreground">{new Date(r.paidAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between px-3 py-2 bg-secondary/40 text-xs">
              <span className="text-muted-foreground">{rows.count} payment{rows.count === 1 ? "" : "s"} · {date}</span>
              <span className="font-semibold tabular-nums">{fmtCedi(rows.total)}</span>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* pick a strip icon from the service label — services are named e.g.
   "Lunch (canteen)", "Sachet Water"; fall back to OTHER */
function cat(label: string): string {
  const l = label.toLowerCase();
  if (/(lunch|breakfast|meal|canteen|food|snack)/.test(l)) return "MEAL";
  if (/(water|drink|juice|sachet|beverage)/.test(l)) return "DRINK";
  if (/(class|lesson|remedial|tutorial|extra)/.test(l)) return "CLASS";
  if (/(transport|bus|fare|shuttle)/.test(l)) return "TRANSPORT";
  if (/(care|creche|nurse|sick)/.test(l)) return "CARE";
  return "OTHER";
}
