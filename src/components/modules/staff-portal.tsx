"use client";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { apiGet, apiPost } from "@/lib/api";
import { ModuleHeader, LoadingBlock, EmptyState } from "@/components/ui-helpers";
import { fmtCedi, fmtDate, initials, avatarColor } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { UserRound, Receipt, Megaphone, Clock, BadgeCheck, CalendarDays, CalendarCheck, Wallet, TrendingDown, School, MessageSquareWarning, Plane, ClipboardCheck } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { APPRAISAL_CRITERIA, BAND_LABEL, STATUS_LABEL, type Band, type CriterionKey, type ScoreMap } from "@/lib/appraisal-core";

type Allowance = { name: string; amountCents: number };
type Payslip = {
  id: string; period: string; runStatus: string; paidAt: string | null; reference: string | null; status: string;
  base: number; allowances: Allowance[]; gross: number; ssnit: number; paye: number;
  otherDeductions: Allowance[]; deductions: number; net: number; workingDays: number | null; daysPresent: number | null;
};
type MyAppraisal = {
  id: string; periodLabel: string; status: string;
  selfScores: Record<string, number> | null; selfAchievements: string | null; selfChallenges: string | null; selfGoals: string | null;
  headScores: Record<string, number> | null; headComment: string | null;
  rating: number | null; band: string | null; reviewedByName: string | null;
  submittedAt: string | null; reviewedAt: string | null; acknowledgedAt: string | null;
};
type StaffData = {
  role: string; school: { name: string; motto: string | null; town: string; region: string; phone: string | null } | null;
  appraisal?: MyAppraisal[];
  staffduty?: {
    recent: { date: string; weekday: string; status: string; clockIn: string | null; clockOut: string | null; note: string | null }[];
    stats: { marked: number; present: number; late: number; absent: number; leave: number; rate: number | null };
    duty: { weekday: string; duty: string; note: string | null }[];
    balances: { type: string; entitlement: number | null; used: number; remaining: number | null }[];
  };
  me: {
    fullName: string; title: string | null; position: string | null; category: string; department: string | null;
    staffCode: string | null; qualification: string | null; employmentType: string; hiredAt: string | null;
    phone: string | null; email: string | null; ssnitNumber: string | null; accountNumber: string | null; momoNumber: string | null;
    smsNotify: boolean;
    subjects: string[]; classrooms: string[];
    timetable: { day: number; start: number; end: number; subject: string; classroom: string }[];
    payslips: Payslip[];
  };
  announcements: { id: string; title: string; body: string; postedByName: string; postedAt: string; priority: string }[];
};

type MyClass = { classroomId: string; name: string; learners: number; presentToday: number; absentToday: number; registerTaken?: boolean };

const DAYS = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const fmtTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const EMPLOYMENT_LABEL: Record<string, string> = { FULL_TIME: "Full-time", PART_TIME: "Part-time", CONTRACT: "Contract", CASUAL: "Casual" };
const ATT_CHIP: Record<string, string> = {
  PRESENT: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  LATE: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  ABSENT: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
  LEAVE: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30",
  OFF: "bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30",
};

