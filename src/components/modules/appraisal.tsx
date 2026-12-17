"use client";
// ── Staff Appraisals (wave 140 — the GES appraisal cycle) ──
// The annual/termly cycle every Ghanaian head runs: start a period for the
// whole staff, watch self-assessments come in, review against live evidence
// (biometric punctuality/attendance + NTC CPD points from the current
// term), score the seven criteria, band the result and print the form for
// the GES district file. The staff side (own self-assessment + sign-off)
// lives in the Staff Hub portal.
import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { apiGet, apiPost } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ModuleHeader, LoadingBlock, EmptyState, StatCard } from "@/components/ui-helpers";
import { canAny } from "@/lib/rbac";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  APPRAISAL_CRITERIA, BAND_LABEL, STATUS_LABEL, type Band, type CriterionKey, type ScoreMap,
} from "@/lib/appraisal-core";
import {
  ClipboardCheck, ClipboardList, RefreshCcw, Play, Pencil, Printer, CheckCircle2, RotateCcw,
  Users, Star, Clock3, Award, FileCheck2, Landmark,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";

const OPS = "/ops/appraisal";

type StaffLite = {
  id: string; fullName: string; role: string; category: string; department: string | null;
  position: string | null; subjects: string | null; staffCode: string | null;
};
type AppraisalView = {
  id: string; status: string; periodLabel: string;
  selfScores: ScoreMap | null; selfAchievements: string | null; selfChallenges: string | null; selfGoals: string | null;
  headScores: ScoreMap | null; headComment: string | null;
  rating: number | null; band: string | null;
  attendanceRate: number | null; punctualityRate: number | null; cpdPoints: number | null;
  reviewedByName: string | null;
  submittedAt: string | null; reviewedAt: string | null; acknowledgedAt: string | null;
};
type Signals = { attendanceRate: number | null; punctualityRate: number | null; markedDays: number; cpdPoints: number } | null;
type Row = { staff: StaffLite; appraisal: AppraisalView | null; signals: Signals };
type Board = { periods: { label: string; count: number }[]; current: string | null; rows: Row[] };

const BAND_STYLE: Record<string, string> = {
  OUTSTANDING: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  VERY_GOOD: "bg-lime-100 text-lime-800 dark:bg-lime-950/60 dark:text-lime-300",
  GOOD: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  AVERAGE: "bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300",
  NEEDS_IMPROVEMENT: "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300",
};
const STATUS_STYLE: Record<string, string> = {
  DRAFT: "border-muted-foreground/30 text-muted-foreground",
  SUBMITTED: "border-amber-500/50 text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30",
  REVIEWED: "border-emerald-500/50 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30",
  ACKNOWLEDGED: "bg-primary text-primary-foreground border-transparent",
};

export function StaffAppraisals() {
  const { currentSchoolId, session } = useStore();
  const canManage = canAny(session?.permissions, ["appraisal.manage"]);
  const base = currentSchoolId ? `/api/school/${currentSchoolId}${OPS}` : "";

  const [board, setBoard] = useState<Board | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [period, setPeriod] = useState<string | null>(null);
  const [review, setReview] = useState<Row | null>(null);
  const [printFor, setPrintFor] = useState<Row | null>(null);
  const [cycleOpen, setCycleOpen] = useState(false);

  const load = (p?: string | null) => {
    if (!base) return;
    apiGet<Board>(p ? `${base}?period=${encodeURIComponent(p)}` : base)
      .then(setBoard)
      .catch((e: Error) => setLoadErr(e.message));
  };
  useEffect(load, [base]);
  useEffect(() => { if (period) load(period); }, [period]);  

  const act = async (action: string, payload: Record<string, unknown>, okMsg: string) => {
    if (!base) return null;
    try {
      const res = await apiPost<any>(base, { action, ...payload });
      toast({ title: okMsg });
      load(period);
      return res;
    } catch (e: any) {
      toast({ title: "Action failed", description: e.message, variant: "destructive" });
      return null;
    }
  };

  if (!board) {
    return loadErr ? (
      <EmptyState icon={<ClipboardList className="size-8" />} title="Appraisal cycle unavailable" hint={loadErr} />
    ) : (
      <LoadingBlock label="Loading the appraisal cycle…" />
    );
  }

  const rows = board.rows;
  const inCycle = rows.filter((r) => r.appraisal).length;
  const awaiting = rows.filter((r) => r.appraisal?.status === "DRAFT").length;
  const toReview = rows.filter((r) => r.appraisal?.status === "SUBMITTED").length;
  const rated = rows.filter((r) => r.appraisal?.rating != null);
  const avg = rated.length ? (rated.reduce((s, r) => s + (r.appraisal!.rating ?? 0), 0) / rated.length).toFixed(2) : "—";
  const acknowledged = rows.filter((r) => r.appraisal?.status === "ACKNOWLEDGED").length;

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Staff Appraisals"
        description="The GES performance cycle — self-assessment, the head's seven-criteria review with live punctuality, attendance and CPD evidence, banded ratings and the printed form for the district file."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => load(period)} className="min-h-9">
              <RefreshCcw className="size-4" /> Refresh
            </Button>
            {canManage && (
              <Button size="sm" onClick={() => setCycleOpen(true)} className="min-h-9">
                <Play className="size-4" /> Start cycle
              </Button>
            )}
          </div>
        }
      />

      {!board.periods.length ? (
        <EmptyState
          icon={<ClipboardCheck className="size-8" />}
          title="No appraisal cycle yet"
          hint={canManage ? "Start the first cycle — a record is created for every active staff member, then each self-assessment flows to your review." : "Ask the head to start the appraisal cycle."}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard icon={<Users className="size-5" />} label="In cycle" value={`${inCycle}/${rows.length}`} sub="active staff" tone="primary" />
            <StatCard icon={<ClipboardList className="size-5" />} label="Awaiting self-assessment" value={awaiting} sub="draft records" />
            <StatCard icon={<ClipboardCheck className="size-5" />} label="Awaiting your review" value={toReview} sub="submitted" tone={toReview ? "gold" : "default"} />
            <StatCard icon={<Star className="size-5" />} label="Average rating" value={avg} sub={`${rated.length} rated · ${acknowledged} signed off`} />
          </div>

          <Tabs defaultValue="cycle">
            <TabsList>
              <TabsTrigger value="cycle">The cycle</TabsTrigger>
              <TabsTrigger value="analytics">Analytics</TabsTrigger>
            </TabsList>
            <TabsContent value="cycle" className="mt-3 space-y-3">
              {/* period picker */}
              <div className="flex items-center gap-2">
                <Label className="text-sm text-muted-foreground">Period</Label>
                <Select value={board.current ?? undefined} onValueChange={setPeriod}>
                  <SelectTrigger className="w-64"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {board.periods.map((p) => (
                      <SelectItem key={p.label} value={p.label}>{p.label} ({p.count})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Card>
                <CardContent className="p-0">
                  <div className="overflow-x-auto nice-scroll">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-secondary/50 text-left">
                          <th className="px-3 py-2.5 font-medium">Staff</th>
                          <th className="px-3 py-2.5 font-medium hidden md:table-cell">Role</th>
                          <th className="px-3 py-2.5 font-medium text-right">Attendance</th>
                          <th className="px-3 py-2.5 font-medium text-right">Punctuality</th>
                          <th className="px-3 py-2.5 font-medium text-right hidden sm:table-cell">CPD pts</th>
                          <th className="px-3 py-2.5 font-medium">Status</th>
                          <th className="px-3 py-2.5 font-medium">Band</th>
                          <th className="px-3 py-2.5"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r.staff.id} className="border-b last:border-0 hover:bg-secondary/30">
                            <td className="px-3 py-2.5">
                              <div className="font-medium">{r.staff.fullName}</div>
                              <div className="text-xs text-muted-foreground">{r.staff.staffCode ?? "—"} · {r.staff.category === "TEACHING" ? "teaching" : r.staff.category === "NON_TEACHING" ? "non-teaching" : r.staff.category.toLowerCase()}</div>
                            </td>
                            <td className="px-3 py-2.5 hidden md:table-cell text-muted-foreground">
                              {r.staff.position ?? r.staff.role.toLowerCase()}
                              {r.staff.department ? <span className="block text-xs">{r.staff.department}</span> : null}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums">{r.signals?.attendanceRate != null ? `${r.signals.attendanceRate}%` : "—"}</td>
                            <td className="px-3 py-2.5 text-right tabular-nums">
                              {r.signals?.punctualityRate != null ? (
                                <span className={cn(r.signals.punctualityRate >= 85 ? "text-emerald-600 dark:text-emerald-400" : r.signals.punctualityRate >= 65 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400")}>
                                  {r.signals.punctualityRate}%
                                </span>
                              ) : "—"}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums hidden sm:table-cell">{r.signals?.cpdPoints ? r.signals.cpdPoints : "—"}</td>
                            <td className="px-3 py-2.5">
                              {r.appraisal ? (
                                <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium", STATUS_STYLE[r.appraisal.status])}>
                                  {STATUS_LABEL[r.appraisal.status] ?? r.appraisal.status}
                                </span>
                              ) : (
                                <span className="text-xs text-muted-foreground">not in cycle</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5">
                              {r.appraisal?.band ? (
                                <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold", BAND_STYLE[r.appraisal.band])}>
                                  {BAND_LABEL[r.appraisal.band as Band]} · {r.appraisal.rating?.toFixed(2)}
                                </span>
                              ) : "—"}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <Button size="sm" variant="outline" className="h-8" disabled={!r.appraisal} onClick={() => setReview(r)}>
                                Open
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>

              <p className="text-xs text-muted-foreground">
                Signals cover the current term: attendance and punctuality come from the staff register (manual + biometric terminals), CPD points from verified NTC activities. They inform the review — they never replace the head's judgement.
              </p>
            </TabsContent>

            <TabsContent value="analytics" className="mt-3 space-y-4">
              <Analytics rows={rows} />
            </TabsContent>
          </Tabs>
        </>
      )}

      {/* review / print dialog */}
      {review && (
        <ReviewDialog
          row={review}
          canManage={canManage}
          onClose={() => setReview(null)}
          onAct={act}
          onPrint={() => { setPrintFor(review); setReview(null); }}
        />
      )}
      {printFor && (
        <PrintDialog row={printFor} onClose={() => setPrintFor(null)} />
      )}

      {/* start cycle */}
      {cycleOpen && (
        <StartCycleDialog
          onClose={() => setCycleOpen(false)}
          onStart={async (label) => {
            const res = await act("startCycle", { periodLabel: label }, `Cycle "${label}" started`);
            if (res) { setCycleOpen(false); setPeriod(label); }
          }}
        />
      )}
    </div>
  );
}

/* ── analytics tab — bands, departments, evidence ── */
function Analytics({ rows }: { rows: Row[] }) {
  const bandData = useMemo(() => {
    const order: Band[] = ["OUTSTANDING", "VERY_GOOD", "GOOD", "AVERAGE", "NEEDS_IMPROVEMENT"];
    const counts = new Map(order.map((b) => [b, 0]));
    for (const r of rows) if (r.appraisal?.band && counts.has(r.appraisal.band as Band)) counts.set(r.appraisal.band as Band, counts.get(r.appraisal.band as Band)! + 1);
    return order.map((b) => ({ name: BAND_LABEL[b], Staff: counts.get(b)! }));
  }, [rows]);

  const byDept = useMemo(() => {
    const m = new Map<string, { sum: number; n: number }>();
    for (const r of rows) {
      if (r.appraisal?.rating == null) continue;
      const d = r.staff.department ?? (r.staff.category === "TEACHING" ? "Teaching" : "Non-teaching");
      const cur = m.get(d) ?? { sum: 0, n: 0 };
      m.set(d, { sum: cur.sum + r.appraisal.rating, n: cur.n + 1 });
    }
    return [...m.entries()].map(([dept, v]) => ({ dept, avg: v.sum / v.n, n: v.n })).sort((a, b) => b.avg - a.avg);
  }, [rows]);

  const punctual = rows.filter((r) => r.signals?.punctualityRate != null)
    .sort((a, b) => (b.signals!.punctualityRate ?? 0) - (a.signals!.punctualityRate ?? 0));
  const best = punctual.slice(0, 5);
  const watch = punctual.slice(-5).reverse().filter((r) => (r.signals!.punctualityRate ?? 100) < 85);

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4">
          <p className="text-sm font-semibold flex items-center gap-2 mb-3"><Award className="size-4" /> Band distribution</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bandData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="#888" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="#888" />
                <Tooltip contentStyle={{ borderRadius: 10 }} />
                <Legend />
                <Bar dataKey="Staff" fill="#0e5f3f" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm font-semibold flex items-center gap-2 mb-2"><Landmark className="size-4" /> Average rating by unit</p>
            {byDept.length ? (
              <table className="w-full text-sm">
                <thead><tr className="border-b text-left text-muted-foreground"><th className="py-1.5 font-medium">Unit</th><th className="py-1.5 font-medium text-right">Avg</th><th className="py-1.5 font-medium text-right">Rated</th></tr></thead>
                <tbody>
                  {byDept.map((d) => (
                    <tr key={d.dept} className="border-b last:border-0">
                      <td className="py-1.5">{d.dept}</td>
                      <td className="py-1.5 text-right tabular-nums font-semibold">{d.avg.toFixed(2)}</td>
                      <td className="py-1.5 text-right tabular-nums text-muted-foreground">{d.n}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="text-sm text-muted-foreground py-4">No completed reviews yet.</p>}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-sm font-semibold flex items-center gap-2 mb-2"><Clock3 className="size-4" /> Punctuality evidence (term)</p>
            <ul className="space-y-1.5 max-h-52 overflow-y-auto nice-scroll">
              {best.map((r) => (
                <li key={r.staff.id} className="flex items-center justify-between text-sm">
                  <span className="truncate">{r.staff.fullName}</span>
                  <span className="tabular-nums text-emerald-600 dark:text-emerald-400 font-medium">{r.signals!.punctualityRate}%</span>
                </li>
              ))}
            </ul>
            {watch.length > 0 && (
              <>
                <p className="text-xs font-semibold uppercase text-muted-foreground mt-3 mb-1.5">Needs attention</p>
                <ul className="space-y-1.5">
                  {watch.map((r) => (
                    <li key={r.staff.id} className="flex items-center justify-between text-sm">
                      <span className="truncate">{r.staff.fullName}</span>
                      <span className="tabular-nums text-red-600 dark:text-red-400 font-medium">{r.signals!.punctualityRate}%</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ── the review dialog — self + head sections, sticky action footer ── */
function ReviewDialog({ row, canManage, onClose, onAct, onPrint }: {
  row: Row; canManage: boolean; onClose: () => void;
  onAct: (action: string, payload: Record<string, unknown>, okMsg: string) => Promise<unknown>;
  onPrint: () => void;
}) {
  const a = row.appraisal!;
  const [self, setSelf] = useState<ScoreMap>(a.selfScores ?? {});
  const [selfAch, setSelfAch] = useState(a.selfAchievements ?? "");
  const [selfChal, setSelfChal] = useState(a.selfChallenges ?? "");
  const [selfGoals, setSelfGoals] = useState(a.selfGoals ?? "");
  const [head, setHead] = useState<ScoreMap>(a.headScores ?? {});
  const [comment, setComment] = useState(a.headComment ?? "");
  const [busy, setBusy] = useState(false);

  const locked = a.status === "REVIEWED" || a.status === "ACKNOWLEDGED";
  const selfDone = APPRAISAL_CRITERIA.every((c) => self[c.key] != null);
  const headDone = APPRAISAL_CRITERIA.every((c) => head[c.key] != null);

  const run = async (action: string, payload: Record<string, unknown>, ok: string) => {
    setBusy(true);
    await onAct(action, payload, ok);
    setBusy(false);
    if (["saveSelf", "submitSelf", "saveReview", "acknowledge", "reopen"].includes(action)) onClose();
  };

  const setScore = (map: ScoreMap, set: (m: ScoreMap) => void, key: CriterionKey, v: string) => {
    set({ ...map, [key]: Number(v) });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl sm:max-w-3xl max-h-[92vh] p-0 gap-0 flex flex-col overflow-hidden">
        {/* header */}
        <DialogHeader className="p-4 sm:p-6 pb-3 border-b">
          <DialogTitle className="flex flex-wrap items-center gap-2 text-lg">
            <ClipboardCheck className="size-5 shrink-0" />
            {row.staff.fullName}
            <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium", STATUS_STYLE[a.status])}>
              {STATUS_LABEL[a.status] ?? a.status}
            </span>
            {a.band && (
              <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold", BAND_STYLE[a.band])}>
                {BAND_LABEL[a.band as Band]} · {a.rating?.toFixed(2)}
              </span>
            )}
          </DialogTitle>
          <DialogDescription>
            {a.periodLabel} · {row.staff.position ?? row.staff.role.toLowerCase()}{row.staff.department ? ` · ${row.staff.department}` : ""}
          </DialogDescription>
        </DialogHeader>

        {/* scrollable body */}
        <div className="flex-1 min-h-0 overflow-y-auto nice-scroll px-4 sm:px-6 py-4 space-y-4">
          {/* evidence strip */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border bg-card p-2.5 text-center">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Attendance</p>
              <p className="text-lg font-bold tabular-nums">{a.attendanceRate ?? row.signals?.attendanceRate ?? "—"}{a.attendanceRate != null || row.signals?.attendanceRate != null ? "%" : ""}</p>
            </div>
            <div className="rounded-lg border bg-card p-2.5 text-center">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Punctuality</p>
              <p className="text-lg font-bold tabular-nums">{a.punctualityRate ?? row.signals?.punctualityRate ?? "—"}{a.punctualityRate != null || row.signals?.punctualityRate != null ? "%" : ""}</p>
            </div>
            <div className="rounded-lg border bg-card p-2.5 text-center">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">CPD points</p>
              <p className="text-lg font-bold tabular-nums">{a.cpdPoints ?? row.signals?.cpdPoints ?? "—"}</p>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground -mt-2 text-center">
            Live term signals — snapshot onto the record when the review is completed.
          </p>

          {/* criteria */}
          <div className="rounded-lg border">
            <div className="grid grid-cols-[1fr_auto_auto] gap-2 border-b bg-secondary/50 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <span>Criteria (weight)</span>
              <span className="w-20 text-center">Self</span>
              <span className="w-20 text-center">Head</span>
            </div>
            {APPRAISAL_CRITERIA.map((c) => (
              <div key={c.key} className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-b last:border-0 px-3 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{c.label} <span className="text-muted-foreground font-normal">({c.weight}%)</span></p>
                  <p className="text-[11px] text-muted-foreground truncate">{c.hint}</p>
                </div>
                <Select value={self[c.key] != null ? String(self[c.key]) : ""} disabled={!canManage || locked} onValueChange={(v) => setScore(self, setSelf, c.key, v)}>
                  <SelectTrigger className="w-20" aria-label={`${c.label} self score`}><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>{[1, 2, 3, 4, 5].map((n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={head[c.key] != null ? String(head[c.key]) : ""} disabled={!canManage || a.status === "ACKNOWLEDGED"} onValueChange={(v) => setScore(head, setHead, c.key, v)}>
                  <SelectTrigger className="w-20" aria-label={`${c.label} head score`}><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>{[1, 2, 3, 4, 5].map((n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            ))}
          </div>

          {/* self-assessment narrative */}
          <div className="grid gap-3">
            <p className="text-sm font-semibold flex items-center gap-1.5"><Users className="size-4" /> Self-assessment</p>
            <div>
              <Label htmlFor="self-ach">Key achievements this period</Label>
              <Textarea id="self-ach" className="mt-1" rows={2} value={selfAch} disabled={!canManage || locked} onChange={(e) => setSelfAch(e.target.value)} placeholder="Classes taught, results, initiatives…" />
            </div>
            <div>
              <Label htmlFor="self-chal">Challenges faced</Label>
              <Textarea id="self-chal" className="mt-1" rows={2} value={selfChal} disabled={!canManage || locked} onChange={(e) => setSelfChal(e.target.value)} placeholder="Resources, class sizes, workload…" />
            </div>
            <div>
              <Label htmlFor="self-goals">Development goals for next period</Label>
              <Textarea id="self-goals" className="mt-1" rows={2} value={selfGoals} disabled={!canManage || locked} onChange={(e) => setSelfGoals(e.target.value)} placeholder="Courses, teaching practices, responsibilities…" />
            </div>
            <div>
              <Label htmlFor="head-comment">Head's remarks</Label>
              <Textarea id="head-comment" className="mt-1" rows={3} value={comment} disabled={!canManage || a.status === "ACKNOWLEDGED"} onChange={(e) => setComment(e.target.value)} placeholder="Overall judgement, commendations, agreed support…" />
            </div>
          </div>

          {/* timeline */}
          <div className="rounded-lg border bg-secondary/30 p-3 text-xs text-muted-foreground space-y-1">
            <p><span className="font-medium text-foreground">Record:</span> {a.reviewedByName ? `reviewed by ${a.reviewedByName}` : "not yet reviewed"}</p>
            {a.submittedAt && <p>Self-assessment submitted {new Date(a.submittedAt).toLocaleDateString()}</p>}
            {a.reviewedAt && <p>Review completed {new Date(a.reviewedAt).toLocaleDateString()}</p>}
            {a.acknowledgedAt && <p>Acknowledged (staff sign-off) {new Date(a.acknowledgedAt).toLocaleDateString()}</p>}
          </div>
        </div>

        {/* sticky footer — actions never scroll out of view */}
        <DialogFooter className="border-t p-3 sm:px-6 bg-card flex-wrap">
          <Button variant="outline" onClick={onPrint} className="gap-1.5">
            <Printer className="size-4" /> Print form
          </Button>
          <div className="flex-1" />
          {canManage && a.status === "DRAFT" && (
            <>
              <Button variant="outline" disabled={busy} onClick={() => run("saveSelf", { id: a.id, selfScores: self, selfAchievements: selfAch, selfChallenges: selfChal, selfGoals: selfGoals }, "Self-assessment saved")}>
                <Pencil className="size-4" /> Save draft
              </Button>
              <Button disabled={busy || !selfDone} title={selfDone ? undefined : "Score all seven criteria first"} onClick={() => run("submitSelf", { id: a.id }, "Self-assessment submitted")}>
                <FileCheck2 className="size-4" /> Submit self-assessment
              </Button>
            </>
          )}
          {canManage && (a.status === "SUBMITTED" || a.status === "DRAFT") && (
            <Button disabled={busy || !headDone} title={headDone ? undefined : "Score all seven criteria first"} onClick={() => run("saveReview", { id: a.id, headScores: head, headComment: comment }, "Review completed")}>
              <ClipboardCheck className="size-4" /> Complete review
            </Button>
          )}
          {canManage && a.status === "REVIEWED" && (
            <>
              <Button variant="outline" disabled={busy} onClick={() => run("acknowledge", { id: a.id }, "Sign-off recorded")}>
                <CheckCircle2 className="size-4" /> Record sign-off
              </Button>
              <Button variant="outline" disabled={busy} onClick={() => run("reopen", { id: a.id }, "Reopened for amendment")}>
                <RotateCcw className="size-4" /> Reopen
              </Button>
            </>
          )}
          {canManage && a.status === "ACKNOWLEDGED" && (
            <Button variant="outline" disabled={busy} onClick={() => run("reopen", { id: a.id }, "Reopened for amendment")}>
              <RotateCcw className="size-4" /> Reopen
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── start cycle dialog ── */
function StartCycleDialog({ onClose, onStart }: { onClose: () => void; onStart: (label: string) => void }) {
  const [label, setLabel] = useState("");
  const suggested = useMemo(() => {
    const y = new Date().getFullYear();
    return `${y}/${String((y + 1) % 100).padStart(2, "0")} — Annual`;
  }, []);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Start an appraisal cycle</DialogTitle>
          <DialogDescription>
            Creates a draft record for every active staff member. Existing records for the period are kept untouched.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="period-label">Period label</Label>
          <Input id="period-label" value={label} placeholder={suggested} onChange={(e) => setLabel(e.target.value)} />
          <Button size="sm" variant="ghost" className="justify-start text-muted-foreground" onClick={() => setLabel(suggested)}>
            Use “{suggested}”
          </Button>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!label.trim()} onClick={() => onStart(label.trim())}>
            <Play className="size-4" /> Start cycle
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── the printed GES appraisal form ── */
function PrintDialog({ row, onClose }: { row: Row; onClose: () => void }) {
  const a = row.appraisal!;
  const { session } = useStore();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-[820px] max-h-[92vh] overflow-y-auto nice-scroll">
        <DialogHeader className="no-print">
          <DialogTitle>Appraisal form · {row.staff.fullName}</DialogTitle>
          <DialogDescription>A4 portrait — the sheet prints exactly as shown, signature rows included, for the district file.</DialogDescription>
        </DialogHeader>
        <div className="print-area">
          <div className="print-sheet mx-auto bg-white text-[#23190f] max-w-[720px] p-8 text-sm">
            <div className="border-b-2 border-[#0e5f3f] pb-3 mb-4">
              <p className="text-lg font-bold text-[#0e5f3f]">STAFF PERFORMANCE APPRAISAL FORM</p>
              <p className="text-xs">Ghana Education Service · {a.periodLabel}</p>
            </div>
            <table className="w-full mb-4 text-sm">
              <tbody>
                {[
                  ["Name of staff", row.staff.fullName],
                  ["Staff ID", row.staff.staffCode ?? "—"],
                  ["Position", row.staff.position ?? row.staff.role],
                  ["Department / unit", row.staff.department ?? "—"],
                  ["Appraiser", a.reviewedByName ?? session?.fullName ?? "Head of School"],
                ].map(([k, v]) => (
                  <tr key={k} className="align-top">
                    <td className="py-1 pr-4 w-44 text-[#7d7157]">{k}</td>
                    <td className="py-1 font-medium">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <p className="font-semibold mb-1.5">Evidence snapshot (current term)</p>
            <table className="w-full mb-4 text-sm">
              <tbody>
                <tr className="border-b">
                  <td className="py-1">Attendance rate</td>
                  <td className="py-1 text-right font-medium tabular-nums">{a.attendanceRate != null ? `${a.attendanceRate}%` : "—"}</td>
                  <td className="py-1 pl-6">Punctuality rate</td>
                  <td className="py-1 text-right font-medium tabular-nums">{a.punctualityRate != null ? `${a.punctualityRate}%` : "—"}</td>
                  <td className="py-1 pl-6">CPD points</td>
                  <td className="py-1 text-right font-medium tabular-nums">{a.cpdPoints ?? "—"}</td>
                </tr>
              </tbody>
            </table>

            <p className="font-semibold mb-1.5">Assessment of performance</p>
            <table className="w-full mb-4 text-sm">
              <thead>
                <tr className="border-b-2 border-[#23190f] text-left">
                  <th className="py-1">Criterion</th>
                  <th className="py-1 text-center w-12">Wt.</th>
                  <th className="py-1 text-center w-14">Self</th>
                  <th className="py-1 text-center w-14">Head</th>
                </tr>
              </thead>
              <tbody>
                {APPRAISAL_CRITERIA.map((c) => (
                  <tr key={c.key} className="border-b">
                    <td className="py-1">{c.label}</td>
                    <td className="py-1 text-center tabular-nums">{c.weight}%</td>
                    <td className="py-1 text-center tabular-nums">{a.selfScores?.[c.key] ?? "—"}</td>
                    <td className="py-1 text-center font-semibold tabular-nums">{a.headScores?.[c.key] ?? "—"}</td>
                  </tr>
                ))}
                <tr className="border-b-2 border-[#23190f]">
                  <td className="py-1.5 font-semibold">Overall rating (weighted)</td>
                  <td />
                  <td />
                  <td className="py-1.5 text-center font-bold tabular-nums">{a.rating?.toFixed(2) ?? "—"}</td>
                </tr>
              </tbody>
            </table>
            <p className="mb-4 text-sm">Band: <span className="font-semibold">{a.band ? BAND_LABEL[a.band as Band] : "—"}</span></p>

            {(a.selfAchievements || a.selfChallenges || a.selfGoals) && (
              <>
                <p className="font-semibold mb-1.5">Staff narrative</p>
                <table className="w-full mb-4 text-sm">
                  <tbody>
                    {a.selfAchievements && <tr className="border-b align-top"><td className="py-1 pr-4 w-40 text-[#7d7157]">Achievements</td><td className="py-1">{a.selfAchievements}</td></tr>}
                    {a.selfChallenges && <tr className="border-b align-top"><td className="py-1 pr-4 text-[#7d7157]">Challenges</td><td className="py-1">{a.selfChallenges}</td></tr>}
                    {a.selfGoals && <tr className="border-b align-top"><td className="py-1 pr-4 text-[#7d7157]">Goals</td><td className="py-1">{a.selfGoals}</td></tr>}
                  </tbody>
                </table>
              </>
            )}

            {a.headComment && (
              <>
                <p className="font-semibold mb-1.5">Head's remarks</p>
                <p className="mb-4 whitespace-pre-wrap">{a.headComment}</p>
              </>
            )}

            <div className="grid grid-cols-2 gap-10 pt-10 mt-6">
              <div>
                <div className="border-t border-[#23190f]" />
                <p className="text-xs mt-1">Signature of staff (sign-off{a.acknowledgedAt ? ` — ${new Date(a.acknowledgedAt).toLocaleDateString()}` : ""})</p>
              </div>
              <div>
                <div className="border-t border-[#23190f]" />
                <p className="text-xs mt-1">Signature of appraiser{a.reviewedAt ? ` — ${new Date(a.reviewedAt).toLocaleDateString()}` : ""}</p>
              </div>
            </div>
            <div className="mt-6">
              <div className="border-t border-[#23190f] w-64" />
              <p className="text-xs mt-1">District Director of Education (office copy)</p>
            </div>
          </div>
        </div>
        <DialogFooter className="no-print">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button className="gap-1.5" onClick={() => window.print()}><Printer className="size-4" /> Print</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
