"use client";
// ── Early-Warning Radar (wave 83) ──
// The head teacher's at-risk console: the deterministic multi-signal engine
// (fee arrears, attendance, active flags, academics, conduct, term-over-term
// trend) scores every ACTIVE learner of the current term; the AI layer adds
// a cohort reading and one concrete next action per learner, plus guardian
// SMS drafts that ride the existing SMS Centre. All numbers are verified
// engine output — the AI may rephrase but never invents.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { apiGet, apiPost } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ModuleHeader, LoadingBlock, EmptyState, StatCard, RiskPill } from "@/components/ui-helpers";
import { fmtCedi, initials, avatarColor } from "@/lib/format";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Radar, RefreshCcw, Smartphone, Sparkles, Search, Loader2, ShieldAlert,
  TrendingDown, Wallet, CalendarX2, ScrollText, Copy, Flag, Users,
} from "lucide-react";

type RadarLearner = {
  studentId: string; name: string; classroom: string; gender: string;
  score: number; level: "LOW" | "MODERATE" | "HIGH" | "CRITICAL"; dominant: string;
  attendanceRate: number | null; arrearsCents: number; arrearsRatio: number;
  billedCents: number; daysOverdue: number | null; activeFlags: number;
  academicAvg: number | null; gradeDrop: number | null; disciplineIncidents: number;
  recommendation: string; guardianName: string | null; guardianPhone: string | null;
};
type RadarData = {
  term: { id: string; name: string } | null; schoolName: string; scanned: number;
  computedAt: string; summary: { CRITICAL: number; HIGH: number; MODERATE: number; LOW: number };
  learners: RadarLearner[];
};
type Narration = {
  narrative: string; actions: Record<string, string>; narrativeSource: string;
  term: RadarData["term"]; scanned: number; summary: RadarData["summary"]; learners: RadarLearner[];
};

const DOMINANT_LABEL: Record<string, string> = {
  ARREARS: "Fees", ATTENDANCE: "Attendance", GRADES: "Grades", TREND: "Slipping",
  CONDUCT: "Conduct", FLAGS: "Flags", GENERAL: "Watch",
};

