"use client";
import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { useStore } from "@/lib/store";
import { apiGet, apiPost, getHeaders } from "@/lib/api";
import { canAny } from "@/lib/rbac";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatCard, ModuleHeader, LoadingBlock, EmptyState } from "@/components/ui-helpers";
import { DateField } from "@/components/date-field";
import { initials, avatarColor, fmtCedi, fmtDate } from "@/lib/format";
import { toast } from "@/hooks/use-toast";
import {
  GraduationCap, Search, Award, MessageSquareText, Pencil, Printer, Undo2, Users,
  Building2, HeartHandshake, CheckCircle2, XCircle, Sparkles, ScrollText,
  PartyPopper, DoorOpen, AlertTriangle, Baby, ArrowRight, ListChecks,
} from "lucide-react";

/* ══════════════════════════════════════════════════════════════
   The Graduation Center — wave 93. TWO DOORS, clearly drawn:

   DOOR 1 — STAGE COMPLETION. The learner CELEBRATES and STAYS.
   KG 2 → Basic 1 (the gown-and-cap pre-school graduation), Basic 6 →
   JHS 1. A ceremony record + optional KGC stage certificate is
   stamped; the roll is never touched; promotion continues after.

   DOOR 2 — TERMINAL GRADUATION. The learner COMPLETES and LEAVES.
   JHS 3 after BECE, SHS 3 after WASSCE, or the school's own ladder
   top (a KG-only school's KG 2). Exit stamp + GRD certificate +
   alumni register row with the exit pathway, under the fee-clearance
   guard (arrears are surfaced, never silent).

   The alumni register (CI3 "old students" parity) and both
   certificate families live here too.
   ══════════════════════════════════════════════════════════════ */

type Alumnus = {
  id: string; studentId: string; name: string; index: string; gender: string;
  photoSeed: string | null; photoUrl: string | null;
  graduationYear: number; graduatedFromName: string; graduatedFromGrade: string;
  exitPathway: string; examIndexNo: string | null; arrearsCents: number;
  exitDate: string | null; ceremonyName: string | null; honors: string | null;
  certificateSerial: string | null;
  destinationSchool: string | null; destinationNote: string | null;
  alumniPhone: string | null; alumniEmail: string | null; alumniAddress: string | null;
  contactStatus: string; associationMember: boolean; mentorshipOffer: string | null;
  lastContactAt: string | null; notes: string | null;
  guardianName: string; guardianPhone: string; smsTarget: string | null;
};
type Finalist = {
  studentId: string; name: string; index: string; gender: string;
  photoSeed: string | null; photoUrl: string | null;
  classroomId: string; classroomName: string; gradeLevel: string; rollNo: number | null;
  outstandingCents: number; isLadderTop: boolean; pathwaySuggestion: string;
};
type StageKid = {
  studentId: string; name: string; index: string; gender: string;
  photoSeed: string | null; photoUrl: string | null;
  classroomId: string; classroomName: string; gradeLevel: string; rollNo: number | null;
  recorded: boolean;
  record: { id: string; ceremonyName: string | null; ceremonyDate: string | null; honors: string | null; certificateSerial: string | null; boundaryLabel: string; notes: string | null } | null;
};
type StageRecord = {
  id: string; studentId: string; name: string; index: string;
  photoSeed: string | null; photoUrl: string | null;
  academicYearName: string; completedFromName: string; completedFromGrade: string;
  nextGradeLevel: string | null; boundaryLabel: string; ceremonyName: string | null;
  ceremonyDate: string | null; honors: string | null; certificateSerial: string | null;
  notes: string | null; createdByName: string | null; createdAt: string;
};
type CenterData = {
  school: { name: string; code: string; motto: string | null; region: string; district: string; town: string; logoColor: string | null; establishedYear: number | null; phone: string | null } | null;
  academicYear: { id: string; name: string } | null;
  stage: {
    classes: { id: string; name: string; gradeLevel: string; boundary: string; nextLabel: string; ceremonyHint: string; nextGrade: string | null; roll: number; recorded: number }[];
    roster: StageKid[];
    completions: StageRecord[];
  };
  terminal: {
    classes: { id: string; name: string; gradeLevel: string; isLadderTop: boolean; pathwaySuggestion: string; roll: number; withArrears: number }[];
    finalists: Finalist[];
  };
  pathways: { value: string; label: string; blurb: string }[];
  stats: { alumniTotal: number; alumniThisYear: number; stageThisYear: number; stageCertificates: number; finalistsCount: number; finalistsWithArrears: number };
};
type AlumniData = {
  school: { name: string; code: string; motto: string | null; region: string; district: string; town: string; logoColor: string | null; establishedYear: number | null; phone: string | null };
  alumni: Alumnus[];
  stats: { total: number; thisYear: number; lostContact: number; members: number; byYear: { year: number; count: number }[] };
  contactStatuses: string[];
};

const HONOR_OPTIONS = ["None", "Distinction", "Credit", "Valedictorian", "Best in Mathematics", "Best in Science", "Best in English", "Sports Personality", "Most Improved"];
const STAGE_HONOR_OPTIONS = ["None", "Distinction", "Most Improved", "Best Behaved", "Best Attendance", "Star Reader", "Class Leadership Award", "Sports Personality"];
const CONTACT_TONE: Record<string, string> = {
  REACHABLE: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-900",
  LOST_CONTACT: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-900",
  DECEASED: "bg-stone-100 text-stone-500 border-stone-200 dark:bg-stone-900 dark:text-stone-400 dark:border-stone-800",
};
const PATHWAY_TONE: Record<string, string> = {
  BECE: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950 dark:text-teal-300 dark:border-teal-900",
  WASSCE: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950 dark:text-violet-300 dark:border-violet-900",
  COMPLETION: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-900",
  OTHER: "bg-stone-100 text-stone-600 border-stone-200 dark:bg-stone-900 dark:text-stone-400 dark:border-stone-800",
};

