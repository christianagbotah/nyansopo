"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { apiGet, apiGetCacheable, apiPost, apiPostQueueable } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { DateField } from "@/components/date-field";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ModuleHeader, LoadingBlock, EmptyState } from "@/components/ui-helpers";
import { ReceiptDialog, type ReceiptData } from "@/components/receipts";
import { fmtDateShort, initials, avatarColor, fmtCedi } from "@/lib/format";
import { canAny } from "@/lib/rbac";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CalendarCheck, ChevronLeft, ChevronRight, CloudOff, Save, Users, ScanLine, LogIn, LogOut, Ban, CircleCheck, CircleAlert, OctagonX, Undo2, BarChart3, CalendarDays, CheckCheck, UserX, Download, Printer, ChevronDown, ChevronUp, Search, Bus, Banknote, CreditCard, PlusCircle, Gift, Tag, Sparkles } from "lucide-react";

type AttData = {
  classrooms: { id: string; name: string; grade: string; stage?: string }[];
  session: { id: string; takenByName: string } | null;
  students: { id: string; name: string; rollNo: number | null; status: string | null; markedOffline?: boolean; excusedReason?: string | null }[];
  termId: string;
  /* CI3 daily_fee_collection_mode parity — classroom/hybrid render the fee
     dashboard + per-item inputs on the register; cashier mode hides them */
  feeSettings?: { collectionMode: string };
  /* CI3 save_attendance_and_fees: per-learner fee state rides the register
     payload when the session may view daily services */
  fees?: {
    studentId: string;
    items: { serviceId: string; name: string; category: string; rateCents: number; listRateCents?: number; discountCents?: number; discountName?: string | null; discountMethod?: string | null; discountValue?: number | null; fullDiscount?: boolean; arrearsCents: number; prepaidCents: number; paidTodayCents?: number; optional: boolean; optedOut: boolean; optedIn: boolean; weekly: boolean; weeklyBilled: boolean; chargedToday: boolean }[];
    transport: { routeName: string; stopName: string | null; onewayCents: number; netOnewayCents?: number; fareDiscountCents?: number; fullFareDiscount?: boolean } | null;
    /* CI3 discount block — badges + has_full_discount_on_all_daily_fees */
    discountInfo?: { hasDiscount: boolean; fullDiscountAllFees: boolean; badges: { serviceName: string; name: string; method: string; value: number; offCents: number; netCents: number; free: boolean }[] };
  }[];
};

/* iEduPro attendance statuses — SICK kept for backwards compat (legacy sick-bay
   marks); SICK_HOME / SICK_CLINIC / BUSY / EXCUSED are the CI3 register set. */