export function EarlyWarning() {
  const { currentSchoolId, setModule } = useStore();
  const [data, setData] = useState<RadarData | null>(null);
  const [narr, setNarr] = useState<Narration | null>(null);
  const [narrBusy, setNarrBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [level, setLevel] = useState("all");
  const [q, setQ] = useState("");
  const [smsFor, setSmsFor] = useState<RadarLearner | null>(null);
  const [smsMsg, setSmsMsg] = useState("");
  const [smsSource, setSmsSource] = useState("");
  const [smsBusy, setSmsBusy] = useState(false);

  const load = useCallback(async () => {
    if (!currentSchoolId) return;
    setLoading(true);
    try {
      const d = await apiGet<RadarData>(`/api/school/${currentSchoolId}/ops/early-warning`);
      setData(d);
      setNarr(null);
    } catch (e: any) {
      toast({ title: "Radar failed", description: e.message, variant: "destructive" });
      setData(null);
    } finally { setLoading(false); }
  }, [currentSchoolId]);

  useEffect(() => { load(); }, [load]);

  const narrate = useCallback(async () => {
    if (!currentSchoolId) return;
    setNarrBusy(true);
    try {
      const n = await apiPost<Narration>(`/api/school/${currentSchoolId}/ops/early-warning`, { action: "narrate" });
      setNarr(n);
      if (n.learners) setData((d) => d && { ...d, learners: n.learners, summary: n.summary, scanned: n.scanned, computedAt: new Date().toISOString() });
    } catch (e: any) {
      toast({ title: "AI reading failed", description: e.message, variant: "destructive" });
    } finally { setNarrBusy(false); }
  }, [currentSchoolId]);

  // fire the AI reading right after the first engine pass lands
  useEffect(() => { if (data && !narr && !narrBusy) narrate(); }, [data]);

  const learners = useMemo(() => {
    let list = data?.learners ?? [];
    if (level !== "all") list = list.filter((l) => l.level === level);
    const needle = q.trim().toLowerCase();
    if (needle) list = list.filter((l) => l.name.toLowerCase().includes(needle) || l.classroom.toLowerCase().includes(needle));
    return list;
  }, [data, level, q]);

  async function openSms(l: RadarLearner) {
    setSmsFor(l); setSmsMsg(""); setSmsSource("");
    if (!currentSchoolId) return;
    setSmsBusy(true);
    try {
      const r = await apiPost<{ message: string; guardianPhone: string | null; source: string }>(`/api/school/${currentSchoolId}/ops/early-warning`, { action: "draft-sms", studentId: l.studentId });
      setSmsMsg(r.message); setSmsSource(r.source);
    } catch (e: any) {
      toast({ title: "Draft failed", description: e.message, variant: "destructive" });
      setSmsFor(null);
    } finally { setSmsBusy(false); }
  }

  function copySms() {
    navigator.clipboard?.writeText(smsMsg).then(() => toast({ title: "Copied", description: "Paste it into the SMS Centre or your phone." }));
  }

  const s = data?.summary;
  const flagged = s ? s.CRITICAL + s.HIGH + s.MODERATE : 0;

  return (
    <div>
      <ModuleHeader
        title="Early-Warning Radar"
        description={`Multi-signal at-risk radar over every ACTIVE learner${data?.term ? ` — ${data.term.name}` : ""}: fees, attendance, academics, conduct and term-over-term trend, scored by the verified engine and read by AI.`}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={load} disabled={loading}><RefreshCcw className={cn("size-4", loading && "animate-spin")} /> Re-scan</Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={narrate} disabled={narrBusy}><Sparkles className={cn("size-4", narrBusy && "animate-pulse")} /> AI reading</Button>
          </div>
        }
      />

      {loading && !data ? <LoadingBlock label="Scanning learners…" /> : !data ? (
        <EmptyState icon={<Radar className="size-10" />} title="Radar unavailable" hint="Could not load the radar for this school." />
      ) : (
        <div className="space-y-4">
          {/* band summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard icon={<Users className="size-4" />} label="Learners scanned" value={data.scanned} sub={`${flagged} flagged · ${s?.LOW ?? 0} stable`} />
            <StatCard icon={<ShieldAlert className="size-4" />} label="Critical" value={s?.CRITICAL ?? 0} tone="danger" sub="conference now" />
            <StatCard icon={<ShieldAlert className="size-4" />} label="High" value={s?.HIGH ?? 0} tone="danger" sub="contact guardian this week" />
            <StatCard icon={<ShieldAlert className="size-4" />} label="On watch" value={s?.MODERATE ?? 0} tone="gold" sub="monitor two weeks" />
          </div>

          {/* AI cohort reading */}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="size-9 shrink-0 rounded-full bg-primary grid place-items-center text-primary-foreground"><Sparkles className="size-4" /></div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-semibold">Cohort reading</span>
                    <Badge variant="secondary" className="text-[10px] uppercase">{narr?.narrativeSource === "ai" ? "AI · grounded" : narr ? "engine fallback" : "pending"}</Badge>
                  </div>
                  {narrBusy && !narr ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground py-1"><Loader2 className="size-4 animate-spin" /> Reading the flagged cohort…</div>
                  ) : (
                    <p className="text-sm leading-relaxed text-foreground/90 whitespace-pre-wrap">{narr?.narrative ?? "—"}</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="size-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input className="w-52 pl-8" placeholder="Search name or class…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Select value={level} onValueChange={setLevel}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All levels ({data.learners.length})</SelectItem>
                <SelectItem value="CRITICAL">Critical ({s?.CRITICAL ?? 0})</SelectItem>
                <SelectItem value="HIGH">High ({s?.HIGH ?? 0})</SelectItem>
                <SelectItem value="MODERATE">On watch ({s?.MODERATE ?? 0})</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground ml-auto">Engine pass {new Date(data.computedAt).toLocaleTimeString()} · scores persisted to learner profiles</span>
          </div>

          {/* radar table */}
          <Card>
            <CardContent className="p-0">
              {learners.length === 0 ? (
                <EmptyState icon={<Radar className="size-10" />} title={data.learners.length ? "No learners match" : "All clear"} hint={data.learners.length ? "Adjust the filters." : "No learner is flagged at MODERATE or above this term."} />
              ) : (
                <div className="max-h-[560px] overflow-y-auto nice-scroll">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-muted/80 backdrop-blur z-10">
                      <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="px-4 py-2.5 font-medium">Learner</th>
                        <th className="px-3 py-2.5 font-medium">Score</th>
                        <th className="px-3 py-2.5 font-medium">Signals</th>
                        <th className="px-3 py-2.5 font-medium hidden lg:table-cell">First action</th>
                        <th className="px-3 py-2.5 font-medium text-right">Guardian</th>
                      </tr>
                    </thead>
                    <tbody>
                      {learners.map((l) => {
                        const aiAction = narr?.actions?.[l.studentId];
                        return (
                          <tr key={l.studentId} className="border-t hover:bg-muted/40 transition-colors">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <div className={cn("size-8 shrink-0 rounded-full grid place-items-center text-[11px] font-semibold text-white", avatarColor(l.name))}>{initials(l.name)}</div>
                                <div className="min-w-0">
                                  <div className="font-medium truncate">{l.name}</div>
                                  <div className="text-xs text-muted-foreground">{l.classroom} · {l.gender}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3"><RiskPill level={l.level} score={l.score} /></td>
                            <td className="px-3 py-3">
                              <div className="flex flex-wrap gap-1.5">
                                <Badge variant="outline" className="text-[11px] gap-1"><Flag className="size-3" /> {DOMINANT_LABEL[l.dominant] ?? l.dominant}</Badge>
                                {l.arrearsCents > 0 && <Badge variant="outline" className="text-[11px] gap-1"><Wallet className="size-3" /> {fmtCedi(l.arrearsCents)}{l.daysOverdue ? ` · ${l.daysOverdue}d late` : ""}</Badge>}
                                {l.attendanceRate !== null && l.attendanceRate < 90 && <Badge variant="outline" className="text-[11px] gap-1"><CalendarX2 className="size-3" /> {l.attendanceRate}% att.</Badge>}
                                {l.gradeDrop !== null && l.gradeDrop > 0 && <Badge variant="outline" className="text-[11px] gap-1"><TrendingDown className="size-3" /> −{l.gradeDrop} pts</Badge>}
                                {l.academicAvg !== null && <Badge variant="outline" className="text-[11px]">{l.academicAvg}% avg</Badge>}
                                {l.disciplineIncidents > 0 && <Badge variant="outline" className="text-[11px] gap-1"><ScrollText className="size-3" /> {l.disciplineIncidents} case{l.disciplineIncidents > 1 ? "s" : ""}</Badge>}
                                {l.activeFlags > 0 && <Badge variant="outline" className="text-[11px] gap-1"><ShieldAlert className="size-3" /> {l.activeFlags} flag{l.activeFlags > 1 ? "s" : ""}</Badge>}
                              </div>
                            </td>
                            <td className="px-3 py-3 hidden lg:table-cell max-w-[260px]">
                              <p className="text-xs leading-snug text-foreground/80">{aiAction ?? l.recommendation}</p>
                            </td>
                            <td className="px-3 py-3 text-right">
                              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openSms(l)} disabled={smsBusy && smsFor?.studentId === l.studentId}>
                                <Smartphone className="size-3.5" /> SMS
                              </Button>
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
      )}

      {/* guardian SMS draft dialog */}
      <Dialog open={!!smsFor} onOpenChange={(o) => !o && setSmsFor(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Smartphone className="size-4" /> Guardian SMS — {smsFor?.name}</DialogTitle>
            <DialogDescription>
              Drafted from the learner's verified radar signals. Edit freely, then send via the SMS Centre.
            </DialogDescription>
          </DialogHeader>
          {smsBusy ? (
            <div className="flex items-center gap-2 py-6 justify-center text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Drafting…</div>
          ) : (
            <div className="space-y-3">
              <Textarea value={smsMsg} onChange={(e) => setSmsMsg(e.target.value)} rows={6} className="text-sm" />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{smsFor?.guardianPhone ? `To: ${smsFor.guardianName ?? ""} ${smsFor.guardianPhone}` : "No guardian phone on record"}</span>
                <span>{smsMsg.length} chars{smsSource ? ` · ${smsSource === "ai" ? "AI draft" : "template"}` : ""}</span>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setModule("sms")}>Open SMS Centre</Button>
            <Button className="gap-1.5" onClick={copySms} disabled={!smsMsg || smsBusy}><Copy className="size-4" /> Copy</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