export function Alumni() {
  const { session, currentSchoolId, navTarget } = useStore();
  const [center, setCenter] = useState<CenterData | null>(null);
  const [data, setData] = useState<AlumniData | null>(null);
  const [tab, setTab] = useState("overview");
  /* wave 122 — Graduation Center tab deep links (Start search / All-pages browse) */
  const [appliedTarget, setAppliedTarget] = useState<any>(null);
  if (navTarget !== appliedTarget) {
    setAppliedTarget(navTarget);
    if (navTarget?.tab && ["overview", "stage", "terminal", "register", "certs"].includes(navTarget?.tab)) setTab(navTarget.tab);
  }
  const canManage = canAny(session?.permissions, ["alumni.manage"]);
  const canSms = canAny(session?.permissions, ["sms.send"]);

  /* ── Door 1 — stage ceremony state ── */
  const [stageClassId, setStageClassId] = useState("all");
  const [stagePicked, setStagePicked] = useState<Set<string>>(new Set());
  const [ceremonyName, setCeremonyName] = useState("");
  const [ceremonyDate, setCeremonyDate] = useState<string | null>(new Date().toISOString().slice(0, 10));
  const [stageHonors, setStageHonors] = useState("None");
  const [withCert, setWithCert] = useState(true);
  const [stageNotes, setStageNotes] = useState("");
  const [stageConfirm, setStageConfirm] = useState(false);
  const [stageResult, setStageResult] = useState<{ recorded: { name: string; serial: string | null; boundary: string }[]; failed: { studentId: string; error: string }[] } | null>(null);
  const [enriching, setEnriching] = useState<StageKid["record"] & { studentName?: string } | null>(null);
  const [revertingStage, setRevertingStage] = useState<StageKid["record"] & { studentName?: string } | null>(null);

  /* ── Door 2 — terminal graduation state ── */
  const [termClassId, setTermClassId] = useState("all");
  const [termPicked, setTermPicked] = useState<Set<string>>(new Set());
  const [pathway, setPathway] = useState("");
  const [termCeremony, setTermCeremony] = useState("");
  const [termHonors, setTermHonors] = useState("None");
  const [gradYear, setGradYear] = useState(String(new Date().getUTCFullYear()));
  const [exitDate, setExitDate] = useState<string | null>(new Date().toISOString().slice(0, 10));
  const [destination, setDestination] = useState("");
  const [examIndexNos, setExamIndexNos] = useState<Record<string, string>>({});
  const [termConfirm, setTermConfirm] = useState(false);
  const [clearance, setClearance] = useState<{ message: string; clearance: { studentId: string; name: string; outstandingCents: number }[] } | null>(null);
  const [termResult, setTermResult] = useState<{ graduated: { name: string; serial: string | null; year: number }[]; failed: { studentId: string; error: string }[] } | null>(null);

  /* ── register state ── */
  const [q, setQ] = useState("");
  const [yearF, setYearF] = useState("all");
  const [contactF, setContactF] = useState("all");
  const [editing, setEditing] = useState<Alumnus | null>(null);
  const [form, setForm] = useState<Partial<Alumnus>>({});
  const [reverting, setReverting] = useState<Alumnus | null>(null);
  const [smsFor, setSmsFor] = useState<Alumnus | null>(null);
  const [smsBody, setSmsBody] = useState("");

  /* ── prints ── */
  const [printFor, setPrintFor] = useState<Alumnus | null>(null);
  const [printStage, setPrintStage] = useState<StageRecord | null>(null);

  const [busy, setBusy] = useState(false);

  const load = () => {
    if (!currentSchoolId) return;
    apiGet<CenterData>(`/api/school/${currentSchoolId}/ops/graduation`)
      .then((d) => {
        setCenter(d);
        // smart pathway default: the first finalist's suggestion (a JHS 3 /
        // B9 class suggests BECE) so the desk never silently graduates a
        // BECE candidate as a plain "school completion" because the head
        // picked learners without opening a class card first
        setPathway((prev) => prev || d.terminal.finalists.find((f) => f.isLadderTop)?.pathwaySuggestion || d.terminal.finalists[0]?.pathwaySuggestion || "BECE");
      })
      .catch((e) => toast({ title: "Load failed", description: e.message, variant: "destructive" }));
    apiGet<AlumniData>(`/api/school/${currentSchoolId}/ops/alumni`)
      .then(setData)
      .catch(() => {/* register loads lazily — the center still works */ });
  };
  useEffect(load, [currentSchoolId]);

  /* derived */
  const stageRoster = useMemo(
    () => (center?.stage.roster ?? []).filter((r) => stageClassId === "all" || r.classroomId === stageClassId),
    [center, stageClassId],
  );
  const finalists = useMemo(
    () => (center?.terminal.finalists ?? []).filter((f) => termClassId === "all" || f.classroomId === termClassId),
    [center, termClassId],
  );
  const pickedDebtors = finalists.filter((f) => termPicked.has(f.studentId) && f.outstandingCents > 0);
  const pickedArrearsTotal = pickedDebtors.reduce((n, f) => n + f.outstandingCents, 0);
  const isExamPathway = pathway === "BECE" || pathway === "WASSCE";

  const alumniFiltered = useMemo(() => {
    let out = data?.alumni ?? [];
    if (yearF !== "all") out = out.filter((a) => String(a.graduationYear) === yearF);
    if (contactF !== "all") out = out.filter((a) => a.contactStatus === contactF);
    return out;
  }, [data, yearF, contactF]);

  /* ── Door 1 actions ── */
  const doRecordStage = async () => {
    if (!currentSchoolId || !stagePicked.size) return;
    setBusy(true);
    try {
      const res = await apiPost<{ recorded: { name: string; serial: string | null; boundary: string }[]; failed: { studentId: string; error: string }[] }>(
        `/api/school/${currentSchoolId}/ops/graduation`,
        {
          action: "recordStage",
          studentIds: Array.from(stagePicked),
          ceremonyName: ceremonyName.trim() || null,
          ceremonyDate,
          honors: stageHonors === "None" ? null : stageHonors,
          withCertificate: withCert,
          notes: stageNotes.trim() || null,
        },
      );
      setStageResult(res);
      setStagePicked(new Set());
      load();
    } catch (e: any) {
      toast({ title: "Recording failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
      setStageConfirm(false);
    }
  };

  const doEnrichStage = async () => {
    if (!currentSchoolId || !enriching) return;
    setBusy(true);
    try {
      await apiPost(`/api/school/${currentSchoolId}/ops/graduation`, {
        action: "updateStage",
        id: enriching.id,
        ceremonyName: (enriching.ceremonyName ?? "").trim() || null,
        ceremonyDate: enriching.ceremonyDate,
        honors: !enriching.honors || enriching.honors === "None" ? null : enriching.honors,
        notes: (enriching.notes ?? "").trim() || null,
        issueCertificate: !enriching.certificateSerial,
      });
      toast({
        title: "Ceremony details saved",
        description: !enriching.certificateSerial ? "A KGC stage certificate was minted for this learner." : undefined,
      });
      setEnriching(null);
      load();
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const doRevertStage = async () => {
    if (!currentSchoolId || !revertingStage) return;
    setBusy(true);
    try {
      await apiPost(`/api/school/${currentSchoolId}/ops/graduation`, { action: "revertStage", id: revertingStage.id });
      toast({ title: "Stage record removed", description: "The ceremony record was reverted; any KGC certificate was revoked." });
      setRevertingStage(null);
      load();
    } catch (e: any) {
      toast({ title: "Revert failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  /* ── Door 2 actions ── */
  const postGraduate = async (allowArrears: boolean) => {
    if (!currentSchoolId || !termPicked.size) return null;
    const res = await fetch(`/api/school/${currentSchoolId}/ops/graduation`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({
        action: "graduateTerminal",
        studentIds: Array.from(termPicked),
        pathway: pathway || "COMPLETION",
        ceremonyName: termCeremony.trim() || null,
        honors: termHonors === "None" ? null : termHonors,
        graduationYear: parseInt(gradYear, 10) || undefined,
        exitDate,
        destinationSchool: destination.trim() || null,
        examIndexNos: isExamPathway
          ? Object.fromEntries(Object.entries(examIndexNos).filter(([id, v]) => termPicked.has(id) && v.trim()))
          : {},
        allowArrears,
      }),
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };

  const doGraduateTerminal = async () => {
    setBusy(true);
    try {
      const res = await postGraduate(false);
      if (!res) { setTermConfirm(false); return; }
      const { status, body } = res;
      if (status === 422 && body.error === "CLEARANCE_REQUIRED") {
        setClearance(body);
      } else if (!String(status).startsWith("2")) {
        throw new Error(body.error ?? `Request failed (${status})`);
      } else {
        setTermResult(body);
        setTermPicked(new Set());
        setExamIndexNos({});
        load();
      }
    } catch (e: any) {
      toast({ title: "Graduation failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
      setTermConfirm(false);
    }
  };

  const doGraduateWithArrears = async () => {
    setBusy(true);
    try {
      const res = await postGraduate(true);
      if (!res) return;
      const { status, body } = res;
      if (!String(status).startsWith("2")) throw new Error(body.error ?? `Request failed (${status})`);
      setTermResult(body);
      setTermPicked(new Set());
      setExamIndexNos({});
      setClearance(null);
      load();
    } catch (e: any) {
      toast({ title: "Graduation failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  /* ── register actions (unchanged contract) ── */
  const saveEdit = async () => {
    if (!currentSchoolId || !editing) return;
    setBusy(true);
    try {
      await apiPost(`/api/school/${currentSchoolId}/ops/alumni`, { action: "update", id: editing.id, ...form, name: editing.name });
      toast({ title: "Alumnus updated", description: `${editing.name}'s engagement details were saved.` });
      setEditing(null);
      load();
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const doRevert = async () => {
    if (!currentSchoolId || !reverting) return;
    setBusy(true);
    try {
      await apiPost(`/api/school/${currentSchoolId}/ops/alumni`, { action: "revert", id: reverting.id });
      toast({ title: "Graduation reverted", description: `${reverting.name} is back on the roll; certificate ${reverting.certificateSerial ?? "—"} revoked.` });
      setReverting(null);
      load();
    } catch (e: any) {
      toast({ title: "Revert failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const sendSms = async () => {
    if (!currentSchoolId || !smsFor?.smsTarget) return;
    setBusy(true);
    try {
      const res = await apiPost<{ sent: number; failed: number }>(
        `/api/school/${currentSchoolId}/ops/sms`,
        { action: "send", audience: `PHONE:${smsFor.smsTarget}|${smsFor.name}`, body: smsBody },
      );
      toast({ title: "SMS sent", description: `Message to ${smsFor.name}: ${res.sent} sent${res.failed ? `, ${res.failed} failed` : ""}.` });
      setSmsFor(null);
      setSmsBody("");
    } catch (e: any) {
      toast({ title: "SMS failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  if (!center) return <LoadingBlock label="Opening the Graduation Center…" />;
  const cs = center.stats;
  const thisYear = new Date().getUTCFullYear();

  return (
    <div>
      <ModuleHeader
        title="Graduation Center"
        description="Two doors, clearly drawn: stage ceremonies celebrate learners who STAY (KG 2 → Basic 1), terminal graduation sends BECE/WASSCE candidates off into the alumni register. Certificates, arrears clearance and the old-students register in one desk."
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setTab("stage")}>
              <PartyPopper className="size-4" /> Stage desk
            </Button>
            <Button size="sm" className="gap-1.5" onClick={() => setTab("terminal")}>
              <DoorOpen className="size-4" /> Graduation desk
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4">
        <StatCard icon={<PartyPopper className="size-4" />} label="Stage ceremonies this year" value={cs.stageThisYear.toLocaleString()} tone="gold" sub={`${cs.stageCertificates} KGC certificates minted`} />
        <StatCard icon={<DoorOpen className="size-4" />} label="Finalists waiting" value={cs.finalistsCount.toLocaleString()} tone="primary" sub={`${cs.finalistsWithArrears} with fee arrears`} />
        <StatCard icon={<GraduationCap className="size-4" />} label={`Graduated ${thisYear}`} value={cs.alumniThisYear.toLocaleString()} sub={`year batch ${thisYear}`} />
        <StatCard icon={<Users className="size-4" />} label="Alumni on register" value={cs.alumniTotal.toLocaleString()} sub={data?.stats.members ? `${data.stats.members} association members` : "old-students register"} />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-4 flex flex-wrap h-auto">
          <TabsTrigger value="overview" className="gap-1.5"><ListChecks className="size-3.5" /> The two doors</TabsTrigger>
          <TabsTrigger value="stage" className="gap-1.5"><PartyPopper className="size-3.5" /> Stage ceremonies <Badge variant="secondary" className="ml-1 px-1 py-0 text-[9px] hidden sm:inline-flex">stays enrolled</Badge></TabsTrigger>
          <TabsTrigger value="terminal" className="gap-1.5"><DoorOpen className="size-3.5" /> Terminal graduation <Badge variant="secondary" className="ml-1 px-1 py-0 text-[9px] hidden sm:inline-flex">BECE · WASSCE</Badge></TabsTrigger>
          <TabsTrigger value="register" className="gap-1.5"><Users className="size-3.5" /> Alumni register</TabsTrigger>
          <TabsTrigger value="certs" className="gap-1.5"><ScrollText className="size-3.5" /> Certificates</TabsTrigger>
        </TabsList>

        {/* ══════════ OVERVIEW — the distinction, drawn ══════════ */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Door 1 */}
            <Card className="border-rose-200 dark:border-rose-900 overflow-hidden">
              <div className="bg-rose-50 dark:bg-rose-950/60 px-5 py-4 border-b border-rose-100 dark:border-rose-900">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-semibold text-sm"><PartyPopper className="size-4" /> DOOR 1 — STAGE COMPLETION</div>
                    <div className="text-2xl font-bold mt-1">The learner celebrates and <span className="text-rose-600 dark:text-rose-400">stays</span></div>
                  </div>
                  <Baby className="size-8 text-rose-300 dark:text-rose-800 shrink-0" aria-hidden />
                </div>
              </div>
              <CardContent className="p-5 space-y-4">
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Internal stage crossings within your own school — the famous gown-and-cap <b>KG 2 → Basic 1</b> pre-school graduation and the <b>Basic 6 → JHS 1</b> primary send-off. The learner receives a <b>KGC stage certificate</b> at the ceremony, then continues on the roll in the next grade.
                </p>
                <div className="grid gap-2 text-sm">
                  {[
                    "Ceremony record + honours stamped on the stage register",
                    "KGC stage certificate (KGC-2026-0001) — says explicitly the learner remains on the roll",
                    "The promotion board moves them up afterwards — rollovers auto-stamp completions",
                    "No exit stamp, no alumni row — the journey continues here",
                  ].map((t) => (
                    <div key={t} className="flex items-start gap-2"><CheckCircle2 className="size-4 text-rose-500 shrink-0 mt-0.5" /><span>{t}</span></div>
                  ))}
                </div>
                <div className="flex items-center justify-between rounded-lg border px-3 py-2.5 bg-muted/40">
                  <div className="text-sm"><span className="font-bold text-lg">{cs.stageThisYear}</span> <span className="text-muted-foreground">recorded {center.academicYear?.name ?? "this year"}</span></div>
                  <Button size="sm" className="gap-1.5" onClick={() => setTab("stage")}>Open stage desk <ArrowRight className="size-3.5" /></Button>
                </div>
              </CardContent>
            </Card>

            {/* Door 2 */}
            <Card className="border-teal-200 dark:border-teal-900 overflow-hidden">
              <div className="bg-teal-50 dark:bg-teal-950/60 px-5 py-4 border-b border-teal-100 dark:border-teal-900">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-teal-700 dark:text-teal-300 font-semibold text-sm"><DoorOpen className="size-4" /> DOOR 2 — TERMINAL GRADUATION</div>
                    <div className="text-2xl font-bold mt-1">The learner completes and <span className="text-teal-600 dark:text-teal-400">leaves</span></div>
                  </div>
                  <GraduationCap className="size-8 text-teal-300 dark:text-teal-800 shrink-0" aria-hidden />
                </div>
              </div>
              <CardContent className="p-5 space-y-4">
                <p className="text-sm text-muted-foreground leading-relaxed">
                  The ladder top — <b>JHS 3 BECE</b> candidates, <b>SHS 3 WASSCE</b> candidates, or <b>your school&apos;s own top grade</b> (a KG-only school&apos;s KG 2, a primary-only school&apos;s B 6). The learner exits the roll with a <b>GRD graduation certificate</b> and joins the alumni register.
                </p>
                <div className="grid gap-2 text-sm">
                  {[
                    "Exit pathway stamped — BECE, WASSCE, school completion or other exit",
                    "GRD graduation certificate (GRD-2026-0001) — admits them to the rank of alumnus/alumna",
                    "Fee clearance first: arrears are surfaced and must be consciously waived",
                    "Alumni register row — destination school, alumni contact, association membership",
                  ].map((t) => (
                    <div key={t} className="flex items-start gap-2"><CheckCircle2 className="size-4 text-teal-500 shrink-0 mt-0.5" /><span>{t}</span></div>
                  ))}
                </div>
                <div className="flex items-center justify-between rounded-lg border px-3 py-2.5 bg-muted/40">
                  <div className="text-sm"><span className="font-bold text-lg">{cs.finalistsCount}</span> <span className="text-muted-foreground">finalists on the list</span></div>
                  <Button size="sm" className="gap-1.5" onClick={() => setTab("terminal")}>Open graduation desk <ArrowRight className="size-3.5" /></Button>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Exit pathways — how Door 2 learners left</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {center.pathways.map((p) => (
                <div key={p.value} className="rounded-lg border p-3">
                  <Badge variant="outline" className={PATHWAY_TONE[p.value]}>{p.value}</Badge>
                  <div className="text-sm font-medium mt-1.5">{p.label}</div>
                  <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{p.blurb}</div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ══════════ DOOR 1 — STAGE CEREMONIES ══════════ */}
        <TabsContent value="stage" className="space-y-4">
          {!center.stage.classes.length ? (
            <Card><CardContent className="py-10"><EmptyState icon={<PartyPopper className="size-5" />} title="No stage-boundary class yet" hint="Stage ceremonies celebrate KG 2 and Basic 6 (also PYP 5 / MYP 5) learners crossing into the next stage of your school. Create those classes in Classes & Timetable — the desk lights up automatically." /></CardContent></Card>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Card className={stageClassId === "all" ? "border-primary" : ""}>
                  <button className="text-left w-full p-4" onClick={() => { setStageClassId("all"); setStagePicked(new Set()); }}>
                    <div className="flex items-center gap-2 text-sm font-semibold"><Building2 className="size-4 text-muted-foreground" /> All stage classes</div>
                    <div className="text-2xl font-bold mt-1">{center.stage.roster.length}</div>
                    <div className="text-xs text-muted-foreground">learners crossing a stage boundary</div>
                  </button>
                </Card>
                {center.stage.classes.map((c) => (
                  <Card key={c.id} className={stageClassId === c.id ? "border-primary" : ""}>
                    <button className="text-left w-full p-4" onClick={() => { setStageClassId(c.id); setStagePicked(new Set()); setCeremonyName((v) => v || `${c.ceremonyHint} ${new Date().getUTCFullYear()}`); }}>
                      <div className="flex items-center gap-2 text-sm font-semibold truncate"><Sparkles className="size-4 text-rose-500" /> {c.name}</div>
                      <div className="text-xs text-muted-foreground">{c.boundary}</div>
                      <div className="text-2xl font-bold mt-1">{c.roll}</div>
                      <div className="text-xs text-muted-foreground">{c.recorded} of {c.roll} already recorded{c.nextGrade ? ` · heading to ${c.nextGrade}` : ""}</div>
                    </button>
                  </Card>
                ))}
              </div>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex flex-wrap items-center gap-2">
                    Ceremony details
                    <span className="text-xs font-normal text-muted-foreground">these are stamped on the stage register and every KGC certificate issued today</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1.5">
                    <Label>Ceremony name</Label>
                    <Input value={ceremonyName} onChange={(e) => setCeremonyName(e.target.value)} placeholder="9th KG Graduation & Prize-Giving" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Ceremony date</Label>
                    <DateField value={ceremonyDate} onChange={setCeremonyDate} aria-label="Ceremony date" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Honors (optional)</Label>
                    <Select value={stageHonors} onValueChange={setStageHonors}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{STAGE_HONOR_OPTIONS.map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Notes (optional)</Label>
                    <Input value={stageNotes} onChange={(e) => setStageNotes(e.target.value)} placeholder="Theme, guest speaker, gifts…" />
                  </div>
                  <label className="flex items-center justify-between gap-3 rounded-lg border p-3 sm:col-span-2 lg:col-span-4 cursor-pointer">
                    <div>
                      <div className="text-sm font-medium flex items-center gap-1.5"><ScrollText className="size-4 text-rose-600" /> Mint KGC stage certificates</div>
                      <div className="text-xs text-muted-foreground">Each recorded learner gets a serial-numbered Stage Completion Certificate (KGC-{new Date().getUTCFullYear()}-####) ready to print.</div>
                    </div>
                    <Switch checked={withCert} onCheckedChange={setWithCert} aria-label="Mint stage certificates" />
                  </label>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between">
                  <CardTitle className="text-base">Stage roll · {stageRoster.length} learner{stageRoster.length === 1 ? "" : "s"}</CardTitle>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                    <Checkbox
                      checked={stageRoster.length > 0 && stageRoster.filter((r) => !r.recorded).every((r) => stagePicked.has(r.studentId))}
                      disabled={!stageRoster.filter((r) => !r.recorded).length}
                      onCheckedChange={(v) => setPicked(v as boolean, stageRoster.filter((r) => !r.recorded).map((r) => r.studentId), setStagePicked)}
                    />
                    Select all unrecorded
                  </label>
                </CardHeader>
                <CardContent className="p-0">
                  {stageRoster.length ? (
                    <div className="max-h-[420px] overflow-y-auto nice-scroll">
                      <Table>
                        <TableHeader className="sticky top-0 bg-background z-10">
                          <TableRow>
                            <TableHead className="w-8"></TableHead>
                            <TableHead>Learner</TableHead>
                            <TableHead className="hidden sm:table-cell">Class</TableHead>
                            <TableHead>Ceremony status</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {stageRoster.map((r) => (
                            <TableRow key={r.studentId} className={stagePicked.has(r.studentId) ? "bg-primary/5" : ""}>
                              <TableCell>
                                <Checkbox
                                  checked={stagePicked.has(r.studentId)}
                                  disabled={r.recorded}
                                  onCheckedChange={(v) => togglePick(r.studentId, v as boolean, setStagePicked)}
                                  aria-label={`Select ${r.name}`}
                                />
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <Avatar className="size-8">
                                    {r.photoUrl ? <img src={r.photoUrl} alt={r.name} className="size-8 rounded-full object-cover" /> : <AvatarFallback style={{ background: avatarColor(r.name) }} className="text-white text-[11px]">{initials(r.name)}</AvatarFallback>}
                                  </Avatar>
                                  <div className="min-w-0">
                                    <div className="font-medium truncate">{r.name}</div>
                                    <div className="text-xs text-muted-foreground">{r.index}{r.rollNo != null ? ` · roll ${r.rollNo}` : ""}</div>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="hidden sm:table-cell text-sm">{r.classroomName}</TableCell>
                              <TableCell>
                                {r.recorded ? (
                                  <div>
                                    <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-900 gap-1">
                                      <CheckCircle2 className="size-3" /> Recorded
                                    </Badge>
                                    <div className="text-xs text-muted-foreground mt-1">
                                      {r.record?.ceremonyDate ? fmtDate(r.record.ceremonyDate) : ""}{r.record?.certificateSerial ? ` · ${r.record.certificateSerial}` : " · no certificate yet"}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-xs text-muted-foreground">— waiting for the ceremony</span>
                                )}
                              </TableCell>
                              <TableCell className="text-right">
                                {r.recorded && r.record && canManage && (
                                  <div className="flex items-center justify-end gap-0.5">
                                    {r.record.certificateSerial ? (
                                      <Button size="icon" variant="ghost" className="size-8" title="Print KGC certificate" onClick={() => setPrintStage(center.stage.completions.find((c) => c.id === r.record!.id) ?? null)} disabled={!center.stage.completions.find((c) => c.id === r.record!.id)}>
                                        <Printer className="size-3.5" />
                                      </Button>
                                    ) : null}
                                    <Button size="icon" variant="ghost" className="size-8" title="Edit ceremony details / mint certificate" onClick={() => setEnriching({ ...r.record!, studentName: r.name })}>
                                      <Pencil className="size-3.5" />
                                    </Button>
                                    <Button size="icon" variant="ghost" className="size-8 text-red-600" title="Revert this record" onClick={() => setRevertingStage({ ...r.record!, studentName: r.name })}>
                                      <Undo2 className="size-3.5" />
                                    </Button>
                                  </div>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  ) : (
                    <div className="py-10"><EmptyState icon={<PartyPopper className="size-5" />} title="No learners at this boundary" hint="The stage roll fills from ACTIVE learners sitting in KG 2 / Basic 6 (or PYP 5 / MYP 5) classes." /></div>
                  )}
                </CardContent>
                {stagePicked.size > 0 && canManage && (
                  <div className="border-t p-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm text-muted-foreground">{stagePicked.size} learner{stagePicked.size === 1 ? "" : "s"} selected — they receive the ceremony record{withCert ? " + KGC stage certificate" : ""} and <b>stay on the roll</b>.</div>
                    <Button className="gap-1.5" onClick={() => setStageConfirm(true)} disabled={busy}>
                      <PartyPopper className="size-4" /> Record {stagePicked.size} completion{stagePicked.size === 1 ? "" : "s"}
                    </Button>
                  </div>
                )}
              </Card>

              {center.stage.completions.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2"><Sparkles className="size-4 text-rose-500" /> Stage register · {center.academicYear?.name ?? "this year"}</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="max-h-80 overflow-y-auto nice-scroll">
                      <Table>
                        <TableHeader className="sticky top-0 bg-background z-10">
                          <TableRow>
                            <TableHead>Learner</TableHead>
                            <TableHead className="hidden sm:table-cell">Crossing</TableHead>
                            <TableHead className="hidden md:table-cell">Ceremony</TableHead>
                            <TableHead>Certificate</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {center.stage.completions.map((c) => (
                            <TableRow key={c.id}>
                              <TableCell>
                                <div className="font-medium truncate">{c.name}</div>
                                <div className="text-xs text-muted-foreground">{c.completedFromName} → {c.nextGradeLevel ?? "next stage"}</div>
                              </TableCell>
                              <TableCell className="hidden sm:table-cell text-sm">{c.boundaryLabel}</TableCell>
                              <TableCell className="hidden md:table-cell text-sm">
                                {c.ceremonyName ?? <span className="text-muted-foreground">recorded via rollover</span>}
                                {c.honors && c.honors !== "None" ? <div className="text-xs text-amber-600 flex items-center gap-1 mt-0.5"><Award className="size-3" /> {c.honors}</div> : null}
                              </TableCell>
                              <TableCell>{c.certificateSerial ? <span className="font-mono text-xs">{c.certificateSerial}</span> : <span className="text-xs text-muted-foreground">—</span>}</TableCell>
                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-0.5">
                                  <Button size="icon" variant="ghost" className="size-8" title="Print KGC certificate" onClick={() => setPrintStage(c)} disabled={!c.certificateSerial}>
                                    <Printer className="size-3.5" />
                                  </Button>
                                  {canManage && (
                                    <>
                                      <Button size="icon" variant="ghost" className="size-8" title="Edit ceremony details" onClick={() => setEnriching({ id: c.id, ceremonyName: c.ceremonyName, ceremonyDate: c.ceremonyDate, honors: c.honors, certificateSerial: c.certificateSerial, boundaryLabel: c.boundaryLabel, notes: c.notes, studentName: c.name })}>
                                        <Pencil className="size-3.5" />
                                      </Button>
                                      <Button size="icon" variant="ghost" className="size-8 text-red-600" title="Revert this record" onClick={() => setRevertingStage({ id: c.id, ceremonyName: c.ceremonyName, ceremonyDate: c.ceremonyDate, honors: c.honors, certificateSerial: c.certificateSerial, boundaryLabel: c.boundaryLabel, notes: c.notes, studentName: c.name })}>
                                        <Undo2 className="size-3.5" />
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardContent className="p-4 text-sm text-muted-foreground leading-relaxed flex gap-2">
                  <ArrowRight className="size-4 shrink-0 mt-0.5 text-rose-500" />
                  <span>
                    <b className="text-foreground">After the ceremony:</b> move the class up from <b className="text-foreground">Results → Promotion board</b>. The rollover stamps stage completions automatically for any learner it moves across a boundary — so the register fills even if the ceremony is recorded later.
                  </span>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* ══════════ DOOR 2 — TERMINAL GRADUATION ══════════ */}
        <TabsContent value="terminal" className="space-y-4">
          {!center.terminal.classes.length ? (
            <Card><CardContent className="py-10"><EmptyState icon={<DoorOpen className="size-5" />} title="No ladder-top class yet" hint="Terminal graduation needs the top grade of your ladder — JHS 3 (B9) for BECE schools, KG 2 for a KG-only school, Basic 6 for a primary-only school. Create it in Classes & Timetable." /></CardContent></Card>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Card className={termClassId === "all" ? "border-primary" : ""}>
                  <button className="text-left w-full p-4" onClick={() => { setTermClassId("all"); setTermPicked(new Set()); }}>
                    <div className="flex items-center gap-2 text-sm font-semibold"><Building2 className="size-4 text-muted-foreground" /> All finalist classes</div>
                    <div className="text-2xl font-bold mt-1">{center.terminal.finalists.length}</div>
                    <div className="text-xs text-muted-foreground">final-year learners leaving the school</div>
                  </button>
                </Card>
                {center.terminal.classes.map((c) => (
                  <Card key={c.id} className={termClassId === c.id ? "border-primary" : ""}>
                    <button
                      className="text-left w-full p-4"
                      onClick={() => {
                        setTermClassId(c.id); setTermPicked(new Set());
                        setPathway(c.pathwaySuggestion);
                        setTermCeremony((v) => v || `${c.isLadderTop ? "Graduation & Prize-Giving Day" : "Send-off Ceremony"} ${new Date().getUTCFullYear()}`);
                      }}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold truncate"><GraduationCap className="size-4 text-teal-500" /> {c.name}</div>
                      <div className="mt-1">
                        <Badge variant="outline" className={c.isLadderTop ? "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950 dark:text-teal-300 dark:border-teal-900" : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-900"}>
                          {c.isLadderTop ? "ladder top — BECE/WASSCE exit" : "your school's top — completion exit"}
                        </Badge>
                      </div>
                      <div className="text-2xl font-bold mt-1">{c.roll}</div>
                      <div className="text-xs text-muted-foreground">{c.withArrears ? `${c.withArrears} with fee arrears` : "all cleared"}</div>
                    </button>
                  </Card>
                ))}
              </div>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex flex-wrap items-center gap-2">
                    Graduation & exit details
                    <span className="text-xs font-normal text-muted-foreground">stamped on the alumni register and every GRD certificate issued today</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Exit pathway</Label>
                    <Select value={pathway || "COMPLETION"} onValueChange={setPathway}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {center.pathways.map((p) => <SelectItem key={p.value} value={p.value}>{p.value} — {p.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <div className="text-xs text-muted-foreground">{center.pathways.find((p) => p.value === (pathway || "COMPLETION"))?.blurb}</div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Ceremony name</Label>
                    <Input value={termCeremony} onChange={(e) => setTermCeremony(e.target.value)} placeholder="10th Graduation & Prize-Giving Day" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Honors (optional)</Label>
                    <Select value={termHonors} onValueChange={setTermHonors}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{HONOR_OPTIONS.map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Year batch</Label>
                    <Input type="number" value={gradYear} onChange={(e) => setGradYear(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Exit date</Label>
                    <DateField value={exitDate} onChange={setExitDate} aria-label="Exit date" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Destination school (optional)</Label>
                    <Input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Ghana National SHS — editable per alumnus later" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between">
                  <CardTitle className="text-base">Final-year roll · {finalists.length} learner{finalists.length === 1 ? "" : "s"}</CardTitle>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                    <Checkbox
                      checked={finalists.length > 0 && finalists.every((f) => termPicked.has(f.studentId))}
                      disabled={!finalists.length}
                      onCheckedChange={(v) => setPicked(v as boolean, finalists.map((f) => f.studentId), setTermPicked)}
                    />
                    Select all
                  </label>
                </CardHeader>
                <CardContent className="p-0">
                  {finalists.length ? (
                    <div className="max-h-[420px] overflow-y-auto nice-scroll">
                      <Table>
                        <TableHeader className="sticky top-0 bg-background z-10">
                          <TableRow>
                            <TableHead className="w-8"></TableHead>
                            <TableHead>Learner</TableHead>
                            <TableHead className="hidden sm:table-cell">Class</TableHead>
                            <TableHead>Fee clearance</TableHead>
                            {isExamPathway ? <TableHead className="hidden md:table-cell">{pathway} index no.</TableHead> : null}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {finalists.map((f) => (
                            <TableRow key={f.studentId} className={termPicked.has(f.studentId) ? "bg-primary/5" : ""}>
                              <TableCell>
                                <Checkbox
                                  checked={termPicked.has(f.studentId)}
                                  onCheckedChange={(v) => togglePick(f.studentId, v as boolean, setTermPicked)}
                                  aria-label={`Select ${f.name}`}
                                />
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <Avatar className="size-8">
                                    {f.photoUrl ? <img src={f.photoUrl} alt={f.name} className="size-8 rounded-full object-cover" /> : <AvatarFallback style={{ background: avatarColor(f.name) }} className="text-white text-[11px]">{initials(f.name)}</AvatarFallback>}
                                  </Avatar>
                                  <div className="min-w-0">
                                    <div className="font-medium truncate">{f.name}</div>
                                    <div className="text-xs text-muted-foreground">{f.index}{f.rollNo != null ? ` · roll ${f.rollNo}` : ""}</div>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="hidden sm:table-cell text-sm">{f.classroomName}</TableCell>
                              <TableCell>
                                {f.outstandingCents > 0 ? (
                                  <span className="text-sm font-medium text-red-600 dark:text-red-400">{fmtCedi(f.outstandingCents)} owing</span>
                                ) : (
                                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-900 gap-1"><CheckCircle2 className="size-3" /> Settled</Badge>
                                )}
                              </TableCell>
                              {isExamPathway ? (
                                <TableCell className="hidden md:table-cell">
                                  <Input
                                    className="h-8 text-xs font-mono"
                                    placeholder="e.g. 5051401245"
                                    value={examIndexNos[f.studentId] ?? ""}
                                    onChange={(e) => setExamIndexNos({ ...examIndexNos, [f.studentId]: e.target.value })}
                                    aria-label={`${pathway} index number for ${f.name}`}
                                  />
                                </TableCell>
                              ) : null}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  ) : (
                    <div className="py-10"><EmptyState icon={<GraduationCap className="size-5" />} title="No finalists here" hint="The graduation list fills from ACTIVE learners sitting in the top grade of your ladder." /></div>
                  )}
                </CardContent>
                {termPicked.size > 0 && canManage && (
                  <div className="border-t p-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm text-muted-foreground">
                      {termPicked.size} learner{termPicked.size === 1 ? "" : "s"} selected — they <b>leave the roll</b>, receive a GRD certificate and join the alumni register
                      {pickedDebtors.length ? <span className="text-red-600 dark:text-red-400"> · {pickedDebtors.length} with arrears ({fmtCedi(pickedArrearsTotal)})</span> : null}.
                    </div>
                    <Button className="gap-1.5" onClick={() => setTermConfirm(true)} disabled={busy}>
                      <GraduationCap className="size-4" /> Graduate {termPicked.size}
                    </Button>
                  </div>
                )}
              </Card>
            </>
          )}
        </TabsContent>

        {/* ══════════ ALUMNI REGISTER ══════════ */}
        <TabsContent value="register" className="space-y-4">
          {!data ? <LoadingBlock label="Opening the register…" /> : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="size-4 absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input className="pl-8" placeholder="Search name, index, year, certificate…" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
                <Select value={yearF} onValueChange={setYearF}>
                  <SelectTrigger className="w-[130px]"><SelectValue placeholder="Year batch" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All years</SelectItem>
                    {data.stats.byYear.map((y) => <SelectItem key={y.year} value={String(y.year)}>{y.year} ({y.count})</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={contactF} onValueChange={setContactF}>
                  <SelectTrigger className="w-[150px]"><SelectValue placeholder="Contact" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Any contact</SelectItem>
                    {data.contactStatuses.map((c) => <SelectItem key={c} value={c}>{c.replace("_", " ")}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <Card>
                <CardContent className="p-0">
                  {alumniFiltered.filter((a) => !q.trim() || `${a.name} ${a.index} ${a.graduationYear} ${a.graduatedFromName} ${a.destinationSchool ?? ""} ${a.certificateSerial ?? ""} ${a.alumniPhone ?? ""}`.toLowerCase().includes(q.toLowerCase())).length ? (
                    <div className="max-h-[600px] overflow-y-auto nice-scroll">
                      <Table>
                        <TableHeader className="sticky top-0 bg-background z-10">
                          <TableRow>
                            <TableHead>Alumnus</TableHead>
                            <TableHead className="hidden sm:table-cell">Batch</TableHead>
                            <TableHead className="hidden md:table-cell">Exited</TableHead>
                            <TableHead className="hidden lg:table-cell">After school</TableHead>
                            <TableHead>Contact</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {alumniFiltered
                            .filter((a) => !q.trim() || `${a.name} ${a.index} ${a.graduationYear} ${a.graduatedFromName} ${a.destinationSchool ?? ""} ${a.certificateSerial ?? ""} ${a.alumniPhone ?? ""}`.toLowerCase().includes(q.toLowerCase()))
                            .map((a) => (
                            <TableRow key={a.id}>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <Avatar className="size-8">
                                    {a.photoUrl ? <img src={a.photoUrl} alt={a.name} className="size-8 rounded-full object-cover" /> : <AvatarFallback style={{ background: avatarColor(a.name) }} className="text-white text-[11px]">{initials(a.name)}</AvatarFallback>}
                                  </Avatar>
                                  <div className="min-w-0">
                                    <div className="font-medium truncate flex items-center gap-1.5">
                                      {a.name}
                                      {a.associationMember && <Badge variant="outline" className="px-1 py-0 text-[9px] bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950 dark:text-violet-300 dark:border-violet-900">member</Badge>}
                                      {a.honors && a.honors !== "None" && <Award className="size-3 text-amber-500" aria-label={a.honors} />}
                                    </div>
                                    <div className="text-xs text-muted-foreground truncate flex items-center gap-1.5">
                                      {a.index} · {a.certificateSerial ?? "no certificate"}
                                      {a.arrearsCents > 0 && <span className="text-red-600 dark:text-red-400 font-medium">· {fmtCedi(a.arrearsCents)} arrears</span>}
                                    </div>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="hidden sm:table-cell">
                                <Badge variant="secondary">{a.graduationYear}</Badge>
                                {a.exitPathway && a.exitPathway !== "COMPLETION" ? (
                                  <Badge variant="outline" className={`ml-1 ${PATHWAY_TONE[a.exitPathway] ?? ""}`}>{a.exitPathway}</Badge>
                                ) : null}
                                {a.examIndexNo ? <div className="text-[10px] text-muted-foreground font-mono mt-1">{a.examIndexNo}</div> : null}
                              </TableCell>
                              <TableCell className="hidden md:table-cell text-sm">{a.graduatedFromName}</TableCell>
                              <TableCell className="hidden lg:table-cell text-sm text-muted-foreground truncate max-w-[180px]">{a.destinationSchool ?? "—"}</TableCell>
                              <TableCell>
                                <Badge variant="outline" className={CONTACT_TONE[a.contactStatus] ?? ""}>{a.contactStatus.replace("_", " ")}</Badge>
                                <div className="text-xs text-muted-foreground mt-1">{a.smsTarget ?? "no phone"}</div>
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-0.5">
                                  {canSms && a.smsTarget && (
                                    <Button size="icon" variant="ghost" className="size-8" title="Message alumnus" onClick={() => { setSmsFor(a); setSmsBody(`Dear ${a.name}, greetings from ${data.school.name}. `); }}>
                                      <MessageSquareText className="size-3.5" />
                                    </Button>
                                  )}
                                  <Button size="icon" variant="ghost" className="size-8" title="Print certificate" onClick={() => setPrintFor(a)} disabled={!a.certificateSerial}>
                                    <Printer className="size-3.5" />
                                  </Button>
                                  {canManage && (
                                    <>
                                      <Button size="icon" variant="ghost" className="size-8" title="Edit contact & engagement" onClick={() => { setEditing(a); setForm({ alumniPhone: a.alumniPhone, alumniEmail: a.alumniEmail, alumniAddress: a.alumniAddress, destinationSchool: a.destinationSchool, destinationNote: a.destinationNote, contactStatus: a.contactStatus, associationMember: a.associationMember, mentorshipOffer: a.mentorshipOffer, notes: a.notes, lastContactAt: a.lastContactAt, honors: a.honors, ceremonyName: a.ceremonyName, exitPathway: a.exitPathway, examIndexNo: a.examIndexNo }); }}>
                                        <Pencil className="size-3.5" />
                                      </Button>
                                      <Button size="icon" variant="ghost" className="size-8 text-red-600" title="Revert graduation (back on roll)" onClick={() => setReverting(a)}>
                                        <Undo2 className="size-3.5" />
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  ) : (
                    <div className="py-10">
                      <EmptyState
                        icon={<Users className="size-5" />}
                        title={data.stats.total ? "No alumni match" : "The register is waiting"}
                        hint={data.stats.total ? "Loosen the search or filters." : "Graduate your first batch from the graduation desk — they land here automatically with their certificate serial."}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* ══════════ CERTIFICATES ══════════ */}
        <TabsContent value="certs" className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <PartyPopper className="size-4 text-rose-500" /> Stage completion certificates
                <Badge variant="outline" className="font-mono text-[10px]">KGC-YYYY-####</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground leading-relaxed mb-4">
                Minted at stage ceremonies — KG 2 → Basic 1, Basic 6 → JHS 1… The sheet says explicitly that the learner remains on the roll: it is a milestone certificate, not a school-leaving one.
              </p>
              {center.stage.completions.filter((c) => c.certificateSerial).length ? (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {center.stage.completions.filter((c) => c.certificateSerial).slice(0, 24).map((c) => (
                    <button key={c.id} className="flex items-center gap-3 rounded-lg border p-3 text-left hover:bg-muted/50 transition-colors" onClick={() => setPrintStage(c)}>
                      <Award className="size-4 text-rose-500 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{c.name}</div>
                        <div className="text-xs text-muted-foreground font-mono truncate">{c.certificateSerial}</div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <EmptyState icon={<ScrollText className="size-5" />} title="No stage certificates yet" hint="They mint automatically when you record stage completions with certificates on." />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <ScrollText className="size-4 text-amber-600" /> Graduation certificates
                <Badge variant="outline" className="font-mono text-[10px]">GRD-YYYY-####</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground leading-relaxed mb-4">
                Every terminal graduation mints one automatically — the particulars are snapshotted at the ceremony, so the printed sheet stays accurate for decades. The register table&apos;s printer icon does the same.
              </p>
              {data?.stats.total ? (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {data.alumni.filter((a) => a.certificateSerial).slice(0, 24).map((a) => (
                    <button key={a.id} className="flex items-center gap-3 rounded-lg border p-3 text-left hover:bg-muted/50 transition-colors" onClick={() => setPrintFor(a)}>
                      <Award className="size-4 text-amber-500 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{a.name}</div>
                        <div className="text-xs text-muted-foreground font-mono truncate">{a.certificateSerial}</div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <EmptyState icon={<ScrollText className="size-5" />} title="No certificates yet" hint="They mint automatically at every graduation." />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── Door 1: record confirm ── */}
      <AlertDialog open={stageConfirm} onOpenChange={setStageConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Record {stagePicked.size} stage completion{stagePicked.size === 1 ? "" : "s"}?</AlertDialogTitle>
            <AlertDialogDescription>
              Each selected learner gets the ceremony record{withCert ? " and a serial-numbered stage certificate (KGC-####)" : ""} stamped on the stage register. They <b>stay on the active roll</b> — move them up from the promotion board after the ceremony.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not yet</AlertDialogCancel>
            <AlertDialogAction onClick={doRecordStage} disabled={busy}>{busy ? "Recording…" : "Record completions"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Door 1: record result ── */}
      <Dialog open={!!stageResult} onOpenChange={(o) => !o && setStageResult(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto nice-scroll">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><CheckCircle2 className="size-5 text-rose-600" /> {stageResult?.recorded.length ?? 0} stage completion{(stageResult?.recorded.length ?? 0) === 1 ? "" : "s"} recorded</DialogTitle>
            <DialogDescription>The learners remain on the roll — promote them when the year closes{stageResult?.failed.length ? `. ${stageResult.failed.length} could not be recorded` : "."}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-sm">
            {stageResult?.recorded.map((r) => (
              <div key={r.name} className="flex items-center justify-between rounded-lg border px-3 py-2">
                <span className="font-medium">{r.name}</span>
                <span className="font-mono text-xs text-muted-foreground">{r.serial ?? "no certificate"} · {r.boundary}</span>
              </div>
            ))}
            {stageResult?.failed.map((f) => (
              <div key={f.studentId} className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950 px-3 py-2 text-xs">
                <XCircle className="size-3.5 text-red-600 shrink-0 mt-0.5" />
                <span>{f.error}</span>
              </div>
            ))}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setStageResult(null)}>Done</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Door 1: enrich ceremony ── */}
      <Dialog open={!!enriching} onOpenChange={(o) => !o && setEnriching(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{enriching?.studentName} · ceremony details</DialogTitle>
            <DialogDescription>
              Enrich the record with the real ceremony particulars{!enriching?.certificateSerial ? " — saving mints the KGC stage certificate" : ""}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="space-y-1.5"><Label>Ceremony name</Label><Input value={enriching?.ceremonyName ?? ""} onChange={(e) => setEnriching(enriching ? { ...enriching, ceremonyName: e.target.value } : null)} placeholder="9th KG Graduation & Prize-Giving" /></div>
            <div className="space-y-1.5"><Label>Ceremony date</Label><DateField value={enriching?.ceremonyDate ?? null} onChange={(v) => setEnriching(enriching ? { ...enriching, ceremonyDate: v } : null)} aria-label="Ceremony date" /></div>
            <div className="space-y-1.5">
              <Label>Honors</Label>
              <Select value={enriching?.honors ?? "None"} onValueChange={(v) => setEnriching(enriching ? { ...enriching, honors: v } : null)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{STAGE_HONOR_OPTIONS.map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Notes</Label><Input value={enriching?.notes ?? ""} onChange={(e) => setEnriching(enriching ? { ...enriching, notes: e.target.value } : null)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEnriching(null)}>Cancel</Button>
            <Button onClick={doEnrichStage} disabled={busy}>{busy ? "Saving…" : !enriching?.certificateSerial ? "Save & mint certificate" : "Save details"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Door 1: revert confirm ── */}
      <AlertDialog open={!!revertingStage} onOpenChange={(o) => !o && setRevertingStage(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revert this stage record?</AlertDialogTitle>
            <AlertDialogDescription>
              {revertingStage?.studentName}&apos;s ceremony record ({revertingStage?.boundaryLabel}) is removed and certificate {revertingStage?.certificateSerial ?? "—"} is revoked (the serial stays in the audit trail). The learner was never off the roll — nothing else changes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={doRevertStage} disabled={busy}>{busy ? "Reverting…" : "Revert record"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Door 2: graduate confirm ── */}
      <AlertDialog open={termConfirm} onOpenChange={setTermConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Graduate {termPicked.size} learner{termPicked.size === 1 ? "" : "s"}?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>
                  Each selected learner <b>leaves the active roll</b>, receives a serial-numbered graduation certificate ({`GRD-${gradYear || thisYear}-####`}) and joins the alumni register under the <b>{pathway || "COMPLETION"}</b> pathway. Graduations are audited and can be reverted one by one from the register.
                </p>
                {pickedDebtors.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950 p-3 text-xs flex gap-2">
                    <AlertTriangle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <b>{pickedDebtors.length} of the selected finalists owe fees ({fmtCedi(pickedArrearsTotal)}).</b> The desk will ask you to confirm before graduating them — their balances are stamped on their alumni records for the accounts office.
                    </div>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not yet</AlertDialogCancel>
            <AlertDialogAction onClick={doGraduateTerminal} disabled={busy}>{busy ? "Graduating…" : "Graduate them"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Door 2: clearance (arrears) confirm ── */}
      <AlertDialog open={!!clearance} onOpenChange={(o) => !o && setClearance(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2"><AlertTriangle className="size-5 text-amber-600" /> Fee clearance required</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>{clearance?.message}</p>
                <div className="rounded-lg border max-h-48 overflow-y-auto nice-scroll">
                  {clearance?.clearance.map((d) => (
                    <div key={d.studentId} className="flex items-center justify-between px-3 py-2 border-b last:border-0 text-sm">
                      <span>{d.name}</span>
                      <span className="font-medium text-red-600 dark:text-red-400">{fmtCedi(d.outstandingCents)}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs">Professional practice: hold the certificate, settle at the accounts office, or graduate with arrears knowingly — the amount is stamped on the alumni record and follows up in the register.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hold on — settle first</AlertDialogCancel>
            <AlertDialogAction className="bg-amber-600 hover:bg-amber-700" onClick={doGraduateWithArrears} disabled={busy}>
              {busy ? "Graduating…" : "Graduate with arrears"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Door 2: graduation result ── */}
      <Dialog open={!!termResult} onOpenChange={(o) => !o && setTermResult(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto nice-scroll">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><CheckCircle2 className="size-5 text-teal-600" /> {termResult?.graduated.length ?? 0} graduated</DialogTitle>
            <DialogDescription>{termResult?.graduated.length ?? 0} learner{(termResult?.graduated.length ?? 0) === 1 ? "" : "s"} joined the alumni register{termResult?.failed.length ? `, ${termResult.failed.length} could not be graduated` : ""}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-sm">
            {termResult?.graduated.map((g) => (
              <div key={g.name} className="flex items-center justify-between rounded-lg border px-3 py-2">
                <span className="font-medium">{g.name}</span>
                <span className="font-mono text-xs text-muted-foreground">{g.serial} · {g.year}</span>
              </div>
            ))}
            {termResult?.failed.map((f) => (
              <div key={f.studentId} className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950 px-3 py-2 text-xs">
                <XCircle className="size-3.5 text-red-600 shrink-0 mt-0.5" />
                <span>{f.error}</span>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setTermResult(null); setTab("register"); }}>Open the register</Button>
            <Button onClick={() => setTermResult(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── edit engagement (register) ── */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto nice-scroll">
          <DialogHeader>
            <DialogTitle>{editing?.name} · engagement details</DialogTitle>
            <DialogDescription>The graduation snapshot never changes — this block keeps the school in touch after the ceremony.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label>Alumni phone</Label><Input value={form.alumniPhone ?? ""} onChange={(e) => setForm({ ...form, alumniPhone: e.target.value })} placeholder="0244 123 456" /></div>
            <div className="space-y-1.5"><Label>Alumni email</Label><Input value={form.alumniEmail ?? ""} onChange={(e) => setForm({ ...form, alumniEmail: e.target.value })} placeholder="kwame@gmail.com" /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label>Alumni address</Label><Input value={form.alumniAddress ?? ""} onChange={(e) => setForm({ ...form, alumniAddress: e.target.value })} placeholder="Where the graduate lives now" /></div>
            <div className="space-y-1.5"><Label>Destination school</Label><Input value={form.destinationSchool ?? ""} onChange={(e) => setForm({ ...form, destinationSchool: e.target.value })} placeholder="Ghana National SHS" /></div>
            <div className="space-y-1.5"><Label>Destination note</Label><Input value={form.destinationNote ?? ""} onChange={(e) => setForm({ ...form, destinationNote: e.target.value })} placeholder="General Science, boarding" /></div>
            <div className="space-y-1.5"><Label>Contact status</Label>
              <Select value={form.contactStatus ?? "REACHABLE"} onValueChange={(v) => setForm({ ...form, contactStatus: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{data?.contactStatuses.map((c) => <SelectItem key={c} value={c}>{c.replace("_", " ")}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Last contact</Label><DateField value={form.lastContactAt ?? null} onChange={(v) => setForm({ ...form, lastContactAt: v })} aria-label="Last contact date" /></div>
            <div className="space-y-1.5"><Label>Honors</Label>
              <Select value={form.honors ?? "None"} onValueChange={(v) => setForm({ ...form, honors: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{HONOR_OPTIONS.map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Ceremony name</Label><Input value={form.ceremonyName ?? ""} onChange={(e) => setForm({ ...form, ceremonyName: e.target.value })} /></div>
            <div className="space-y-1.5">
              <Label>Exit pathway</Label>
              <Select value={form.exitPathway ?? "COMPLETION"} onValueChange={(v) => setForm({ ...form, exitPathway: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{(center?.pathways ?? [{ value: "COMPLETION", label: "School completion" }, { value: "BECE", label: "BECE candidate" }, { value: "WASSCE", label: "WASSCE candidate" }, { value: "OTHER", label: "Other exit" }]).map((p) => <SelectItem key={p.value} value={p.value}>{p.value}</SelectItem>)}</SelectContent>
              </Select>
              <div className="text-xs text-muted-foreground">Correctable when a pathway was stamped wrong — the audit trail keeps the change.</div>
            </div>
            <div className="space-y-1.5"><Label>Exam index number</Label><Input className="font-mono" value={form.examIndexNo ?? ""} onChange={(e) => setForm({ ...form, examIndexNo: e.target.value })} placeholder="WAEC index, e.g. 5051401245" /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label>Mentorship offer</Label><Input value={form.mentorshipOffer ?? ""} onChange={(e) => setForm({ ...form, mentorshipOffer: e.target.value })} placeholder="Career talks for B8-B9 · sponsors the debate club" /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label>Notes</Label><Input value={form.notes ?? ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            <label className="flex items-center justify-between gap-3 rounded-lg border p-3 sm:col-span-2 cursor-pointer">
              <div>
                <div className="text-sm font-medium flex items-center gap-1.5"><HeartHandshake className="size-4 text-violet-600" /> Old-students association member</div>
                <div className="text-xs text-muted-foreground">Dues, homecoming invites and association broadcasts reach them.</div>
              </div>
              <Switch checked={!!form.associationMember} onCheckedChange={(v) => setForm({ ...form, associationMember: v })} />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={saveEdit} disabled={busy}>{busy ? "Saving…" : "Save details"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── SMS ── */}
      <Dialog open={!!smsFor} onOpenChange={(o) => !o && setSmsFor(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><MessageSquareText className="size-4" /> Message {smsFor?.name}</DialogTitle>
            <DialogDescription>Goes to {smsFor?.smsTarget} — the alumni phone, falling back to the guardian phone on file.</DialogDescription>
          </DialogHeader>
          <textarea className="min-h-[110px] w-full rounded-md border bg-transparent px-3 py-2 text-sm" value={smsBody} onChange={(e) => setSmsBody(e.target.value)} placeholder="Your message…" aria-label="SMS message" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setSmsFor(null)}>Cancel</Button>
            <Button onClick={sendSms} disabled={busy || !smsBody.trim()}>{busy ? "Sending…" : "Send SMS"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── revert graduation confirm ── */}
      <AlertDialog open={!!reverting} onOpenChange={(o) => !o && setReverting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revert {reverting?.name}&apos;s graduation?</AlertDialogTitle>
            <AlertDialogDescription>
              They return to the active roll in {reverting?.graduatedFromName}, their alumni record is removed and certificate {reverting?.certificateSerial ?? "—"} is revoked (the serial stays in the audit trail). Use this when a learner was graduated by mistake.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep them graduated</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={doRevert} disabled={busy}>{busy ? "Reverting…" : "Revert graduation"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── GRD certificate print ── */}
      <Dialog open={!!printFor} onOpenChange={(o) => !o && setPrintFor(null)}>
        <DialogContent className="max-w-[820px] max-h-[92vh] overflow-y-auto nice-scroll">
          <DialogHeader className="no-print">
            <DialogTitle>{printFor?.certificateSerial} · Graduation Certificate</DialogTitle>
            <DialogDescription>A4 portrait. The sheet prints exactly as shown — letterhead, particulars and signatory block.</DialogDescription>
          </DialogHeader>
          <div className="print-area">{printFor && data && <GradSheet a={printFor} school={data.school} />}</div>
          <DialogFooter className="no-print">
            <Button variant="outline" onClick={() => setPrintFor(null)}>Close</Button>
            <Button className="gap-1.5" onClick={() => window.print()}><Printer className="size-4" /> Print</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── KGC stage certificate print ── */}
      <Dialog open={!!printStage} onOpenChange={(o) => !o && setPrintStage(null)}>
        <DialogContent className="max-w-[820px] max-h-[92vh] overflow-y-auto nice-scroll">
          <DialogHeader className="no-print">
            <DialogTitle>{printStage?.certificateSerial} · Stage Completion Certificate</DialogTitle>
            <DialogDescription>A4 portrait — the milestone sheet. It states plainly that the learner remains on the roll.</DialogDescription>
          </DialogHeader>
          <div className="print-area">{printStage && <StageSheet c={printStage} school={center.school} />}</div>
          <DialogFooter className="no-print">
            <Button variant="outline" onClick={() => setPrintStage(null)}>Close</Button>
            <Button className="gap-1.5" onClick={() => window.print()}><Printer className="size-4" /> Print</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );

  /* pick helpers (shared by both doors) */
  function setPicked(on: boolean, ids: string[], setter: (s: Set<string>) => void) {
    setter(on ? new Set(ids) : new Set());
  }
  function togglePick(id: string, on: boolean, setter: Dispatch<SetStateAction<Set<string>>>) {
    setter((prev) => {
      const next = new Set(prev);
      if (on) next.add(id); else next.delete(id);
      return next;
    });
  }
}

/* ── the A4 stage completion certificate — the Door 1 sheet ── */
function StageSheet({ c, school }: { c: StageRecord; school: CenterData["school"] }) {
  const hue = school?.logoColor ?? "#0F6B47";
  const issued = c.ceremonyDate
    ? new Date(`${c.ceremonyDate}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    : "—";
  const addressLine = `${school?.town ?? ""}${school?.district ? `, ${school.district}` : ""}${school?.region ? ` · ${school.region} Region` : ""}${school?.phone ? ` · Tel. ${school.phone}` : ""}`;
  const schoolName = school?.name ?? "School";

  return (
    <div className="rounded-lg border bg-white text-[11px] leading-snug text-stone-800 p-6 md:p-8 select-text">
      <div className="flex items-start justify-between gap-4 border-b-2 pb-3" style={{ borderColor: hue }}>
        <div className="flex items-center gap-3">
          <div className="size-12 rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0" style={{ background: hue }}>
            {schoolName.split(" ").map((w) => w[0]).slice(0, 2).join("")}
          </div>
          <div>
            <div className="text-base font-bold tracking-wide" style={{ color: hue }}>{schoolName}</div>
            {school?.motto && <div className="italic text-[10px] text-stone-500">&ldquo;{school.motto}&rdquo;</div>}
            <div className="text-[9px] text-stone-500">{addressLine}</div>
          </div>
        </div>
        <div className="text-right text-[9px] text-stone-500">
          <div className="font-mono text-[10px] font-semibold text-stone-700">{c.certificateSerial}</div>
          <div>Issued {issued}</div>
        </div>
      </div>

      <div className="text-center mt-5 mb-4">
        <div className="text-sm font-bold tracking-[0.25em]" style={{ color: hue }}>STAGE COMPLETION CERTIFICATE</div>
        <div className="text-[9px] text-stone-500 mt-1">This certifies completion of a stage of the school&apos;s programme — the learner continues in the next stage</div>
      </div>

      <div className="text-[11.5px] leading-relaxed text-stone-800 space-y-3 text-justify">
        <p>
          This is to certify that <b>{c.name}</b> (index number <b>{c.index}</b>) has successfully completed the <b>{c.boundaryLabel}</b> stage of the programme of <b>{schoolName}</b>, having completed <b>{c.completedFromName}</b> in the <b>{c.academicYearName}</b> academic year{c.ceremonyName ? <> at the <b>{c.ceremonyName}</b></> : null}.
        </p>
        {c.honors && c.honors !== "None" && <p>The learner completed the stage <b>with {c.honors}</b>.</p>}
        <p>The learner proceeds to <b>{c.nextGradeLevel ?? "the next stage of the programme"}</b> and remains on the roll of this school. This certificate celebrates an internal milestone; it is not a school-leaving certificate.</p>
      </div>

      <table className="w-full my-4 text-[11px]" cellPadding={0}>
        <tbody>
          {([
            ["Full name of learner", c.name],
            ["Index number", c.index],
            ["Class completed", `${c.completedFromName} (${c.completedFromGrade})`],
            ["Stage boundary", c.boundaryLabel],
            ["Academic year", c.academicYearName],
            ["Certificate serial", c.certificateSerial ?? "—"],
          ] as [string, string][]).map(([k, v], i) => (
            <tr key={k} className={i % 2 ? "bg-stone-50" : ""}>
              <td className="py-1.5 pr-3 font-semibold uppercase tracking-wide text-stone-500 w-[38%] align-top">{k}</td>
              <td className="py-1.5 font-medium text-stone-900">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-6 mt-8">
        <div className="text-center">
          <div className="border-t border-dotted border-stone-400 pt-1 text-[10px] font-semibold">Headteacher&apos;s Signature &amp; Date</div>
        </div>
        <div className="text-center">
          <div className="border-t border-dotted border-stone-400 pt-1 text-[10px] font-semibold">Class Teacher&apos;s Signature / School Seal</div>
        </div>
      </div>
    </div>
  );
}

/* ── the A4 graduation certificate — Ghana-format official sheet ── */
function GradSheet({ a, school }: { a: Alumnus; school: AlumniData["school"] }) {
  const hue = school.logoColor ?? "#0F6B47";
  const issued = a.exitDate
    ? new Date(`${a.exitDate}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    : "—";
  const addressLine = `${school.town}${school.district ? `, ${school.district}` : ""} · ${school.region} Region${school.phone ? ` · Tel. ${school.phone}` : ""}`;
  const title = a.gender === "F" ? "ALUMNA" : "ALUMNUS";
  const pathwayLine =
    a.exitPathway === "BECE" ? ", having written the Basic Education Certificate Examination (BECE)" :
    a.exitPathway === "WASSCE" ? ", having written the West African Senior School Certificate Examination (WASSCE)" : "";

  return (
    <div className="rounded-lg border bg-white text-[11px] leading-snug text-stone-800 p-6 md:p-8 select-text">
      <div className="flex items-start justify-between gap-4 border-b-2 pb-3" style={{ borderColor: hue }}>
        <div className="flex items-center gap-3">
          <div className="size-12 rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0" style={{ background: hue }}>
            {school.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
          </div>
          <div>
            <div className="text-base font-bold tracking-wide" style={{ color: hue }}>{school.name}</div>
            {school.motto && <div className="italic text-[10px] text-stone-500">&ldquo;{school.motto}&rdquo;</div>}
            <div className="text-[9px] text-stone-500">{addressLine}</div>
          </div>
        </div>
        <div className="text-right text-[9px] text-stone-500">
          <div className="font-mono text-[10px] font-semibold text-stone-700">{a.certificateSerial}</div>
          <div>Issued {issued}</div>
        </div>
      </div>

      <div className="text-center mt-5 mb-4">
        <div className="text-sm font-bold tracking-[0.25em]" style={{ color: hue }}>GRADUATION CERTIFICATE</div>
        <div className="text-[9px] text-stone-500 mt-1">This certifies successful completion of the course of study of this school</div>
      </div>

      <div className="text-[11.5px] leading-relaxed text-stone-800 space-y-3 text-justify">
        <p>
          This is to certify that <b>{a.name}</b> (index number <b>{a.index}</b>) has successfully completed the course of study of <b>{school.name}</b>, having graduated from <b>{a.graduatedFromName}</b> in the year batch <b>{a.graduationYear}</b>{pathwayLine}
          {a.ceremonyName ? <> at the <b>{a.ceremonyName}</b></> : null} and is hereby admitted to the rank of <b>{title}</b> of this school.
        </p>
        {a.honors && a.honors !== "None" && <p>The graduate completed the course <b>with {a.honors}</b>.</p>}
        {a.examIndexNo && <p>Examination index number: <b>{a.examIndexNo}</b>.</p>}
        {a.destinationSchool && <p>The graduate has proceeded to <b>{a.destinationSchool}</b>{a.destinationNote ? ` (${a.destinationNote})` : ""}.</p>}
        <p>Given under the seal of the school. Any alteration renders this certificate invalid.</p>
      </div>

      <table className="w-full my-4 text-[11px]" cellPadding={0}>
        <tbody>
          {([
            ["Full name of graduate", a.name],
            ["Index number", a.index],
            ["Class graduated from", `${a.graduatedFromName} (${a.graduatedFromGrade})`],
            ["Exit pathway", a.exitPathway === "COMPLETION" ? "School completion" : a.exitPathway],
            ["Year batch", String(a.graduationYear)],
            ["Honors", a.honors && a.honors !== "None" ? a.honors : "—"],
            ["Certificate serial", a.certificateSerial ?? "—"],
          ] as [string, string][]).map(([k, v], i) => (
            <tr key={k} className={i % 2 ? "bg-stone-50" : ""}>
              <td className="py-1.5 pr-3 font-semibold uppercase tracking-wide text-stone-500 w-[38%] align-top">{k}</td>
              <td className="py-1.5 font-medium text-stone-900">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-6 mt-8">
        <div className="text-center">
          <div className="border-t border-dotted border-stone-400 pt-1 text-[10px] font-semibold">Headteacher&apos;s Signature &amp; Date</div>
        </div>
        <div className="text-center">
          <div className="border-t border-dotted border-stone-400 pt-1 text-[10px] font-semibold">Proprietor / School Seal</div>
        </div>
      </div>
    </div>
  );
}