const STATUSES = [
  { key: "PRESENT", label: "Present", cls: "bg-emerald-600 text-white", selectCls: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200", letter: "P" },
  { key: "LATE", label: "Late", cls: "bg-amber-500 text-white", selectCls: "border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200", letter: "L" },
  { key: "ABSENT", label: "Absent", cls: "bg-red-600 text-white", selectCls: "border-red-300 bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-200", letter: "A" },
  { key: "SICK", label: "Sick", cls: "bg-orange-400 text-white", selectCls: "border-orange-300 bg-orange-50 text-orange-900 dark:bg-orange-950 dark:text-orange-200", letter: "S" },
  { key: "SICK_HOME", label: "Sick @ home", cls: "bg-orange-600 text-white", selectCls: "border-orange-400 bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200", letter: "SH" },
  { key: "SICK_CLINIC", label: "Sick @ clinic", cls: "bg-orange-800 text-white", selectCls: "border-orange-500 bg-orange-200 text-orange-900 dark:bg-orange-900 dark:text-orange-100", letter: "SC" },
  { key: "BUSY", label: "Busy", cls: "bg-violet-500 text-white", selectCls: "border-violet-300 bg-violet-50 text-violet-900 dark:bg-violet-950 dark:text-violet-200", letter: "B" },
  { key: "EXCUSED", label: "Excused", cls: "bg-gray-400 text-white", selectCls: "border-pink-300 bg-pink-50 text-pink-900 dark:bg-pink-950 dark:text-pink-200", letter: "E" },
];
const STATUS_BY_KEY: Record<string, (typeof STATUSES)[number]> = Object.fromEntries(STATUSES.map((s) => [s.key, s]));

const OPS = "/ops/attendance"; // attendance ops endpoint (register save + analytics + monthly)

/* CI3 fee-dashboard tile gradients per daily fee module (feeding/classes/
   transport/breakfast/water hues mapped onto our service categories —
   no blue/indigo per the house style) */
const FEE_TILE_GRADIENT: Record<string, string> = {
  MEAL: "bg-gradient-to-br from-emerald-500 to-emerald-700",
  DRINK: "bg-gradient-to-br from-cyan-500 to-cyan-700",
  CLASS: "bg-gradient-to-br from-teal-500 to-teal-700",
  CARE: "bg-gradient-to-br from-rose-500 to-rose-700",
  TRANSPORT: "bg-gradient-to-br from-violet-500 to-violet-700",
  OTHER: "bg-gradient-to-br from-amber-500 to-amber-700",
};

/* CI3 updateBalancePreview parity (mark_attendance.php JS): projects the
   wallet state AFTER this register is saved — today's charge lands first
   (prepaid absorbs up to the rate, the remainder raises arrears), then the
   amount typed settles arrears FIFO with any excess banking as prepaid.
   The badge pair on each item re-renders live as the amount / status /
   opt-in toggle change, exactly like the legacy #prepaid_{type}/{arrears}
   spans updated by jQuery. */
export function projectItemBalances(
  it: NonNullable<AttData["fees"]>[number]["items"][number],
  opts: { chargeable: boolean; optionalOn: boolean; paidNowCents: number },
): { prepaid: number; arrears: number } {
  let prepaid = it.prepaidCents;
  let arrears = it.arrearsCents;
  const chargeApplies =
    opts.chargeable && !it.optedOut && (!it.optional || opts.optionalOn) && !it.chargedToday && !it.weeklyBilled;
  if (chargeApplies) {
    if (prepaid >= it.rateCents) prepaid -= it.rateCents;
    else { arrears += it.rateCents - prepaid; prepaid = 0; }
  }
  const paid = opts.paidNowCents;
  if (paid > 0) {
    if (paid >= arrears) { prepaid += paid - arrears; arrears = 0; }
    else arrears -= paid;
  }
  return { prepaid, arrears };
}

export function Attendance() {
  const { currentSchoolId, online, navTarget, session } = useStore();
  const [tab, setTab] = useState("register");
  const [data, setData] = useState<AttData | null>(null);
  const [classId, setClassId] = useState<string | null>(null);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  /* CI3 mark_attendance partial update: on an already-saved day, each learner
     card carries an "update" checkbox — uncheck to leave specific learners out */
  const [updatePicks, setUpdatePicks] = useState<Record<string, boolean>>({});
  const [cardSearch, setCardSearch] = useState("");
  /* CI3 fee collection inputs on the register (save_attendance_and_fees):
     per-learner item amounts + optional toggles + transport usage. Rendered
     only when this session may collect daily fees. */
  const canCollectFees = canAny(session?.permissions, ["daily.collect", "daily.manage"]);
  /* CI3 $show_fee_collection: fee dashboard + per-item inputs + take-payment
     render only when the school's collection mode is classroom or hybrid AND
     this session may collect — cashier mode routes money to the cashier
     console, so the register shows pure attendance. */
  const collectionMode = data?.feeSettings?.collectionMode ?? "HYBRID";
  const showFeeCollection = canCollectFees && (data?.fees?.length ?? 0) > 0 && ["CLASSROOM", "HYBRID"].includes(collectionMode);
  const [feeAmts, setFeeAmts] = useState<Record<string, string>>({}); // `${studentId}:${serviceId}` → ₵
  const [feeToggles, setFeeToggles] = useState<Record<string, boolean>>({}); // optional items ON/OFF
  const [feeUsage, setFeeUsage] = useState<Record<string, string>>({}); // studentId → MORNING|AFTERNOON|BOTH
  /* CI3 modal_take_payment parity — per-learner quick daily-fee payment
     (method + per-item allocation + receipt print) launched from the card */
  const [takePayFor, setTakePayFor] = useState<{ id: string; name: string; rollNo: number | null } | null>(null);
  const [payReceipt, setPayReceipt] = useState<ReceiptData | null>(null);
  const [payReceiptOpen, setPayReceiptOpen] = useState(false);

  /* iEduPro nested nav: preselect the Scanner tab when arriving from a
     Attendance → Scanner deep link, and preselect the classroom when a deep
     link (dashboard "My classes", nav class bands) carries one
     (state adjusted during render) */
  const [appliedTarget, setAppliedTarget] = useState<any>(null);
  if (navTarget !== appliedTarget) {
    setAppliedTarget(navTarget);
    if (navTarget?.tab === "scanner") setTab("scanner");
    // wave 124 — the Help Center deep-links ?module=attendance&tab=register|analytics
    if (navTarget?.tab === "register") setTab("register");
    if (navTarget?.tab === "analytics") setTab("analytics");
    if (navTarget?.classroomId) {
      setClassId(navTarget.classroomId);
      setTab("register");
    }
  }

  const load = () => {
    if (!currentSchoolId) return;
    apiGetCacheable<AttData>(`${OPS_BASE(currentSchoolId)}?action=register&${classId ? `classId=${classId}&` : ""}date=${date}`)
      .then((d) => {
        setData(d);
        if (!classId && d.classrooms.length) return; // first load: wait for class pick
        // CI3 mark_attendance: the unmarked default on the form is ABSENT (2)
        setMarks(Object.fromEntries(d.students.map((s) => [s.id, s.status ?? "ABSENT"])));
        setReasons(Object.fromEntries(d.students.map((s) => [s.id, s.excusedReason ?? ""])));
        setUpdatePicks(Object.fromEntries(d.students.map((s) => [s.id, true])));
        // CI3 fee inputs: prefill each item with what the learner owes on it;
        // optional items start ON only when approved opt-in exists for the day
        const pre: Record<string, string> = {};
        const tg: Record<string, boolean> = {};
        for (const f of d.fees ?? []) {
          for (const it of f.items) {
            if (it.optedOut) continue; // admin approved the skip — no charge today
            if (it.optional) {
              tg[`${f.studentId}:${it.serviceId}`] = it.optedIn;
              if (it.optedIn && it.arrearsCents > 0) pre[`${f.studentId}:${it.serviceId}`] = (it.arrearsCents / 100).toFixed(2);
              continue;
            }
            if (it.arrearsCents > 0) pre[`${f.studentId}:${it.serviceId}`] = (it.arrearsCents / 100).toFixed(2);
          }
        }
        setFeeAmts(pre);
        setFeeToggles(tg);
        setFeeUsage({});
      })
      .catch((e) => toast({ title: "Load failed", description: e.message, variant: "destructive" }));
  };
  useEffect(() => { load(); }, [currentSchoolId, classId, date]);

  const stats = useMemo(() => {
    const vals = Object.values(marks);
    return {
      present: vals.filter((v) => v === "PRESENT").length,
      late: vals.filter((v) => v === "LATE").length,
      absent: vals.filter((v) => v === "ABSENT").length,
      sick: vals.filter((v) => v === "SICK" || v === "SICK_HOME" || v === "SICK_CLINIC").length,
      excused: vals.filter((v) => v === "EXCUSED").length,
      total: vals.length,
    };
  }, [marks]);

  /* CI3 fee-collection dashboard cards (#total_{module}): one gradient tile
     per daily fee module, live-totalling the amounts being typed on the
     register (updateTotals parity — recalculates on every input/status change)
     plus what each module has already banked today for this class. */
  const feeModules = useMemo(() => {
    if (!data?.fees?.length) return [];
    const map = new Map<string, { serviceId: string; name: string; category: string; liveCents: number; bankedCents: number; learners: number }>();
    for (const f of data.fees) {
      for (const it of f.items) {
        if (it.optedOut) continue;
        const row = map.get(it.serviceId) ?? { serviceId: it.serviceId, name: it.name, category: it.category, liveCents: 0, bankedCents: 0, learners: 0 };
        row.bankedCents += it.paidTodayCents ?? 0;
        const st = marks[f.studentId] ?? "ABSENT";
        const active = ["PRESENT", "LATE"].includes(st) && (!it.optional || !!feeToggles[`${f.studentId}:${it.serviceId}`]);
        if (active) {
          row.liveCents += Math.round(parseFloat(feeAmts[`${f.studentId}:${it.serviceId}`] || "0") * 100) || 0;
          row.learners++;
        }
        map.set(it.serviceId, row);
      }
    }
    return Array.from(map.values());
  }, [data, marks, feeAmts, feeToggles]);

  function shiftDate(days: number) {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    setDate(d.toISOString().slice(0, 10));
  }

  function markAll(status: string) {
    setMarks(Object.fromEntries(students.map((s) => [s.id, status])));
  }

  async function save() {
    if (!currentSchoolId || !classId) return;
    // EXCUSED requires a captured reason — block the save until captured
    const missing = students.filter((s) => marks[s.id] === "EXCUSED" && !(reasons[s.id] ?? "").trim());
    if (missing.length) {
      toast({
        title: "Excuse reason required",
        description: `${missing.length} learner${missing.length > 1 ? "s" : ""} marked Excused without a reason: ${missing.slice(0, 3).map((s) => s.name).join(", ")}${missing.length > 3 ? "…" : ""}. Capture why each is excused before saving.`,
        variant: "destructive",
      });
      return;
    }
    setBusy(true);
    try {
      const picked = students.filter((s) => !data?.session || updatePicks[s.id] !== false);
      if (!picked.length) { toast({ title: "Please select at least one learner", variant: "destructive" }); return; }
      const records = picked.map((s) => ({
        studentId: s.id,
        status: marks[s.id] ?? "ABSENT",
        ...(marks[s.id] === "EXCUSED" ? { excusedReason: (reasons[s.id] ?? "").trim() } : {}),
      }));
      /* CI3 fee inputs ride the same save (save_attendance_and_fees): only the
         picked learners, only non-optional items or toggled-ON optionals, and
         only riders when a bus direction was chosen */
      const fees = canCollectFees && (data?.fees?.length ?? 0) > 0 && ["CLASSROOM", "HYBRID"].includes(collectionMode)
        ? picked
            .map((s) => {
              const f = data!.fees!.find((x) => x.studentId === s.id);
              if (!f) return null;
              const items = f.items
                .filter((it) => {
                  if (it.optedOut) return false;
                  if (it.optional) return !!feeToggles[`${s.id}:${it.serviceId}`];
                  return true;
                })
                .map((it) => ({ serviceId: it.serviceId, amountCents: Math.round(parseFloat(feeAmts[`${s.id}:${it.serviceId}`] || "0") * 100) || 0 }))
                .filter((it) => it.amountCents > 0);
              const usage = feeUsage[s.id];
              return items.length || usage ? { studentId: s.id, items, ...(usage ? { transportUsage: usage } : {}) } : null;
            })
            .filter(Boolean)
        : undefined;
      const payload = { action: "save-register", classroomId: classId, date, records, ...(fees?.length ? { fees } : {}) };
      const res = await apiPostQueueable<any>(
        `${OPS_BASE(currentSchoolId)}`, "attendance", payload,
        `Attendance ${data?.classrooms.find((c) => c.id === classId)?.name} · ${date}`,
        (p, clientId) => ({ schoolId: currentSchoolId, classroomId: classId, date, records, ...(fees?.length ? { fees } : {}), clientId })
      );
      if (res.queued) toast({ title: "Saved offline", description: "Register stored on this device — will sync automatically." });
      else {
        const out = res.data ?? {};
        const reversals = (out.chargeOutcomes ?? []).reduce((n: number, o: any) => n + (o.waived || o.credited ? 1 : 0), 0);
        const collected = (out.receipts ?? []).reduce((n: number, r: any) => n + r.amountCents, 0);
        toast({
          title: data?.session ? "Register updated" : "Register saved",
          description: `${records.length} learner${records.length !== 1 ? "s" : ""} marked for ${new Date(date).toLocaleDateString("en-GB")}`
            + (reversals ? ` · ${reversals} charge${reversals > 1 ? "s" : ""} reversed (money held as prepaid)` : "")
            + (collected ? ` · ${fmtCedi(collected)} collected` : ""),
        });
        load(); // refresh the "Taken by" badge + persisted statuses
      }
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  const students: AttData["students"] = data?.students ?? [];
  if (!data) return <LoadingBlock label="Loading register…" />;
  const registerReady = !!classId && Array.isArray(data.students) && (data.termId || data.session);

  return (
    <div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="register" className="gap-1.5"><CalendarCheck className="size-4" /> Register</TabsTrigger>
          <TabsTrigger value="analytics" className="gap-1.5"><BarChart3 className="size-4" /> Analytics</TabsTrigger>
          <TabsTrigger value="monthly" className="gap-1.5"><CalendarDays className="size-4" /> Monthly</TabsTrigger>
          <TabsTrigger value="scanner" className="gap-1.5"><ScanLine className="size-4" /> Scanner</TabsTrigger>
        </TabsList>

        {/* ── classic daily register ── */}
        <TabsContent value="register" className="mt-4">
          <ModuleHeader
            title="Attendance Register"
            description="Daily class register — works fully offline; sessions sync when your data returns."
            actions={
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" className="size-8 p-0" onClick={() => shiftDate(-1)}><ChevronLeft className="size-4" /></Button>
                <DateField value={date} onChange={(v) => setDate(v ?? "")} className="w-36" />
                <Button size="sm" variant="outline" className="size-8 p-0" onClick={() => shiftDate(1)}><ChevronRight className="size-4" /></Button>
              </div>
            }
          />

          <div className="flex flex-wrap items-center gap-2 mb-4">
            <Select value={classId ?? ""} onValueChange={setClassId}>
              <SelectTrigger className="w-64"><SelectValue placeholder="Select a class" /></SelectTrigger>
              <SelectContent>{data.classrooms.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
            </Select>
            {!online && <Badge className="gap-1.5 bg-amber-500 text-white"><CloudOff className="size-3.5" /> Offline — marks will queue</Badge>}
            {data.session && <Badge variant="secondary">Taken by {data.session.takenByName}</Badge>}
          </div>

          {!registerReady ? (
            <Card>
              <CardContent>
                <EmptyState
                  icon={<Users className="size-5" />}
                  title={classId ? "Loading register…" : "Choose a class to open the register"}
                  hint={classId ? undefined : "Select any class above to mark today's attendance."}
                />
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-4">
                <Card><CardContent className="pt-5 pb-4"><div className="text-xs text-muted-foreground uppercase">Present</div><div className="text-2xl font-bold text-emerald-600">{stats.present}</div></CardContent></Card>
                <Card><CardContent className="pt-5 pb-4"><div className="text-xs text-muted-foreground uppercase">Late</div><div className="text-2xl font-bold text-amber-500">{stats.late}</div></CardContent></Card>
                <Card><CardContent className="pt-5 pb-4"><div className="text-xs text-muted-foreground uppercase">Absent</div><div className="text-2xl font-bold text-destructive">{stats.absent}</div></CardContent></Card>
                <Card><CardContent className="pt-5 pb-4"><div className="text-xs text-muted-foreground uppercase">Sick</div><div className="text-2xl font-bold text-orange-500">{stats.sick}</div></CardContent></Card>
                <Card><CardContent className="pt-5 pb-4"><div className="text-xs text-muted-foreground uppercase">Excused</div><div className="text-2xl font-bold text-muted-foreground">{stats.excused}</div></CardContent></Card>
                <Card><CardContent className="pt-5 pb-4"><div className="text-xs text-muted-foreground uppercase">Rate</div><div className="text-2xl font-bold text-primary">{stats.total ? Math.round(((stats.present + stats.late) / stats.total) * 100) : 0}%</div></CardContent></Card>
              </div>

              {/* CI3 fee-collection dashboard (mark_attendance #fee_dashboard):
                  sticky gradient cards per daily fee module — the live total for
                  each module updates in real time as amounts are typed (the
                  user's headline ask), plus what the module has banked today. */}
              {showFeeCollection && feeModules.length > 0 && (
                <Card className="mb-3 sticky top-2 z-20 shadow-lg">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex flex-wrap items-center gap-2">
                      <CreditCard className="size-4" /> Fee collection dashboard
                      <Badge variant="outline" className="text-[10px] font-normal">{collectionMode === "CLASSROOM" ? "Classroom mode" : "Hybrid mode"}</Badge>
                      <span className="ml-auto text-[11px] font-normal text-muted-foreground">live totals update as amounts are entered</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pb-3">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                      {feeModules.map((fm) => (
                        <div key={fm.serviceId} className={cn("rounded-lg p-2.5 text-white shadow-sm", FEE_TILE_GRADIENT[fm.category] ?? "bg-gradient-to-br from-stone-500 to-stone-700")}>
                          <div className="text-[10px] uppercase tracking-wide opacity-90 truncate" title={fm.name}>{fm.name}</div>
                          <div className="text-lg font-bold tabular-nums leading-tight">{fmtCedi(fm.liveCents)}</div>
                          <div className="text-[9px] opacity-85">{fmtCedi(fm.bankedCents, { compact: true })} banked today · {fm.learners} collecting</div>
                        </div>
                      ))}
                      <div className="rounded-lg border-2 border-dashed p-2.5">
                        <div className="text-[10px] uppercase tracking-wide text-muted-foreground">This save</div>
                        <div className="text-lg font-bold tabular-nums leading-tight text-primary">{fmtCedi(feeModules.reduce((n, m) => n + m.liveCents, 0))}</div>
                        <div className="text-[9px] text-muted-foreground">{fmtCedi(feeModules.reduce((n, m) => n + m.bankedCents, 0))} already in today</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
              {canCollectFees && (data?.fees?.length ?? 0) > 0 && collectionMode === "CASHIER" && (
                <div className="mb-3 flex items-center gap-2 rounded-xl border border-muted bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  <Banknote className="size-4" /> Fee collection is cashier-only for this school — the register stays pure attendance.
                </div>
              )}

              {/* CI3 mark_attendance card grid — sticky filter bar + bulk-select +
                colour-coded status select per learner, cards dim when excluded */}
              <Card className="mb-3">
                <CardContent className="p-3 flex flex-wrap items-center gap-2">
                  <Select value={classId ?? ""} onValueChange={setClassId}>
                    <SelectTrigger className="w-56 h-9"><SelectValue placeholder="Select class" /></SelectTrigger>
                    <SelectContent>{data.classrooms.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                  </Select>
                  <DateField value={date} onChange={(v) => setDate(v ?? "")} className="w-36 h-9" />
                  <div className="relative flex-1 min-w-40">
                    <Search className="size-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input value={cardSearch} onChange={(e) => setCardSearch(e.target.value)} placeholder="Type Student Name..." className="h-9 pl-8" />
                  </div>
                  {!online && <Badge className="gap-1.5 bg-amber-500 text-white"><CloudOff className="size-3.5" /> Offline — marks will queue</Badge>}
                  {data.session && <Badge variant="secondary">Taken by {data.session.takenByName}</Badge>}
                </CardContent>
              </Card>

              {/* bulk select bar (CI3 amber) — only when records exist */}
              {data.session && (
                <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-gradient-to-r from-amber-50 to-amber-100 dark:from-amber-950/50 dark:to-amber-900/30 px-3 py-2">
                  <Checkbox
                    checked={students.every((s) => updatePicks[s.id] !== false)}
                    onCheckedChange={(v) => setUpdatePicks(Object.fromEntries(students.map((s) => [s.id, !!v])))}
                    aria-label="Select all students"
                  />
                  <span className="text-sm font-medium text-amber-900 dark:text-amber-200">Select All Students</span>
                  <span className="text-xs text-amber-700 dark:text-amber-300/80">(uncheck to update specific students only)</span>
                  <span className="ml-auto text-xs font-semibold text-amber-800 dark:text-amber-200">{students.filter((s) => updatePicks[s.id] !== false).length}/{students.length} included in this save</span>
                </div>
              )}

              <Card>
                <CardHeader className="pb-3 flex-row items-center justify-between space-y-0 flex-wrap gap-2">
                  <CardTitle className="text-base">{data.classrooms.find((c) => c.id === classId)?.name} · {new Date(date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</CardTitle>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="outline" className="gap-1.5" onClick={() => markAll("PRESENT")} title="Mark every learner Present">
                      <CheckCheck className="size-4" /> All present
                    </Button>
                    <Button size="sm" variant="outline" className="gap-1.5 text-destructive hover:text-destructive" onClick={() => markAll("ABSENT")} title="Mark every learner Absent">
                      <UserX className="size-4" /> All absent
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="pb-4">
                  <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(240px,1fr))]">
                    {students.filter((s) => !cardSearch.trim() || s.name.toLowerCase().includes(cardSearch.trim().toLowerCase())).map((s, i) => {
                      const st = STATUS_BY_KEY[marks[s.id] ?? "ABSENT"] ?? STATUSES[0];
                      const excluded = data.session && updatePicks[s.id] === false;
                      return (
                        <div key={s.id} className={cn("rounded-xl border-2 bg-card p-3 transition-all hover:border-primary/50", excluded && "opacity-50", excluded ? "border-transparent" : "border-transparent")}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-sm font-semibold truncate" title={s.name}>{s.name}</div>
                              <div className="text-[11px] text-muted-foreground">#{s.rollNo ?? i + 1}{s.markedOffline ? " · offline mark" : ""}</div>
                            </div>
                            {data.session && (
                              <Checkbox
                                checked={updatePicks[s.id] !== false}
                                onCheckedChange={(v) => setUpdatePicks((p) => ({ ...p, [s.id]: !!v }))}
                                aria-label={`Update ${s.name}`}
                                title="Include in this save"
                              />
                            )}
                          </div>
                          <label className="mt-2 block">
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Attendance status</span>
                            <select
                              value={marks[s.id] ?? "ABSENT"}
                              onChange={(e) => setMarks((m) => ({ ...m, [s.id]: e.target.value }))}
                              className={cn("mt-1 w-full rounded-lg border-2 px-2.5 py-1.5 text-sm font-semibold outline-none transition-colors", st.selectCls)}
                              aria-label={`Attendance status for ${s.name}`}
                            >
                              {STATUSES.map((x) => <option key={x.key} value={x.key}>{x.key === "PRESENT" ? "Present (P)" : x.key === "ABSENT" ? "Absent (A)" : x.key === "LATE" ? "Late (L)" : x.key === "SICK_HOME" ? "Sick-Home (S)" : x.key === "SICK_CLINIC" ? "Sick-Clinic (C)" : x.key === "EXCUSED" ? "Excused (E)" : x.label}</option>)}
                            </select>
                          </label>
                          {(marks[s.id] ?? "ABSENT") === "EXCUSED" && (
                            <div className="mt-2">
                              <Textarea
                                rows={2}
                                value={reasons[s.id] ?? ""}
                                onChange={(e) => setReasons((r) => ({ ...r, [s.id]: e.target.value }))}
                                placeholder="Reason for excused absence (required)"
                                className="text-xs"
                                aria-label={`Reason for ${s.name}`}
                              />
                              <p className="mt-0.5 text-[10px] text-muted-foreground">E.g. medical appointment, family emergency.</p>
                            </div>
                          )}

                          {/* CI3 fee collection inputs (save_attendance_and_fees):
                              per-item amounts for chargeable learners, optional
                              items toggle, riders pick the bus direction.
                              Discount parity (mark_attendance.php): a learner
                              with has_full_discount_on_all_daily_fees gets the
                              green 100% card instead of fee inputs; partial
                              discounts render the green "₵X off" strip and the
                              net charge as the input placeholder. */}
                          {(() => {
                            const feeRow = showFeeCollection ? (data.fees?.find((f) => f.studentId === s.id) ?? null) : null;
                            if (!feeRow || !feeRow.items.length) return null;
                            if (!["PRESENT", "LATE"].includes(marks[s.id] ?? "ABSENT")) return null; // not chargeable today
                            /* CI3 students_with_full_discount — the whole fee block
                               (inputs AND the bus picker) is replaced by the hero card */
                            if (feeRow.discountInfo?.fullDiscountAllFees) {
                              return (
                                <div className="mt-2 rounded-lg border-2 border-emerald-400/70 bg-gradient-to-br from-emerald-50 to-green-50 dark:from-emerald-950/50 dark:to-green-950/40 p-2.5 text-center">
                                  <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                                    <Gift className="size-3.5" /> 100% Discount Applied
                                  </div>
                                  <div className="text-[10px] text-emerald-700/80 dark:text-emerald-400/80 mt-0.5">No fees required for this student — all daily fees are covered.</div>
                                  {feeRow.discountInfo.badges.length > 0 && (
                                    <div className="mt-1 flex flex-wrap justify-center gap-1">
                                      {feeRow.discountInfo.badges.map((b, i) => (
                                        <span key={i} className="rounded-full bg-emerald-100 dark:bg-emerald-900/60 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-800 dark:text-emerald-300">
                                          {b.serviceName}: {b.method === "PERCENT" ? `${b.value}%` : `₵${(b.offCents / 100).toFixed(2)}`} (FREE)
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            }
                            return (
                              <div className="mt-2 rounded-lg border bg-secondary/30 p-2 space-y-1.5">
                                <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Daily fees</div>
                                {/* CI3 discount badge block — green, per-service terms:
                                    "Feeding: 50% | ₵5.00 (FREE)" (percentage | money off) */}
                                {feeRow.discountInfo?.hasDiscount && feeRow.discountInfo.badges.length > 0 && (
                                  <div className="rounded-lg border border-emerald-300/70 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-1.5">
                                    <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                                      <Tag className="size-3" /> Discount Applied
                                    </div>
                                    <div className="mt-0.5 space-y-px">
                                      {feeRow.discountInfo.badges.map((b, i) => (
                                        <div key={i} className="text-[10px] text-emerald-800 dark:text-emerald-200">
                                          <b>{b.serviceName}:</b> {b.method === "PERCENT" ? `${b.value}%` : `₵${(b.offCents / 100).toFixed(2)}`} | ₵{(b.offCents / 100).toFixed(2)} off
                                          {b.free && <span className="font-bold"> (FREE)</span>}
                                          <span className="text-emerald-700/70 dark:text-emerald-400/70"> · {b.name}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {feeRow.items.map((it) => {
                                  const key = `${s.id}:${it.serviceId}`;
                                  if (it.optedOut) {
                                    return (
                                      <div key={it.serviceId} className="flex items-center justify-between text-[11px] text-muted-foreground">
                                        <span className="line-through">{it.name}</span>
                                        <Badge variant="outline" className="text-[9px] px-1.5 text-amber-700 dark:text-amber-300 border-amber-400/50">opt-out approved</Badge>
                                      </div>
                                    );
                                  }
                                  /* CI3: a row the discount covers 100% renders as a
                                     green FREE strip (legacy hid the row; the strip
                                     keeps the register self-explanatory) */
                                  if (it.fullDiscount && (it.arrearsCents ?? 0) <= 0) {
                                    return (
                                      <div key={it.serviceId} className="flex items-center justify-between rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-1">
                                        <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                          <Sparkles className="size-3" /> {it.name} — FREE
                                        </span>
                                        <span className="text-[9px] text-emerald-600/80 dark:text-emerald-400/80">{it.discountName ?? "discount"}{it.discountMethod === "PERCENT" && it.discountValue != null ? ` · ${it.discountValue}%` : ""}</span>
                                      </div>
                                    );
                                  }
                                  const optionalOn = it.optional ? !!feeToggles[key] : true;
                                  const amt = feeAmts[key] ?? "";
                                  /* live projected wallet state (CI3 updateBalancePreview):
                                     today's charge lands, then the typed amount settles arrears
                                     FIFO with excess banking as prepaid — re-renders on every
                                     keystroke, status flip and opt-in toggle */
                                  const chargeable = ["PRESENT", "LATE"].includes(marks[s.id] ?? "ABSENT");
                                  const proj = projectItemBalances(it, {
                                    chargeable,
                                    optionalOn,
                                    paidNowCents: Math.round(parseFloat(amt || "0") * 100) || 0,
                                  });
                                  const projLive = proj.prepaid !== it.prepaidCents || proj.arrears !== it.arrearsCents;
                                  /* CI3 placeholder = the NET charge (discounted rate) */
                                  const netPlaceholder = (it.arrearsCents > 0 ? "0.00" : (it.rateCents / 100).toFixed(2));
                                  return (
                                    <div key={it.serviceId} className="space-y-0.5">
                                      <div className="flex items-center gap-1.5">
                                        {it.optional && (
                                          <input
                                            type="checkbox"
                                            className="accent-primary size-3.5 shrink-0"
                                            checked={optionalOn}
                                            title="Opt in for today"
                                            onChange={(e) => {
                                              setFeeToggles((t) => ({ ...t, [key]: e.target.checked }));
                                              if (e.target.checked && !feeAmts[key]) {
                                                setFeeAmts((a) => ({ ...a, [key]: ((it.arrearsCents > 0 ? it.arrearsCents : it.rateCents) / 100).toFixed(2) }));
                                              }
                                            }}
                                          />
                                        )}
                                        <span className={`text-[11px] truncate flex-1 ${it.optional && !optionalOn ? "text-muted-foreground line-through" : ""}`} title={`${it.name} — rate ${fmtCedi(it.listRateCents ?? it.rateCents)}${it.discountCents ? ` · discount −${fmtCedi(it.discountCents)}` : ""} · arrears ${fmtCedi(it.arrearsCents)} · prepaid ${fmtCedi(it.prepaidCents)}`}>
                                          {it.name}
                                          {it.discountCents ? <span className="text-emerald-700 dark:text-emerald-400"> · {fmtCedi(it.rateCents, { compact: true })} <span className="line-through opacity-60">{fmtCedi(it.listRateCents ?? it.rateCents, { compact: true })}</span></span> : null}
                                          {it.weekly && <span className="text-cyan-700 dark:text-cyan-400"> ·wk</span>}
                                          {it.chargedToday && <span className="text-emerald-700 dark:text-emerald-400"> ✓</span>}
                                        </span>
                                        {(it.optional ? optionalOn : true) && (
                                          <Input
                                            type="number" min="0" step="0.5" placeholder={netPlaceholder}
                                            className="h-7 w-20 px-1.5 text-right tabular-nums text-xs"
                                            value={amt}
                                            onChange={(e) => setFeeAmts((a) => ({ ...a, [key]: e.target.value }))}
                                          />
                                        )}
                                      </div>
                                      {/* CI3 green strip: "🎁 Discount: ₵X.XX off" (method-aware) */}
                                      {it.discountCents ? (
                                        <div className="flex items-center gap-1 rounded bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">
                                          <Tag className="size-2.5" /> Discount: ₵{(it.discountCents / 100).toFixed(2)} off{it.discountName ? ` (${it.discountName})` : ""}
                                        </div>
                                      ) : null}
                                      {/* CI3 prepaid / arrears badge pair per fee module
                                          (mark_attendance #prepaid_{type}_{id} / #arrears_{type}_{id}) —
                                          values are the PROJECTED wallet state after save (live) */}
                                      <div className="flex items-center gap-1">
                                        <span
                                          className={cn(
                                            "inline-flex items-center gap-0.5 rounded px-1 py-px text-[9px] font-semibold tabular-nums transition-colors",
                                            proj.prepaid > 0
                                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                              : "bg-muted text-muted-foreground",
                                            projLive && "ring-1 ring-emerald-400/60",
                                          )}
                                          title={projLive ? `now ${fmtCedi(it.prepaidCents)} → ${fmtCedi(proj.prepaid)} after save` : `Prepaid ${fmtCedi(it.prepaidCents)}`}
                                        >
                                          <PlusCircle className="size-2.5" /> Prepaid {fmtCedi(proj.prepaid, { compact: true })}
                                        </span>
                                        <span
                                          className={cn(
                                            "inline-flex items-center gap-0.5 rounded px-1 py-px text-[9px] font-semibold tabular-nums transition-colors",
                                            proj.arrears > 0
                                              ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                                              : "bg-muted text-muted-foreground",
                                            projLive && "ring-1 ring-red-400/60",
                                          )}
                                          title={projLive ? `now ${fmtCedi(it.arrearsCents)} → ${fmtCedi(proj.arrears)} after save` : `Arrears ${fmtCedi(it.arrearsCents)}`}
                                        >
                                          <CircleAlert className="size-2.5" /> Arrears {fmtCedi(proj.arrears, { compact: true })}
                                        </span>
                                      </div>
                                    </div>
                                  );
                                })}
                                {feeRow.transport && !feeRow.transport.fullFareDiscount && (
                                  <div className="flex items-center gap-1.5 pt-1 border-t">
                                    <Bus className="size-3.5 text-emerald-600 shrink-0" />
                                    <span className="text-[11px] text-muted-foreground truncate flex-1" title={`${feeRow.transport.routeName} — one-way ${fmtCedi(feeRow.transport.onewayCents)}${feeRow.transport.fareDiscountCents ? ` · discount −${fmtCedi(feeRow.transport.fareDiscountCents)}` : ""}${feeRow.transport.stopName ? ` · ${feeRow.transport.stopName}` : ""}`}>
                                      {feeRow.transport.routeName}
                                      {feeRow.transport.fareDiscountCents ? <span className="text-emerald-700 dark:text-emerald-400"> · {fmtCedi(feeRow.transport.netOnewayCents ?? feeRow.transport.onewayCents, { compact: true })} <span className="line-through opacity-60">{fmtCedi(feeRow.transport.onewayCents, { compact: true })}</span></span> : null}
                                    </span>
                                    <select
                                      value={feeUsage[s.id] ?? ""}
                                      onChange={(e) => setFeeUsage((u) => ({ ...u, [s.id]: e.target.value }))}
                                      className="h-7 rounded-md border bg-card px-1.5 text-[11px]"
                                      aria-label={`Bus usage for ${s.name}`}
                                    >
                                      <option value="">no bus</option>
                                      <option value="MORNING">AM · {fmtCedi(feeRow.transport.netOnewayCents ?? feeRow.transport.onewayCents, { compact: true })}</option>
                                      <option value="AFTERNOON">PM · {fmtCedi(feeRow.transport.netOnewayCents ?? feeRow.transport.onewayCents, { compact: true })}</option>
                                      <option value="BOTH">Both · {fmtCedi((feeRow.transport.netOnewayCents ?? feeRow.transport.onewayCents) * 2, { compact: true })}</option>
                                    </select>
                                  </div>
                                )}
                                {feeRow.transport?.fullFareDiscount && (
                                  <div className="flex items-center justify-between rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-1">
                                    <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                      <Bus className="size-3" /> {feeRow.transport.routeName} — FREE ride
                                    </span>
                                    <span className="text-[9px] text-emerald-600/80 dark:text-emerald-400/80">fare discount</span>
                                  </div>
                                )}
                                {(() => {
                                  const totalCents = feeRow.items
                                    .filter((it) => !it.optedOut && (it.optional ? !!feeToggles[`${s.id}:${it.serviceId}`] : true))
                                    .reduce((n, it) => n + (Math.round(parseFloat(feeAmts[`${s.id}:${it.serviceId}`] || "0") * 100) || 0), 0);
                                  if (totalCents <= 0) return null;
                                  const settle = feeRow.items
                                    .filter((it) => !it.optedOut && (it.optional ? !!feeToggles[`${s.id}:${it.serviceId}`] : true))
                                    .reduce((n, it) => n + Math.min(Math.round(parseFloat(feeAmts[`${s.id}:${it.serviceId}`] || "0") * 100) || 0, it.arrearsCents), 0);
                                  return (
                                    <div className="pt-1 border-t flex items-center justify-between text-[11px]">
                                      <span className="text-muted-foreground">collecting <b className="text-foreground">{fmtCedi(totalCents)}</b></span>
                                      <span className="text-muted-foreground">settles {fmtCedi(settle)} · advance {fmtCedi(Math.max(0, totalCents - settle))}</span>
                                    </div>
                                  );
                                })()}
                              </div>
                            );
                          })()}
                          {/* CI3 modal_take_payment parity — quick per-learner daily-fee
                               payment (method + per-item allocation + receipt print);
                               hidden for fully-discounted learners (nothing to take) */}
                          {showFeeCollection && (data.fees?.find((f) => f.studentId === s.id)?.items.length ?? 0) > 0 && !data.fees?.find((f) => f.studentId === s.id)?.discountInfo?.fullDiscountAllFees && (
                            <Button
                              size="sm" variant="outline"
                              className="mt-2 h-7 w-full gap-1 text-[11px]"
                              onClick={() => setTakePayFor({ id: s.id, name: s.name, rollNo: s.rollNo })}
                            >
                              <Banknote className="size-3.5" /> Take payment
                            </Button>
                          )}
                        </div>
                      );
                    })}
                    {students.length > 0 && !students.filter((s) => !cardSearch.trim() || s.name.toLowerCase().includes(cardSearch.trim().toLowerCase())).length && (
                      <div className="col-span-full py-8 text-center text-sm text-muted-foreground">No learner matches “{cardSearch}”.</div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* CI3 save FAB — fixed bottom-right, expands on hover */}
              <div className="fixed bottom-6 right-6 z-30 group no-print">
                <button
                  onClick={save}
                  disabled={busy || !registerReady}
                  title="Save attendance"
                  className="flex items-center gap-2 rounded-full bg-gradient-to-br from-violet-600 to-purple-700 p-4 text-white shadow-xl transition-all hover:pr-5 hover:scale-105 disabled:opacity-50"
                >
                  <Save className="size-5" />
                  <span className="max-w-0 overflow-hidden whitespace-nowrap text-sm font-semibold transition-all group-hover:ml-0.5 group-hover:max-w-32">{busy ? "Saving…" : "Save attendance"}</span>
                </button>
              </div>
            </>
          )}
        </TabsContent>

        {/* ── attendance analytics (per-learner aggregates over a date range) ── */}
        <TabsContent value="analytics" className="mt-4">
          {currentSchoolId ? <AnalyticsPanel schoolId={currentSchoolId} /> : <EmptyState title="No school selected" />}
        </TabsContent>

        {/* ── monthly grid (day-by-day register, printable) ── */}
        <TabsContent value="monthly" className="mt-4">
          {currentSchoolId ? <MonthlyPanel schoolId={currentSchoolId} /> : <EmptyState title="No school selected" />}
        </TabsContent>

        {/* ── barcode scanner gate console (iEduPro admin/barcode_scanner) ── */}
        <TabsContent value="scanner" className="mt-4">
          {currentSchoolId ? <ScannerPanel schoolId={currentSchoolId} /> : <EmptyState title="No school selected" />}
        </TabsContent>
      </Tabs>

      {/* CI3 modal_take_payment parity — per-learner daily-fee quick payment
          (balance grid, per-item allocation, cheque/momo fields, receipt print) */}
      {currentSchoolId && (
        <TakePaymentDialog
          schoolId={currentSchoolId}
          online={online}
          student={takePayFor ? { ...takePayFor } : null}
          classroomName={data?.classrooms.find((c) => c.id === classId)?.name ?? "—"}
          items={
            takePayFor && showFeeCollection
              ? (data?.fees?.find((f) => f.studentId === takePayFor.id)?.items ?? [])
                  .filter((it) => !it.optedOut && (!it.fullDiscount || it.arrearsCents > 0)) // 100%-discounted items vanish (CI3 hides the row)
                  .map((it) => ({ serviceId: it.serviceId, name: it.name, category: it.category, rateCents: it.rateCents, arrearsCents: it.arrearsCents, prepaidCents: it.prepaidCents }))
              : []
          }
          onClose={() => setTakePayFor(null)}
          onPaid={(receipt) => {
            setTakePayFor(null);
            if (receipt) { setPayReceipt(receipt); setPayReceiptOpen(true); }
            load();
          }}
        />
      )}
      <ReceiptDialog data={payReceipt} open={payReceiptOpen} onOpenChange={setPayReceiptOpen} />
    </div>
  );
}

const OPS_BASE = (schoolId: string) => `/api/school/${schoolId}${OPS}`;

/* ════════════════════════════════════════════════════════════
   CI3 modal_take_payment parity — the daily-fee take-payment modal
   (admin/modal_take_payment.php): learner balance grid, per-item
   amount allocation prefilled with arrears, payment mode with
   conditional MoMo / cheque fields, auto receipt number and the
   print-receipt toggle; posts pos-collect and returns the printable
   receipt. Online-only like the CI3 modal — offline capture rides
   the register card inputs + offline queue instead.
   ════════════════════════════════════════════════════════════ */
function TakePaymentDialog(props: {
  schoolId: string;
  online: boolean;
  student: { id: string; name: string; rollNo: number | null } | null;
  classroomName: string;
  items: { serviceId: string; name: string; category: string; rateCents: number; arrearsCents: number; prepaidCents: number }[];
  onClose: () => void;
  onPaid: (receipt: ReceiptData | null) => void;
}) {
  const { student, items } = props;
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [method, setMethod] = useState("CASH");
  const [txnId, setTxnId] = useState("");
  const [bankName, setBankName] = useState("");
  const [chequeNo, setChequeNo] = useState("");
  const [printReceipt, setPrintReceipt] = useState(true);
  const [busy, setBusy] = useState(false);

  /* prefills reset when the target learner changes (render-time
     derived-state reset — arrears prefill, method, cheque fields) */
  const seedKey = student?.id ?? "";
  const [seededFor, setSeededFor] = useState(seedKey);
  if (seedKey !== seededFor) {
    setSeededFor(seedKey);
    setAmounts(Object.fromEntries(items.map((it) => [it.serviceId, it.arrearsCents > 0 ? (it.arrearsCents / 100).toFixed(2) : ""])));
    setMethod("CASH");
    setTxnId("");
    setBankName("");
    setChequeNo("");
  }

  const arrearsTotal = items.reduce((n, it) => n + it.arrearsCents, 0);
  const prepaidTotal = items.reduce((n, it) => n + it.prepaidCents, 0);
  const totalCents = items.reduce((n, it) => n + (Math.round(parseFloat(amounts[it.serviceId] || "0") * 100) || 0), 0);
  const settleCents = items.reduce((n, it) => n + Math.min(Math.round(parseFloat(amounts[it.serviceId] || "0") * 100) || 0, it.arrearsCents), 0);
  const advanceCents = Math.max(0, totalCents - settleCents);

  async function submit() {
    if (!props.schoolId || !student || totalCents <= 0) return;
    if (method === "CHEQUE" && !bankName.trim() && !chequeNo.trim()) {
      toast({ title: "Cheque details required", description: "Capture the bank name or the cheque number.", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const reference = method.startsWith("MOMO")
        ? (txnId.trim() || undefined)
        : method === "CHEQUE"
          ? ([bankName.trim(), chequeNo.trim() && `chq #${chequeNo.trim()}`].filter(Boolean).join(" · ") || undefined)
          : undefined;
      const res = await apiPost<any>(`/api/school/${props.schoolId}/ops/daily`, {
        action: "pos-collect",
        studentId: student.id,
        items: items
          .map((it) => ({ serviceId: it.serviceId, amountCents: Math.round(parseFloat(amounts[it.serviceId] || "0") * 100) || 0 }))
          .filter((it) => it.amountCents > 0),
        method,
        ...(reference !== undefined ? { reference } : {}),
      });
      const receipt = res?.receipt ?? null;
      toast({
        title: "Payment captured",
        description: `${res?.payment?.receiptNo ?? ""} — ${fmtCedi(totalCents)}`
          + (settleCents ? ` · settles ${fmtCedi(settleCents)}` : "")
          + (advanceCents ? ` · ${fmtCedi(advanceCents)} banks as prepaid` : ""),
      });
      props.onPaid(printReceipt ? receipt : null);
    } catch (e: any) {
      toast({ title: "Payment failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  if (!student) return null;
  return (
    <Dialog open onOpenChange={(o) => { if (!o) props.onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Banknote className="size-5" /> Take payment — {student.name}</DialogTitle>
          <DialogDescription>
            Daily fee collection · {props.classroomName}{student.rollNo ? ` · roll ${student.rollNo}` : ""} — each item&apos;s arrears settle FIFO; excess banks as prepaid.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 max-h-[62dvh] overflow-y-auto nice-scroll pr-1">
          {/* learner balance grid (CI3 "student's details") */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border bg-secondary/40 p-2">
              <div className="text-[10px] uppercase text-muted-foreground">Arrears</div>
              <div className="text-sm font-bold text-destructive tabular-nums">{fmtCedi(arrearsTotal)}</div>
            </div>
            <div className="rounded-lg border bg-secondary/40 p-2">
              <div className="text-[10px] uppercase text-muted-foreground">Prepaid</div>
              <div className="text-sm font-bold text-emerald-600 tabular-nums">{fmtCedi(prepaidTotal)}</div>
            </div>
            <div className="rounded-lg border bg-secondary/40 p-2">
              <div className="text-[10px] uppercase text-muted-foreground">Paying now</div>
              <div className="text-sm font-bold tabular-nums">{fmtCedi(totalCents)}</div>
            </div>
          </div>

          {/* per-item allocation */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Amount per fee module</p>
            {items.map((it) => (
              <div key={it.serviceId} className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5">
                <span className="text-xs font-medium truncate flex-1" title={`${it.name} — rate ${fmtCedi(it.rateCents)} · prepaid ${fmtCedi(it.prepaidCents)}`}>{it.name}</span>
                {it.arrearsCents > 0 && <Badge variant="outline" className="text-[9px] text-destructive border-destructive/30 shrink-0">owes {fmtCedi(it.arrearsCents, { compact: true })}</Badge>}
                <Input
                  type="number" min="0" step="0.5" placeholder="0.00"
                  className="h-8 w-24 px-2 text-right tabular-nums text-xs"
                  value={amounts[it.serviceId] ?? ""}
                  onChange={(e) => setAmounts((a) => ({ ...a, [it.serviceId]: e.target.value }))}
                  aria-label={`Amount for ${it.name}`}
                />
              </div>
            ))}
            {!items.length && <p className="text-xs text-muted-foreground">No daily fee items on this learner.</p>}
            {advanceCents > 0 && <p className="text-[11px] text-emerald-600">Overpayment of {fmtCedi(advanceCents)} banks as prepaid credit for future bills.</p>}
          </div>

          {/* payment mode (CI3 PAYMENT MODE + conditional fields) */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Payment mode</Label>
                <Select value={method} onValueChange={setMethod}>
                  <SelectTrigger className="mt-1 h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CASH">Cash</SelectItem>
                    <SelectItem value="MOMO_MTN">Mobile Money</SelectItem>
                    <SelectItem value="CHEQUE">Cheque</SelectItem>
                    <SelectItem value="BANK">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Receipt no.</Label>
                <Input disabled placeholder="auto · RCP-YYYY-NNNNN" className="mt-1 h-9 text-xs" aria-label="Receipt number is minted automatically" />
              </div>
            </div>
            {method.startsWith("MOMO") && (
              <div>
                <Label className="text-xs">Transaction ID <span className="font-normal text-muted-foreground">(optional)</span></Label>
                <Input value={txnId} onChange={(e) => setTxnId(e.target.value)} placeholder="MoMo reference — auto-generated when blank" className="mt-1 h-9 text-xs" />
              </div>
            )}
            {method === "CHEQUE" && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">Bank name</Label>
                  <Input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="e.g. GCB Bank" className="mt-1 h-9 text-xs" />
                </div>
                <div>
                  <Label className="text-xs">Cheque no.</Label>
                  <Input value={chequeNo} onChange={(e) => setChequeNo(e.target.value)} placeholder="0042215" className="mt-1 h-9 text-xs" />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-lg border px-3 py-2">
            <div>
              <p className="text-xs font-medium">Print receipt</p>
              <p className="text-[10px] text-muted-foreground">opens the printable receipt after saving</p>
            </div>
            <Switch checked={printReceipt} onCheckedChange={setPrintReceipt} aria-label="Print receipt after saving" />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={props.onClose}>Cancel</Button>
          <Button onClick={submit} disabled={busy || totalCents <= 0 || !props.online}>
            {busy ? "Processing…" : (<><Banknote className="size-4" /> Take {fmtCedi(totalCents)}</>)}
          </Button>
          {!props.online && <span className="text-[11px] text-amber-600">Needs a connection — amounts can be captured on the register cards offline.</span>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Analytics ─────────────────────────────────────────────────
type AnalyticsRow = {
  studentId: string; name: string; classroom: string;
  present: number; absent: number; late: number;
  sickHome: number; sickClinic: number; sickBay: number; busy: number; excused: number;
  marked: number; rate: number | null;
};
type AnalyticsData = {
  classrooms: { id: string; name: string }[];
  range: { from: string; to: string };
  summary: {
    sessions: number; marked: number;
    present: number; presentPct: number;
    absent: number; absentPct: number;
    late: number; sick: number; busy: number; excused: number;
    attendanceRate: number;
  };
  rows: AnalyticsRow[];
  trend: { date: string; rate: number }[];
};

function RateBadge({ rate }: { rate: number | null }) {
  if (rate === null) return <Badge variant="secondary">no marks</Badge>;
  const cls = rate >= 90
    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
    : rate >= 75
      ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
      : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300";
  return <span className={cn("text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums", cls)}>{rate}%</span>;
}

function AnalyticsPanel({ schoolId }: { schoolId: string }) {
  const [classId, setClassId] = useState("ALL");
  const [from, setFrom] = useState(() => new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  const load = () => {
    apiGet<AnalyticsData>(`${OPS_BASE(schoolId)}?action=analytics&from=${from}&to=${to}${classId !== "ALL" ? `&classroomId=${classId}` : ""}`)
      .then(setData)
      .catch((e) => toast({ title: "Analytics failed to load", description: e.message, variant: "destructive" }));
  };
  useEffect(load, [schoolId, from, to, classId]);

  const sorted = useMemo(() => {
    const rows = [...(data?.rows ?? [])];
    rows.sort((a, b) => (sortDir === "desc" ? (b.rate ?? -1) - (a.rate ?? -1) : (a.rate ?? 9999) - (b.rate ?? 9999)));
    return rows;
  }, [data, sortDir]);

  const exportCsv = () => {
    if (!sorted.length) return;
    const header = ["Name", "Class", "Present", "Absent", "Late", "Sick @ home", "Sick @ clinic", "Excused", "Marked", "Attendance rate %"];
    const lines = sorted.map((r) => [r.name, r.classroom, r.present, r.absent, r.late, r.sickHome, r.sickClinic, r.excused, r.marked, r.rate ?? "—"]);
    const csv = [header, ...lines].map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = `attendance-analytics-${from}-to-${to}.csv`; a.click(); URL.revokeObjectURL(url);
  };

  if (!data) return <LoadingBlock label="Loading analytics…" />;
  const s = data.summary;
  const chartData = data.trend.map((t) => ({ ...t, label: new Date(t.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) }));

  return (
    <div>
      <ModuleHeader
        title="Attendance Analytics"
        description="Attendance aggregates across every register session — per-learner rates, absence mix and the daily trend."
        actions={
          <Button size="sm" variant="outline" className="gap-1.5" onClick={exportCsv} disabled={!sorted.length}>
            <Download className="size-4" /> Export CSV
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <Select value={classId} onValueChange={setClassId}>
          <SelectTrigger className="w-56"><SelectValue placeholder="All classes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All classes</SelectItem>
            {data.classrooms.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <DateField value={from} onChange={(v) => setFrom(v ?? "")} className="w-36" aria-label="From date" />
        <span className="text-xs text-muted-foreground">to</span>
        <DateField value={to} onChange={(v) => setTo(v ?? "")} className="w-36" aria-label="To date" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3 mb-4">
        <Card><CardContent className="pt-5 pb-4"><div className="text-xs text-muted-foreground uppercase">Sessions</div><div className="text-2xl font-bold">{s.sessions}</div></CardContent></Card>
        <Card><CardContent className="pt-5 pb-4"><div className="text-xs text-muted-foreground uppercase">Present</div><div className="text-2xl font-bold text-emerald-600">{s.present}</div><div className="text-[11px] text-muted-foreground">{s.presentPct}% of marks</div></CardContent></Card>
        <Card><CardContent className="pt-5 pb-4"><div className="text-xs text-muted-foreground uppercase">Absent</div><div className="text-2xl font-bold text-destructive">{s.absent}</div><div className="text-[11px] text-muted-foreground">{s.absentPct}% of marks</div></CardContent></Card>
        <Card><CardContent className="pt-5 pb-4"><div className="text-xs text-muted-foreground uppercase">Late</div><div className="text-2xl font-bold text-amber-500">{s.late}</div></CardContent></Card>
        <Card><CardContent className="pt-5 pb-4"><div className="text-xs text-muted-foreground uppercase">Sick (all)</div><div className="text-2xl font-bold text-orange-500">{s.sick}</div><div className="text-[11px] text-muted-foreground">home · clinic · bay</div></CardContent></Card>
        <Card><CardContent className="pt-5 pb-4"><div className="text-xs text-muted-foreground uppercase">Excused</div><div className="text-2xl font-bold text-muted-foreground">{s.excused}</div></CardContent></Card>
        <Card><CardContent className="pt-5 pb-4"><div className="text-xs text-muted-foreground uppercase">Attendance rate</div><div className="text-2xl font-bold text-primary">{s.attendanceRate}%</div><div className="text-[11px] text-muted-foreground">present + late</div></CardContent></Card>
      </div>

      {chartData.length > 1 && (
        <Card className="mb-4">
          <CardHeader className="pb-2"><CardTitle className="text-base">Daily trend</CardTitle></CardHeader>
          <CardContent className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="attAnalyticsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0e5f3f" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#0e5f3f" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#888" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} stroke="#888" unit="%" />
                <Tooltip formatter={(v: any) => [`${v}%`, "Attended"]} contentStyle={{ borderRadius: 10, border: "1px solid #e7ddc8" }} />
                <Area type="monotone" dataKey="rate" stroke="#0e5f3f" strokeWidth={2.2} fill="url(#attAnalyticsGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Per-learner attendance · {data.classrooms.find((c) => c.id === classId)?.name ?? "All classes"}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {!sorted.length ? (
            <EmptyState icon={<BarChart3 className="size-5" />} title="No marked learners in this range" hint="Choose a wider date range or take a register first." />
          ) : (
            <div className="overflow-x-auto nice-scroll max-h-[520px]">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-secondary/70 backdrop-blur">
                  <tr className="text-left border-b">
                    <th className="px-3 py-2.5 font-medium">Learner</th>
                    <th className="px-3 py-2.5 font-medium hidden sm:table-cell">Class</th>
                    <th className="px-3 py-2.5 font-medium text-center">Present</th>
                    <th className="px-3 py-2.5 font-medium text-center">Absent</th>
                    <th className="px-3 py-2.5 font-medium text-center">Late</th>
                    <th className="px-3 py-2.5 font-medium text-center">Sick @ home</th>
                    <th className="px-3 py-2.5 font-medium text-center">Sick @ clinic</th>
                    <th className="px-3 py-2.5 font-medium text-center">Excused</th>
                    <th className="px-3 py-2.5 font-medium text-center">
                      <button
                        onClick={() => setSortDir((d) => (d === "desc" ? "asc" : "desc"))}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                        title="Sort by attendance rate"
                      >
                        Attendance rate {sortDir === "desc" ? <ChevronDown className="size-3.5" /> : <ChevronUp className="size-3.5" />}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((r) => (
                    <tr key={r.studentId} className="border-b last:border-0 hover:bg-secondary/30">
                      <td className="px-3 py-2 font-medium">{r.name}</td>
                      <td className="px-3 py-2 text-muted-foreground hidden sm:table-cell">{r.classroom}</td>
                      <td className="px-3 py-2 text-center tabular-nums">{r.present}</td>
                      <td className="px-3 py-2 text-center tabular-nums">{r.absent}</td>
                      <td className="px-3 py-2 text-center tabular-nums">{r.late}</td>
                      <td className="px-3 py-2 text-center tabular-nums">{r.sickHome}</td>
                      <td className="px-3 py-2 text-center tabular-nums">{r.sickClinic}</td>
                      <td className="px-3 py-2 text-center tabular-nums">{r.excused}</td>
                      <td className="px-3 py-2 text-center"><RateBadge rate={r.rate} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Monthly grid ──────────────────────────────────────────────
type MonthlyData = {
  classrooms: { id: string; name: string }[];
  month: string;
  daysInMonth: number;
  classroomId: string | null;
  classroomName: string | null;
  students: { id: string; name: string; rollNo: number | null; days: Record<string, { status: string; reason?: string }> }[];
};

function MonthlyPanel({ schoolId }: { schoolId: string }) {
  // wide day-by-day grid prints best in landscape (toggle preserved for
  // portrait register folders); the injected @page rule only applies at print
  const [landscape, setLandscape] = useState(true);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [classId, setClassId] = useState<string | null>(null);
  const [data, setData] = useState<MonthlyData | null>(null);

  const load = () => {
    apiGet<MonthlyData>(`${OPS_BASE(schoolId)}?action=monthly&month=${month}${classId ? `&classroomId=${classId}` : ""}`)
      .then((d) => {
        setData(d);
        if (!classId && d.classrooms.length) setClassId(d.classrooms[0].id); // auto-open the first class
      })
      .catch((e) => toast({ title: "Monthly grid failed to load", description: e.message, variant: "destructive" }));
  };
  useEffect(load, [schoolId, month, classId]);

  if (!data) return <LoadingBlock label="Loading monthly grid…" />;
  const [y, m] = month.split("-").map(Number);
  const days = Array.from({ length: data.daysInMonth }, (_, i) => i + 1);
  const isWeekend = (d: number) => [0, 6].includes(new Date(Date.UTC(y, m - 1, d)).getUTCDay());
  const monthLabel = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const markedCount = data.students.reduce((n, s) => n + Object.keys(s.days).length, 0);

  return (
    <div>
      <ModuleHeader
        title="Monthly Attendance Grid"
        description="The whole month at a glance — one row per learner, one column per day. Print it for the class register folder."
      />

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <DateField mode="month" value={month} onChange={(v) => setMonth(v ?? "")} className="w-40" aria-label="Month" />
        <Select value={classId ?? ""} onValueChange={setClassId}>
          <SelectTrigger className="w-64"><SelectValue placeholder="Select a class" /></SelectTrigger>
          <SelectContent>{data.classrooms.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
        </Select>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex rounded-lg border overflow-hidden">
            <button onClick={() => setLandscape(false)} className={cn("px-3 py-1.5 text-xs font-medium", !landscape ? "bg-primary text-primary-foreground" : "hover:bg-secondary/60")}>Portrait</button>
            <button onClick={() => setLandscape(true)} className={cn("px-3 py-1.5 text-xs font-medium", landscape ? "bg-primary text-primary-foreground" : "hover:bg-secondary/60")}>Landscape</button>
          </div>
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => window.print()}>
            <Printer className="size-4" /> Print grid
          </Button>
        </div>
      </div>
      {landscape && <style>{"@media print { @page { size: A4 landscape; margin: 8mm; } }"}</style>}

      <Card className="print-area">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{data.classroomName ?? "No class selected"} · {monthLabel}</CardTitle>
          <div className="text-xs text-muted-foreground font-normal">{data.students.length} learners on roll · {markedCount} day-marks recorded</div>
        </CardHeader>
        <CardContent className="p-0">
          {!data.classroomId || !data.students.length ? (
            <EmptyState icon={<CalendarDays className="size-5" />} title={data.classroomId ? "No learners on roll" : "Choose a class"} hint={data.classroomId ? undefined : "Select a class above to open its monthly grid."} />
          ) : (
            <div className="overflow-auto nice-scroll max-h-[560px]">
              <table className="w-full text-sm border-separate border-spacing-0">
                <thead>
                  <tr className="text-left">
                    <th className="px-3 py-2.5 font-medium sticky left-0 bg-secondary z-10 min-w-44">Learner</th>
                    {days.map((d) => (
                      <th key={d} className={cn("px-1 py-2.5 font-medium text-center text-xs w-8", isWeekend(d) && "text-muted-foreground/60")}>
                        {d}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.students.map((s) => (
                    <tr key={s.id} className="hover:bg-secondary/20">
                      <td className="px-3 py-1.5 font-medium sticky left-0 bg-card z-10 whitespace-nowrap">
                        <span className="text-muted-foreground mr-1.5 tabular-nums text-xs">{s.rollNo ?? "·"}</span>{s.name}
                      </td>
                      {days.map((d) => {
                        const cell = s.days[String(d)];
                        if (!cell) return <td key={d} className={cn("px-1 py-1.5 text-center text-muted-foreground/30", isWeekend(d) && "bg-muted/30")}>·</td>;
                        const st = STATUS_BY_KEY[cell.status] ?? { label: cell.status, cls: "bg-gray-300 text-gray-800", letter: cell.status.slice(0, 2) };
                        return (
                          <td key={d} className={cn("px-1 py-1.5 text-center", isWeekend(d) && "bg-muted/30")}>
                            <span
                              title={`${d} ${monthLabel}: ${st.label}${cell.reason ? ` — ${cell.reason}` : ""}`}
                              className={cn("inline-flex min-w-6 justify-center rounded px-1 py-0.5 text-[10px] font-bold", st.cls)}
                            >
                              {st.letter}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 border-t text-xs text-muted-foreground">
            {STATUSES.map((s) => (
              <span key={s.key} className="inline-flex items-center gap-1.5">
                <span className={cn("inline-flex min-w-6 justify-center rounded px-1 py-0.5 text-[10px] font-bold", s.cls)}>{s.letter}</span>
                {s.label}{s.key === "SICK" && " (legacy)"}
              </span>
            ))}
            <span>· empty cell = not marked</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ── Scanner console ───────────────────────────────────────────
type ScanLearner = {
  id: string; name: string; nyansapoIndex: string; gender?: string;
  guardianName?: string; guardianPhone?: string; photoSeed?: string | null;
};
type ScanClassroom = { id: string; name: string };
type ScanResult = {
  found?: boolean; granted?: boolean; approved?: boolean; denied?: boolean; duplicate?: boolean; checkedOut?: boolean;
  message?: string; error?: string; amountOwedCents?: number;
  learner?: ScanLearner; classroom?: ScanClassroom;
};
type ScanEvent = {
  id: string; at: number; mode: "CHECK_IN" | "CHECK_OUT"; outcome: string;
  studentId: string | null; learnerName: string | null; nyansapoIndex: string | null;
  classroomName: string | null; amountOwedCents?: number; byName: string;
};
type ScanData = {
  date: string;
  summary: { checkedIn: number; present: number; absent: number; late: number };
  sessions: { id: string; classroomId: string; classroom: string; takenByName: string | null; records: { id: string; studentId: string; name: string; nyansapoIndex: string; status: string }[] }[];
  recentScans: ScanEvent[];
};

const OUTCOME_STYLES: Record<string, { label: string; cls: string }> = {
  GRANTED: { label: "Checked in", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  APPROVED: { label: "Admitted (owing)", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  DENIED: { label: "Denied — arrears", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  DUPLICATE: { label: "Duplicate scan", cls: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" },
  UNKNOWN: { label: "Unknown code", cls: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" },
  CHECKED_OUT: { label: "Checked out", cls: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" },
  NOT_CHECKED_IN: { label: "No check-in", cls: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" },
  CANCELLED: { label: "Cancelled", cls: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300" },
};

function ScannerPanel({ schoolId }: { schoolId: string }) {
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [mode, setMode] = useState<"CHECK_IN" | "CHECK_OUT">("CHECK_IN");
  const [inputMode, setInputMode] = useState<"AUTO" | "MANUAL">("AUTO");
  const [code, setCode] = useState("");
  const [approve, setApprove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<ScanData | null>(null);
  const [last, setLast] = useState<(ScanResult & { at?: number; mode?: string }) | null>(null);
  const [lastLearner, setLastLearner] = useState<{ learner: ScanLearner; classroom?: ScanClassroom } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = () => {
    apiGetCacheable<ScanData>(`/api/school/${schoolId}/ops/scanner?date=${date}`)
      .then(setData)
      .catch((e) => toast({ title: "Scanner state failed to load", description: e.message, variant: "destructive" }));
  };
  useEffect(load, [schoolId, date]);

  useEffect(() => { inputRef.current?.focus(); }, [mode, inputMode]);

  async function submitScan(e?: React.FormEvent) {
    e?.preventDefault();
    const value = code.trim();
    if (!value || busy) return;
    setBusy(true);
    try {
      const res = await apiPost<ScanResult>(`/api/school/${schoolId}/ops/scanner`, {
        action: "scan", code: value, mode, approve: approve || undefined, date,
      });
      setLast({ ...res, at: Date.now(), mode });
      if (res.learner) setLastLearner({ learner: res.learner, classroom: res.classroom });
      load();
    } catch (err: any) {
      setLast({ error: err.message ?? "Scan failed", at: Date.now(), mode });
    } finally {
      setCode("");
      setApprove(false); // safety: never carry an override into the next scan
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  async function cancelCheckIn(ev: ScanEvent) {
    if (!ev.studentId) return;
    try {
      await apiPost(`/api/school/${schoolId}/ops/scanner`, { action: "cancel", studentId: ev.studentId, date });
      toast({ title: "Check-in cancelled", description: `${ev.learnerName} — scanner records for today were removed.` });
      load();
    } catch (e: any) {
      toast({ title: "Cancel failed", description: e.message, variant: "destructive" });
    }
  }

  const denyActive = last?.denied === true;
  const summary = data?.summary;

  return (
    <div>
      <ModuleHeader
        title="Barcode Scanner"
        description="Gate console — scan a learner's Nyansapo Index to check them in or out. Owing learners are denied unless approved; duplicate scans are rejected."
        actions={<Badge variant="secondary" className="gap-1.5"><ScanLine className="size-3.5" /> Administrators only (level ≤ 2)</Badge>}
      />

      <div className="grid gap-4 lg:grid-cols-5">
        {/* ── scan card ── */}
        <Card className="lg:col-span-3">
          <CardContent className="pt-5 space-y-4">
            {/* mode toggle */}
            <div className="inline-flex rounded-lg border bg-muted/40 p-0.5" role="group" aria-label="Scan mode">
              {([
                ["CHECK_IN", "Check in", LogIn],
                ["CHECK_OUT", "Check out", LogOut],
              ] as const).map(([k, label, Icon]) => (
                <button
                  key={k}
                  onClick={() => setMode(k)}
                  aria-pressed={mode === k}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold transition-all",
                    mode === k ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-background hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5" /> {label}
                </button>
              ))}
            </div>

            {/* AUTO / MANUAL note */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border bg-muted/40 p-0.5" role="group" aria-label="Input mode">
                {(["AUTO", "MANUAL"] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => setInputMode(k)}
                    aria-pressed={inputMode === k}
                    className={cn(
                      "rounded-md px-3 py-1 text-[11px] font-semibold transition-all",
                      inputMode === k ? "bg-foreground text-background" : "text-muted-foreground hover:bg-background hover:text-foreground",
                    )}
                  >{k}</button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {inputMode === "AUTO"
                  ? "Hardware scanner ready — scans fire automatically (each scan sends Enter)."
                  : "Manual mode — type the index (e.g. NY-2019-000123) and press Enter."}
              </p>
            </div>

            {/* the scan field */}
            <form onSubmit={submitScan} className="space-y-2">
              <Label htmlFor="scan-code" className="sr-only">Learner code — Nyansapo Index</Label>
              <div className="relative">
                <ScanLine className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-muted-foreground" />
                <Input
                  id="scan-code"
                  ref={inputRef}
                  autoFocus
                  autoComplete="off"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Scan or type learner index…"
                  className="h-14 pl-11 text-lg font-mono tracking-wide"
                  aria-label="Learner code — Nyansapo Index"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  {mode === "CHECK_IN" ? "Checks the learner in and marks the day PRESENT." : "Logs the learner's exit against today's check-in."}
                </p>
                <Button type="submit" size="sm" disabled={busy || !code.trim()} className="gap-1.5">
                  {busy ? "Scanning…" : mode === "CHECK_IN" ? "Check in" : "Check out"}
                </Button>
              </div>
            </form>

            {/* operator override */}
            <div className={cn(
              "flex items-start gap-2.5 rounded-lg border p-3 transition-colors",
              denyActive ? "border-amber-400 bg-amber-50 dark:bg-amber-950/40" : "border-border bg-muted/30",
            )}>
              <Checkbox id="approve-owing" checked={approve} onCheckedChange={(v) => setApprove(v === true)} className="mt-0.5" />
              <Label htmlFor="approve-owing" className="font-normal cursor-pointer text-sm">
                <b>Approve owing learner</b>
                <span className="block text-xs text-muted-foreground mt-0.5">
                  Operator override — admit a learner with fee arrears despite the denial. Resets after every scan.
                </span>
              </Label>
            </div>

            {/* result banner */}
            {last && (
              <div role="status" aria-live="polite">
                {last.granted && (
                  <div className="rounded-lg border border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/50 p-3.5 flex items-start gap-2.5">
                    <CircleCheck className="size-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <div className="font-semibold text-emerald-800 dark:text-emerald-300">
                        Welcome — {last.learner?.name ?? "learner"} checked in
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {last.approved
                          ? `Admitted with operator approval — still owes ${fmtCedi(last.amountOwedCents ?? 0)}.`
                          : `${last.classroom?.name ?? ""} · marked PRESENT for ${fmtDateShort(date)}.`}
                      </div>
                    </div>
                  </div>
                )}
                {last.checkedOut && (
                  <div className="rounded-lg border border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/50 p-3.5 flex items-start gap-2.5">
                    <CircleCheck className="size-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <div className="font-semibold text-emerald-800 dark:text-emerald-300">Checked out — {last.learner?.name ?? "learner"}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">Exit logged at {new Date(last.at ?? Date.now()).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}.</div>
                    </div>
                  </div>
                )}
                {last.denied && (
                  <div className="rounded-lg border border-amber-400 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/50 p-3.5 flex items-start gap-2.5">
                    <CircleAlert className="size-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <div className="font-semibold text-amber-800 dark:text-amber-300">
                        Denied — {last.learner?.name ?? "learner"} owes {fmtCedi(last.amountOwedCents ?? 0)} (tick Approve to admit)
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">Entry refused without marking attendance. Tick “Approve owing learner” and scan again to override.</div>
                    </div>
                  </div>
                )}
                {(last.duplicate || last.found === false || last.error) && (
                  <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3.5 flex items-start gap-2.5">
                    <OctagonX className="size-5 text-destructive shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <div className="font-semibold text-destructive">
                        {last.duplicate ? "Duplicate scan" : last.found === false ? "Unknown learner code" : "Scan rejected"}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">{last.message ?? last.error}</div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* learner feedback panel */}
            {lastLearner && (
              <div className="rounded-lg border bg-muted/30 p-3.5 flex items-center gap-3.5">
                <Avatar className="size-14">
                  <AvatarFallback style={{ background: avatarColor(lastLearner.learner.name) }} className="text-lg font-semibold text-white">
                    {initials(lastLearner.learner.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <div className="font-semibold truncate">{lastLearner.learner.name}</div>
                  <div className="text-sm text-muted-foreground">{lastLearner.classroom?.name ?? "—"}</div>
                  <div className="text-xs font-mono text-muted-foreground mt-0.5">{lastLearner.learner.nyansapoIndex}</div>
                  {lastLearner.learner.guardianPhone && <div className="text-xs text-muted-foreground">Guardian: {lastLearner.learner.guardianPhone}</div>}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── today's summary ── */}
        <Card className="lg:col-span-2 h-fit">
          <CardHeader className="pb-3"><CardTitle className="text-base">{fmtDateShort(date)} summary</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge className="bg-emerald-600 text-white">Checked in {summary?.checkedIn ?? 0}</Badge>
              <Badge variant="secondary">Present {summary?.present ?? 0}</Badge>
              <Badge variant="secondary">Late {summary?.late ?? 0}</Badge>
              <Badge variant="destructive">Absent {summary?.absent ?? 0}</Badge>
            </div>
            <div className="text-xs text-muted-foreground">
              Across {data?.sessions?.length ?? 0} register {data?.sessions?.length === 1 ? "session" : "sessions"} today
              {data?.sessions?.some((s) => s.takenByName?.startsWith("Scanner")) ? " (incl. scanner-created)" : ""}.
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── today's scan log ── */}
      <Card className="mt-4">
        <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Today's scans</CardTitle>
          <DateField value={date} onChange={(v) => setDate(v ?? "")} className="w-36" aria-label="Scan log date" />
        </CardHeader>
        <CardContent className="p-0">
          {!data?.recentScans?.length ? (
            <EmptyState icon={<ScanLine className="size-5" />} title="No scans yet" hint="Scans from today will appear here — newest first." />
          ) : (
            <div className="overflow-x-auto nice-scroll max-h-96">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-secondary/70 backdrop-blur">
                  <tr className="text-left border-b">
                    <th className="px-3 py-2.5 font-medium w-20">Time</th>
                    <th className="px-3 py-2.5 font-medium">Learner</th>
                    <th className="px-3 py-2.5 font-medium hidden sm:table-cell">Class</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-3 py-2.5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentScans.map((ev) => {
                    const style = OUTCOME_STYLES[ev.outcome] ?? { label: ev.outcome, cls: "bg-secondary" };
                    const cancellable = ev.outcome === "GRANTED" || ev.outcome === "APPROVED";
                    return (
                      <tr key={ev.id} className="border-b last:border-0 hover:bg-secondary/30">
                        <td className="px-3 py-2 text-muted-foreground tabular-nums">
                          {new Date(ev.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                        </td>
                        <td className="px-3 py-2">
                          {ev.learnerName ? (
                            <div>
                              <div className="font-medium">{ev.learnerName}</div>
                              <div className="text-xs font-mono text-muted-foreground">{ev.nyansapoIndex}</div>
                            </div>
                          ) : (
                            <span className="font-mono text-xs">{ev.nyansapoIndex ?? "—"}</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground hidden sm:table-cell">{ev.classroomName ?? "—"}</td>
                        <td className="px-3 py-2"><span className={cn("text-[11px] font-semibold px-2 py-0.5 rounded-full", style.cls)}>{style.label}</span></td>
                        <td className="px-3 py-2 text-right">
                          {cancellable ? (
                            <Button size="sm" variant="ghost" className="h-7 gap-1.5 text-destructive" onClick={() => cancelCheckIn(ev)} title="Cancel this check-in">
                              <Ban className="size-3.5" /> Cancel
                            </Button>
                          ) : ev.outcome === "CANCELLED" ? (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Undo2 className="size-3.5" /> undone</span>
                          ) : (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