export function StaffPortal() {
  const { currentSchoolId, setModule, navTarget } = useStore();
  const [data, setData] = useState<StaffData | null>(null);
  const [tab, setTab] = useState("profile");
  /* wave 122 — self-service tab deep links (Start search / All-pages browse) */
  const [appliedTarget, setAppliedTarget] = useState<any>(null);
  if (navTarget !== appliedTarget) {
    setAppliedTarget(navTarget);
    if (navTarget?.tab && ["profile", "payslips", "routine", "attendance", "appraisal", "notices"].includes(navTarget?.tab)) setTab(navTarget.tab);
  }
  const [err, setErr] = useState<string | null>(null);
  const [payslip, setPayslip] = useState<Payslip | null>(null);
  const [myClasses, setMyClasses] = useState<MyClass[] | null>(null);

  useEffect(() => {
    if (!currentSchoolId) return;
    apiGet<StaffData>(`/api/school/${currentSchoolId}/ops/portal?view=staff`)
      .then(setData)
      .catch((e) => setErr(e.message));
    // class-teacher grid data (dashboard KPI parity) — empty for non-class-teachers
    apiGet<{ myClasses?: MyClass[] }>(`/api/school/${currentSchoolId}/ops/overview`)
      .then((o) => setMyClasses(o.myClasses ?? []))
      .catch(() => setMyClasses([]));
  }, [currentSchoolId]);

  if (err) return <div className="text-destructive text-sm">{err}</div>;
  if (!data) return <LoadingBlock label="Loading your staff portal…" />;
  const me = data.me;
  const latestPaid = me.payslips.find((p) => p.status === "PAID");
  const ytdNet = me.payslips.reduce((s, p) => s + p.net, 0);

  return (
    <div>
      <ModuleHeader
        title={`My Staff Portal — ${me.fullName}`}
        description={`${me.position ?? me.title ?? "Staff"} · ${EMPLOYMENT_LABEL[me.employmentType] ?? me.employmentType}${me.department ? ` · ${me.department}` : ""} — ${data.school?.name ?? ""}`}
        actions={me.staffCode ? <Badge variant="outline" className="font-mono">{me.staffCode}</Badge> : null}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <Tile icon={<Wallet className="size-4" />} label="Latest net pay" value={latestPaid ? fmtCedi(latestPaid.net, { compact: true }) : "—"} sub={latestPaid ? latestPaid.period : "no payroll yet"} tone="good" />
        <Tile icon={<Receipt className="size-4" />} label="Payslips" value={me.payslips.length} sub="last 12 months" />
        <Tile icon={<TrendingDown className="size-4" />} label="Deductions (latest)" value={me.payslips[0] ? fmtCedi(me.payslips[0].deductions, { compact: true }) : "—"} sub="SSNIT · PAYE · others" />
        <Tile icon={<Clock className="size-4" />} label="Weekly periods" value={me.timetable.length} sub={me.classrooms.length ? me.classrooms.join(", ") : me.subjects.length ? me.subjects.join(", ") : me.timetable.length ? "teaching this term" : "no classes assigned"} />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="profile">My profile</TabsTrigger>
          <TabsTrigger value="payslips">Payslips ({me.payslips.length})</TabsTrigger>
          {me.timetable.length > 0 && <TabsTrigger value="routine">My routine</TabsTrigger>}
          {data.staffduty && <TabsTrigger value="attendance">My attendance</TabsTrigger>}
          {data.appraisal?.length ? <TabsTrigger value="appraisal">My appraisal</TabsTrigger> : null}
          <TabsTrigger value="notices">Notices {data.announcements?.length ? <span className="ml-1 inline-flex items-center justify-center rounded-full bg-primary px-1.5 min-w-4 h-4 text-[10px] font-bold text-primary-foreground">{data.announcements.length}</span> : null}</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-3 grid lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><UserRound className="size-4" /> Staff record</CardTitle></CardHeader>
            <CardContent className="grid sm:grid-cols-2 gap-3">
              {[
                { k: "Full name", v: me.fullName },
                { k: "Position", v: me.position ?? me.title ?? "—" },
                { k: "Category", v: me.category === "TEACHING" ? "Teaching staff" : me.category === "NON_TEACHING" ? "Non-teaching staff" : "Administration" },
                { k: "Department", v: me.department ?? "—" },
                { k: "Qualification", v: me.qualification ?? "—" },
                { k: "Employment", v: EMPLOYMENT_LABEL[me.employmentType] ?? me.employmentType },
                { k: "Joined", v: me.hiredAt ? fmtDate(me.hiredAt) : "—" },
                { k: "Phone", v: me.phone ?? "—" },
                { k: "Email", v: me.email ?? "—" },
                { k: "SSNIT no.", v: me.ssnitNumber ?? "—" },
                { k: "Bank / momo account", v: me.accountNumber ?? "—" },
                { k: "MoMo number", v: me.momoNumber ?? "—" },
              ].map((f) => (
                <div key={f.k} className="rounded-lg border p-2.5">
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{f.k}</div>
                  <div className="text-sm font-medium truncate">{f.v}</div>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="space-y-4">
            {/* SMS lesson-note alerts — self-service opt-out (iedupro parity) */}
            <SmsAlertsCard phone={me.phone} initial={me.smsNotify} />
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><BadgeCheck className="size-4" /> Responsibilities</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {me.classrooms.length ? (
                  <div><div className="text-xs text-muted-foreground mb-1">Class teacher of</div><div className="flex flex-wrap gap-1.5">{me.classrooms.map((c) => <Badge key={c} variant="secondary">{c}</Badge>)}</div></div>
                ) : null}
                {me.subjects.length ? (
                  <div><div className="text-xs text-muted-foreground mb-1">Subjects</div><div className="flex flex-wrap gap-1.5">{me.subjects.map((s) => <Badge key={s} variant="outline">{s}</Badge>)}</div></div>
                ) : null}
                {!me.classrooms.length && !me.subjects.length && <EmptyState title="No classroom duties" hint="Your assignments will be listed here." />}
              </CardContent>
            </Card>
            {/* My classes (class-teacher grid) — learners + today's register, deep-links to the register */}
            {myClasses && myClasses.length > 0 && (
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><School className="size-4" /> My classes</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {myClasses.map((c) => (
                    <button key={c.classroomId} onClick={() => setModule("attendance", { classroomId: c.classroomId })}
                      className="w-full text-left rounded-lg border p-3 hover:bg-secondary/40 transition-colors">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold leading-tight">{c.name}</span>
                        <Badge variant="secondary" className="tabular-nums shrink-0">{c.learners} learners</Badge>
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        {c.registerTaken ? `${c.presentToday} present · ${c.absentToday} absent today` : "Register not taken today"}
                      </div>
                      <div className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-primary">
                        <CalendarDays className="size-3" /> Take today&rsquo;s register
                      </div>
                    </button>
                  ))}
                </CardContent>
              </Card>
            )}
            <Card className="bg-secondary/30">
              <CardContent className="pt-4 text-xs text-muted-foreground leading-relaxed">
                <b className="text-foreground text-sm">Data privacy</b>
                <p className="mt-1">Sensitive numbers (SSNIT, bank, MoMo) are masked on screen. Contact the bursar&apos;s office to update your records.</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="payslips" className="mt-3">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">My payslips — net {fmtCedi(ytdNet, { compact: true })} across {me.payslips.length} run{me.payslips.length === 1 ? "" : "s"}</CardTitle></CardHeader>
            <CardContent>
              {me.payslips.length ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Period</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead>Gross</TableHead>
                      <TableHead>Deductions</TableHead>
                      <TableHead>Net pay</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...me.payslips].sort((a, b) => b.period.localeCompare(a.period)).map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-medium">{p.period}</TableCell>
                        <TableCell className="text-xs font-mono text-muted-foreground">{p.reference ?? "—"}</TableCell>
                        <TableCell className="tabular-nums">{fmtCedi(p.gross)}</TableCell>
                        <TableCell className="tabular-nums text-destructive">−{fmtCedi(p.deductions)}</TableCell>
                        <TableCell className="tabular-nums font-semibold">{fmtCedi(p.net)}</TableCell>
                        <TableCell><Badge className={p.status === "PAID" ? "bg-emerald-600" : "bg-amber-600"}>{p.status === "PAID" ? `paid${p.paidAt ? ` ${fmtDate(p.paidAt)}` : ""}` : "pending"}</Badge></TableCell>
                        <TableCell><Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setPayslip(p)}>View</Button></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : <EmptyState icon={<Receipt className="size-8" />} title="No payslips yet" hint="Your payslips appear here after the first payroll run." />}
            </CardContent>
          </Card>
        </TabsContent>

        {me.timetable.length > 0 && (
          <TabsContent value="routine" className="mt-3">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><CalendarDays className="size-4" /> My weekly routine</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((d) => {
                  const slots = me.timetable.filter((t) => t.day === d).sort((a, b) => a.start - b.start);
                  return (
                    <div key={d} className="rounded-lg border p-2.5 min-h-28">
                      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">{DAYS[d]}</div>
                      <div className="space-y-1">
                        {slots.map((s, i) => (
                          <div key={i} className="rounded-md bg-secondary/60 px-2 py-1.5">
                            <div className="text-xs font-medium truncate">{s.subject}</div>
                            <div className="text-[10px] text-muted-foreground">{fmtTime(s.start)}–{fmtTime(s.end)} · {s.classroom}</div>
                          </div>
                        ))}
                        {!slots.length && <div className="text-xs text-muted-foreground">—</div>}
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {data.staffduty && (
          <TabsContent value="attendance" className="mt-3 grid lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2">
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><CalendarCheck className="size-4" /> My attendance — last marked days</CardTitle></CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2 mb-3">
                  {data.staffduty.recent.map((r) => (
                    <div key={r.date} className="rounded-lg border p-2 min-w-36">
                      <div className="text-[10px] text-muted-foreground">{r.weekday.slice(0, 3)} {fmtDate(r.date)}</div>
                      <Badge variant="outline" className={`text-[10px] mt-1 ${ATT_CHIP[r.status] ?? ""}`}>{r.status.toLowerCase()}</Badge>
                      <div className="text-[10px] text-muted-foreground mt-1">
                        {r.clockIn ? new Date(r.clockIn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                        {" → "}
                        {r.clockOut ? new Date(r.clockOut).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                      </div>
                    </div>
                  ))}
                  {!data.staffduty.recent.length && <span className="text-xs text-muted-foreground">No register rows yet — the office marks the staff register each day.</span>}
                </div>
                <div className="text-xs text-muted-foreground">Last 30 days: <span className="font-semibold text-foreground">{data.staffduty.stats.rate ?? "—"}% at post</span> · {data.staffduty.stats.present} present · {data.staffduty.stats.late} late · {data.staffduty.stats.absent} absent · {data.staffduty.stats.leave} on leave</div>
              </CardContent>
            </Card>
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><CalendarDays className="size-4" /> My duty roster</CardTitle></CardHeader>
                <CardContent className="space-y-1.5">
                  {data.staffduty.duty.length ? data.staffduty.duty.map((d) => (
                    <div key={`${d.weekday}-${d.duty}`} className="flex items-center justify-between rounded-md bg-secondary/60 px-2.5 py-1.5">
                      <span className="text-xs font-medium">{d.weekday}</span>
                      <span className="text-xs text-muted-foreground capitalize">{d.duty.toLowerCase().replace("_", " ")}</span>
                    </div>
                  )) : <span className="text-xs text-muted-foreground">No duty slots assigned this week.</span>}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Plane className="size-4" /> My leave</CardTitle></CardHeader>
                <CardContent className="space-y-1.5">
                  {data.staffduty.balances.filter((b) => b.used > 0 || b.entitlement != null).map((b) => (
                    <div key={b.type} className="flex items-center justify-between text-xs">
                      <span>{b.type.charAt(0) + b.type.slice(1).toLowerCase()}</span>
                      <span className="text-muted-foreground">
                        {b.entitlement == null ? `${b.used} day${b.used === 1 ? "" : "s"} used · no fixed cap` : `${b.remaining} of ${b.entitlement} left`}
                      </span>
                    </div>
                  ))}
                  {!data.staffduty.balances.some((b) => b.used > 0 || b.entitlement != null) && <span className="text-xs text-muted-foreground">No leave taken yet.</span>}
                  <div className="text-[10px] text-muted-foreground pt-1">Leave requests go through the head teacher's office.</div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        )}

        <TabsContent value="notices" className="mt-3">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Megaphone className="size-4" /> Staff notices</CardTitle></CardHeader>
            <CardContent className="space-y-2.5">
              {data.announcements.length ? data.announcements.map((a) => (
                <div key={a.id} className="rounded-lg border p-3">
                  <div className="flex items-center gap-1.5">
                    {a.priority === "HIGH" && <Badge className="bg-destructive text-[9px]">urgent</Badge>}
                    <span className="text-sm font-medium">{a.title}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{a.body}</p>
                  <div className="text-[10px] text-muted-foreground mt-1">{a.postedByName} · {fmtDate(a.postedAt)}</div>
                </div>
              )) : <EmptyState title="No notices" />}
            </CardContent>
          </Card>
        </TabsContent>
        {data.appraisal?.length ? (
          <TabsContent value="appraisal" className="mt-3">
            <MyAppraisalTab data={data.appraisal} schoolId={currentSchoolId!} onSaved={() => {
              apiGet<StaffData>(`/api/school/${currentSchoolId}/ops/portal?view=staff`).then(setData).catch(() => undefined);
            }} />
          </TabsContent>
        ) : null}
      </Tabs>

      {/* payslip detail */}
      <Dialog open={!!payslip} onOpenChange={(o) => !o && setPayslip(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Receipt className="size-4.5" /> Payslip — {payslip?.period}</DialogTitle>
            <DialogDescription>
              {payslip?.reference ?? "—"} · {data.school?.name}{payslip?.workingDays ? ` · ${payslip.daysPresent ?? "?"}/${payslip.workingDays} days` : ""}
            </DialogDescription>
          </DialogHeader>
          {payslip && (
            <div className="space-y-3 text-sm">
              <div className="rounded-lg border p-3 space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Earnings</div>
                <Row k="Basic salary" v={fmtCedi(payslip.base)} />
                {payslip.allowances.map((a) => <Row key={a.name} k={a.name} v={fmtCedi(a.amountCents)} />)}
                <div className="border-t pt-1.5"><Row k="Gross" v={fmtCedi(payslip.gross)} bold /></div>
              </div>
              <div className="rounded-lg border p-3 space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Deductions</div>
                <Row k="SSNIT Tier 1 (5%)" v={`−${fmtCedi(payslip.ssnit)}`} />
                <Row k="PAYE tax" v={`−${fmtCedi(payslip.paye)}`} />
                {payslip.otherDeductions.map((a) => <Row key={a.name} k={a.name} v={`−${fmtCedi(a.amountCents)}`} />)}
                <div className="border-t pt-1.5"><Row k="Total deductions" v={`−${fmtCedi(payslip.deductions)}`} bold /></div>
              </div>
              <div className="rounded-lg bg-primary/10 border border-primary/20 p-3 flex items-center justify-between">
                <span className="font-medium">Net pay</span>
                <span className="text-lg font-bold tabular-nums text-primary">{fmtCedi(payslip.net)}</span>
              </div>
              <div className="flex items-center justify-center">
                <span className="flex size-9 items-center justify-center rounded-full text-white text-xs font-bold" style={{ background: avatarColor(me.fullName) }}>{initials(me.fullName)}</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${bold ? "font-semibold" : ""}`}>
      <span className={bold ? "" : "text-muted-foreground"}>{k}</span>
      <span className="tabular-nums">{v}</span>
    </div>
  );
}

function Tile({ icon, label, value, sub, tone }: { icon: React.ReactNode; label: string; value: React.ReactNode; sub?: string; tone?: "good" }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between"><span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>{icon}</div>
      <div className={`mt-1.5 text-xl font-bold tabular-nums ${tone === "good" ? "text-emerald-600 dark:text-emerald-400" : ""}`}>{value}</div>
      <div className="text-[11px] text-muted-foreground truncate">{sub}</div>
    </div>
  );
}

/* ── SMS lesson-note alerts card: self-service opt-out ──
    Teacher controls whether the school texts them when a lesson note is
    returned for revision (or endorsed). Enabling requires a phone on the
    staff record (iedupro user_notification_preferences parity). */
function SmsAlertsCard({ phone, initial }: { phone: string | null; initial: boolean }) {
  const { currentSchoolId } = useStore();
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function toggle(next: boolean) {
    setBusy(true);
    try {
      const res = await apiPost<{ smsNotify: boolean }>(`/api/school/${currentSchoolId}/ops/portal`, { action: "staff.set-sms-preference", enabled: next });
      setOn(res.smsNotify);
      toast({ title: res.smsNotify ? "SMS alerts on" : "SMS alerts off", description: res.smsNotify ? `Lesson-note texts will go to ${phone}.` : "You will no longer receive lesson-note texts." });
    } catch (e: any) {
      toast({ title: "Could not change preference", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><MessageSquareWarning className="size-4" /> SMS lesson-note alerts</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div className="text-sm">
            Text me when my lesson notes are returned for revision{phone ? <> — <span className="font-medium">{phone}</span></> : null}
          </div>
          <Switch checked={on} disabled={busy} onCheckedChange={toggle} />
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {on ? "On — the reviewer's feedback is texted to you the moment a note is returned." : "Off — check the Curriculum & Notes module for reviewer feedback instead."}
          {phone ? "" : " No phone number on your staff record yet — ask the administrator to add one."}
        </p>
      </CardContent>
    </Card>
  );
}

/* ── wave 140 — My appraisal: the staff member's own GES cycle ──
 * Read the head's review, fill and submit the self-assessment,
 * acknowledge the final appraisal. Strictly one's own record — the
 * portal API ownership-checks every action on the linked staffId. */
function MyAppraisalTab({ data, schoolId, onSaved }: { data: MyAppraisal[]; schoolId: string; onSaved: () => void }) {
  const [sel, setSel] = useState(0);
  const a = data[sel];
  const [scores, setScores] = useState<ScoreMap>(a?.selfScores ?? {});
  const [ach, setAch] = useState(a?.selfAchievements ?? "");
  const [chal, setChal] = useState(a?.selfChallenges ?? "");
  const [goals, setGoals] = useState(a?.selfGoals ?? "");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  // switching period resets the form to that record's stored state
  useEffect(() => {
    const next = data[sel];
    setScores(next?.selfScores ?? {});
    setAch(next?.selfAchievements ?? "");
    setChal(next?.selfChallenges ?? "");
    setGoals(next?.selfGoals ?? "");
    setDirty(false);
  }, [sel, data]);  

  const complete = APPRAISAL_CRITERIA.every((c) => scores[c.key] != null);
  const editable = a?.status === "DRAFT";

  const act = async (action: string, extra: Record<string, unknown> = {}, okMsg: string) => {
    setBusy(true);
    try {
      await apiPost(`/api/school/${schoolId}/ops/portal`, { action, id: a.id, ...extra });
      toast({ title: okMsg });
      setDirty(false);
      onSaved();
    } catch (e: any) {
      toast({ title: "Action failed", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  };

  if (!a) return <EmptyState title="No appraisal on file" />;

  return (
    <div className="space-y-3">
      {data.length > 1 && (
        <div className="flex items-center gap-2">
          <Select value={String(sel)} onValueChange={(v) => setSel(Number(v))}>
            <SelectTrigger className="w-64"><SelectValue /></SelectTrigger>
            <SelectContent>
              {data.map((x, i) => <SelectItem key={x.id} value={String(i)}>{x.periodLabel}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex flex-wrap items-center gap-2">
            <ClipboardCheck className="size-4" /> {a.periodLabel}
            <Badge variant="outline">{STATUS_LABEL[a.status] ?? a.status}</Badge>
            {a.band && <Badge className="bg-primary text-primary-foreground">{BAND_LABEL[a.band as Band]} · {a.rating?.toFixed(2)}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {a.status === "DRAFT" && (
            <p className="text-sm text-muted-foreground rounded-lg border bg-secondary/30 p-3">
              Score yourself honestly on the seven criteria and add your narrative — the head reviews it with your live punctuality, attendance and CPD evidence.
            </p>
          )}
          {a.status === "SUBMITTED" && (
            <p className="text-sm text-muted-foreground rounded-lg border bg-amber-500/10 p-3">
              Your self-assessment is in — {a.reviewedByName ? `${a.reviewedByName}` : "the head"} is reviewing. You'll see the result here.
            </p>
          )}

          {/* criteria — self column editable while DRAFT, head's column read-only */}
          <div className="rounded-lg border">
            <div className="grid grid-cols-[1fr_auto_auto] gap-2 border-b bg-secondary/50 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <span>Criterion (weight)</span><span className="w-20 text-center">Self</span><span className="w-20 text-center">Head</span>
            </div>
            {APPRAISAL_CRITERIA.map((c) => (
              <div key={c.key} className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-b last:border-0 px-3 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{c.label} <span className="text-muted-foreground font-normal">({c.weight}%)</span></p>
                  <p className="text-[11px] text-muted-foreground truncate">{c.hint}</p>
                </div>
                <Select value={scores[c.key] != null ? String(scores[c.key]) : ""} disabled={!editable || busy} onValueChange={(v) => { setScores({ ...scores, [c.key]: Number(v) }); setDirty(true); }}>
                  <SelectTrigger className="w-20" aria-label={`${c.label} self score`}><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>{[1, 2, 3, 4, 5].map((n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}</SelectContent>
                </Select>
                <div className="w-20 text-center tabular-nums font-semibold">{a.headScores?.[c.key] ?? "—"}</div>
              </div>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="ap-ach">Achievements</Label>
              <Textarea id="ap-ach" className="mt-1" rows={3} value={ach} disabled={!editable || busy} onChange={(e) => { setAch(e.target.value); setDirty(true); }} placeholder="Classes, results, initiatives…" />
            </div>
            <div>
              <Label htmlFor="ap-chal">Challenges</Label>
              <Textarea id="ap-chal" className="mt-1" rows={3} value={chal} disabled={!editable || busy} onChange={(e) => { setChal(e.target.value); setDirty(true); }} placeholder="Resources, class sizes, workload…" />
            </div>
            <div>
              <Label htmlFor="ap-goals">Development goals</Label>
              <Textarea id="ap-goals" className="mt-1" rows={3} value={goals} disabled={!editable || busy} onChange={(e) => { setGoals(e.target.value); setDirty(true); }} placeholder="Courses, practices, responsibilities…" />
            </div>
          </div>

          {a.headComment && (
            <div className="rounded-lg border p-3">
              <p className="text-xs font-semibold uppercase text-muted-foreground mb-1">Head's remarks{a.reviewedByName ? ` — ${a.reviewedByName}` : ""}</p>
              <p className="text-sm whitespace-pre-wrap">{a.headComment}</p>
            </div>
          )}

          {(a.status === "DRAFT" || a.status === "REVIEWED") && (
            <div className="flex flex-wrap gap-2">
              {a.status === "DRAFT" && (
                <>
                  <Button variant="outline" disabled={busy} onClick={() => act("appraisal.save-self", { selfScores: scores, selfAchievements: ach, selfChallenges: chal, selfGoals: goals }, "Self-assessment saved")}>
                    Save draft{dirty ? " •" : ""}
                  </Button>
                  <Button disabled={busy || !complete} title={complete ? undefined : "Score all seven criteria first"} onClick={() => act("appraisal.submit-self", { selfScores: scores, selfAchievements: ach, selfChallenges: chal, selfGoals: goals }, "Self-assessment submitted")}>
                    Submit for review
                  </Button>
                </>
              )}
              {a.status === "REVIEWED" && (
                <Button disabled={busy} onClick={() => act("appraisal.acknowledge", {}, "Appraisal acknowledged")}>
                  I have seen this review — acknowledge
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
