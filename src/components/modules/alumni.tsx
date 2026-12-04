"use client";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { apiGet, apiPost } from "@/lib/api";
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
  Phone, MapPin, Building2, HeartHandshake, CheckCircle2, XCircle, Sparkles, ScrollText,
} from "lucide-react";

/* ══════════════════════════════════════════════════════════════
   Graduation & Alumni — wave 92. CI3 "old students" parity,
   professionally rebuilt: the graduation desk turns exit-grade
   finalists into alumni with one press (roll flip + serial-numbered
   GRD certificate + register row), the register keeps the
   graduation snapshot forever and grows the engagement block
   (destination SHS, alumni phone, association membership) for
   decades after the ceremony.
   ══════════════════════════════════════════════════════════════ */

type Alumnus = {
  id: string; studentId: string; name: string; index: string; gender: string;
  photoSeed: string | null; photoUrl: string | null;
  graduationYear: number; graduatedFromName: string; graduatedFromGrade: string;
  exitDate: string | null; ceremonyName: string | null; honors: string | null;
  certificateSerial: string | null;
  destinationSchool: string | null; destinationNote: string | null;
  alumniPhone: string | null; alumniEmail: string | null; alumniAddress: string | null;
  contactStatus: string; associationMember: boolean; mentorshipOffer: string | null;
  lastContactAt: string | null; notes: string | null;
  guardianName: string; guardianPhone: string; smsTarget: string | null;
};
type Finalist = {
  studentId: string; name: string; index: string; gender: string; photoSeed: string | null;
  classroomId: string; classroomName: string; gradeLevel: string; rollNo: number | null;
  guardianPhone: string; walletPrepaidCents: number;
};
type Data = {
  school: { name: string; code: string; motto: string | null; region: string; district: string; town: string; logoColor: string | null; establishedYear: number | null; phone: string | null };
  alumni: Alumnus[];
  stats: { total: number; thisYear: number; lostContact: number; members: number; byYear: { year: number; count: number }[] };
  exitClasses: { id: string; name: string; gradeLevel: string; roll: number }[];
  finalists: Finalist[];
  contactStatuses: string[];
};

const HONOR_OPTIONS = ["None", "Distinction", "Credit", "Valedictorian", "Best in Mathematics", "Best in Science", "Best in English", "Sports Personality", "Most Improved"];
const CONTACT_TONE: Record<string, string> = {
  REACHABLE: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-900",
  LOST_CONTACT: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-900",
  DECEASED: "bg-stone-100 text-stone-500 border-stone-200 dark:bg-stone-900 dark:text-stone-400 dark:border-stone-800",
};

export function Alumni() {
  const { session, currentSchoolId, setModule } = useStore();
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState("desk");
  const canManage = canAny(session?.permissions, ["alumni.manage"]);
  const canSms = canAny(session?.permissions, ["sms.send"]);

  // graduation desk state
  const [classId, setClassId] = useState<string>("all");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [ceremonyName, setCeremonyName] = useState("");
  const [honors, setHonors] = useState("None");
  const [gradYear, setGradYear] = useState(String(new Date().getUTCFullYear()));
  const [exitDate, setExitDate] = useState<string | null>(new Date().toISOString().slice(0, 10));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ graduated: { name: string; serial: string | null; year: number }[]; failed: { studentId: string; error: string }[] } | null>(null);

  // register state
  const [q, setQ] = useState("");
  const [yearF, setYearF] = useState("all");
  const [contactF, setContactF] = useState("all");
  const [editing, setEditing] = useState<Alumnus | null>(null);
  const [form, setForm] = useState<Partial<Alumnus>>({});
  const [reverting, setReverting] = useState<Alumnus | null>(null);
  const [smsFor, setSmsFor] = useState<Alumnus | null>(null);
  const [smsBody, setSmsBody] = useState("");

  // certificate print
  const [printFor, setPrintFor] = useState<Alumnus | null>(null);

  const load = () => {
    if (!currentSchoolId) return;
    apiGet<Data>(`/api/school/${currentSchoolId}/ops/alumni`)
      .then((d) => {
        setData(d);
        setGradYear((y) => (d.finalists.length && y === String(new Date().getUTCFullYear()) ? y : y));
      })
      .catch((e) => toast({ title: "Load failed", description: e.message, variant: "destructive" }));
  };
  useEffect(load, [currentSchoolId]);

  const roster = useMemo(
    () => (data?.finalists ?? []).filter((f) => classId === "all" || f.classroomId === classId),
    [data, classId],
  );
  const alumniFiltered = useMemo(() => {
    let out = data?.alumni ?? [];
    if (yearF !== "all") out = out.filter((a) => String(a.graduationYear) === yearF);
    if (contactF !== "all") out = out.filter((a) => a.contactStatus === contactF);
    return out;
  }, [data, yearF, contactF]);

  const doGraduate = async () => {
    if (!currentSchoolId || !picked.size) return;
    setBusy(true);
    try {
      const res = await apiPost<{ graduated: { name: string; serial: string | null; year: number }[]; failed: { studentId: string; error: string }[]; certificateSerial: string | null }>(
        `/api/school/${currentSchoolId}/ops/alumni`,
        {
          action: "graduate",
          studentIds: Array.from(picked),
          ceremonyName: ceremonyName.trim() || null,
          honors: honors === "None" ? null : honors,
          graduationYear: parseInt(gradYear, 10) || undefined,
          exitDate,
        },
      );
      setResult({ graduated: res.graduated, failed: res.failed });
      setPicked(new Set());
      load();
    } catch (e: any) {
      toast({ title: "Graduation failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
      setConfirmOpen(false);
    }
  };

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

  if (!data) return <LoadingBlock label="Opening the graduation desk…" />;
  const st = data.stats;
  const allPicked = roster.length > 0 && roster.every((f) => picked.has(f.studentId));

  return (
    <div>
      <ModuleHeader
        title="Graduation & Alumni"
        description="Send final-year learners off with a serial-numbered certificate, keep the graduation snapshot forever and stay in touch — the old-students register, reborn."
        actions={
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setTab("desk")}>
            <GraduationCap className="size-4" /> {st.total ? `${roster.length} on the graduation list` : "Graduation desk"}
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4">
        <StatCard icon={<Users className="size-4" />} label="Alumni on register" value={st.total.toLocaleString()} sub={`${data.exitClasses.reduce((n, c) => n + c.roll, 0)} finalists waiting`} />
        <StatCard icon={<GraduationCap className="size-4" />} label="Graduated this year" value={st.thisYear.toLocaleString()} tone="primary" sub={`year batch ${new Date().getUTCFullYear()}`} />
        <StatCard icon={<Phone className="size-4" />} label="Lost contact" value={st.lostContact.toLocaleString()} tone={st.lostContact ? "gold" : "default"} sub="update their phone when they call" />
        <StatCard icon={<HeartHandshake className="size-4" />} label="Association members" value={st.members.toLocaleString()} sub="old-students association" />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="desk" className="gap-1.5"><GraduationCap className="size-3.5" /> Graduation desk</TabsTrigger>
          <TabsTrigger value="register" className="gap-1.5"><Users className="size-3.5" /> Alumni register</TabsTrigger>
          <TabsTrigger value="certs" className="gap-1.5"><ScrollText className="size-3.5" /> Certificates</TabsTrigger>
        </TabsList>

        {/* ── graduation desk ── */}
        <TabsContent value="desk" className="space-y-4">
          {!canManage ? (
            <Card><CardContent className="py-10"><EmptyState icon={<GraduationCap className="size-5" />} title="Graduating is restricted" hint="You need the alumni.manage permission to graduate finalists. The register stays open for viewing." /></CardContent></Card>
          ) : !data.exitClasses.length ? (
            <Card><CardContent className="py-10"><EmptyState icon={<Building2 className="size-5" />} title="No exit-grade class yet" hint="Create the final class of your ladder (e.g. JHS 3 / B9, or KG2 for pre-school graduation) in Classes & Timetable — the desk lights up automatically." /></CardContent></Card>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Card className={classId === "all" ? "border-primary" : ""}>
                  <button className="text-left w-full p-4" onClick={() => { setClassId("all"); setPicked(new Set()); }}>
                    <div className="flex items-center gap-2 text-sm font-semibold"><Building2 className="size-4 text-muted-foreground" /> All exit classes</div>
                    <div className="text-2xl font-bold mt-1">{roster.length}</div>
                    <div className="text-xs text-muted-foreground">final-year learners on the graduation list</div>
                  </button>
                </Card>
                {data.exitClasses.map((c) => (
                  <Card key={c.id} className={classId === c.id ? "border-primary" : ""}>
                    <button className="text-left w-full p-4" onClick={() => { setClassId(c.id); setPicked(new Set()); }}>
                      <div className="flex items-center gap-2 text-sm font-semibold truncate"><Sparkles className="size-4 text-amber-500" /> {c.name}</div>
                      <div className="text-2xl font-bold mt-1">{c.roll}</div>
                      <div className="text-xs text-muted-foreground">exit grade {c.gradeLevel}</div>
                    </button>
                  </Card>
                ))}
              </div>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex flex-wrap items-center gap-2">
                    Ceremony details
                    <span className="text-xs font-normal text-muted-foreground">these are stamped on every certificate issued today</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1.5">
                    <Label>Ceremony name</Label>
                    <Input value={ceremonyName} onChange={(e) => setCeremonyName(e.target.value)} placeholder="10th Graduation & Prize-Giving Day" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Honors (optional)</Label>
                    <Select value={honors} onValueChange={setHonors}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {HONOR_OPTIONS.map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}
                      </SelectContent>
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
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between">
                  <CardTitle className="text-base">Final-year roll · {roster.length} learner{roster.length === 1 ? "" : "s"}</CardTitle>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                    <Checkbox
                      checked={allPicked}
                      disabled={!roster.length}
                      onCheckedChange={(v) => setPicked(v ? new Set(roster.map((f) => f.studentId)) : new Set())}
                    />
                    Select all
                  </label>
                </CardHeader>
                <CardContent className="p-0">
                  {roster.length ? (
                    <div className="max-h-[420px] overflow-y-auto nice-scroll">
                      <Table>
                        <TableHeader className="sticky top-0 bg-background z-10">
                          <TableRow>
                            <TableHead className="w-8"></TableHead>
                            <TableHead>Learner</TableHead>
                            <TableHead className="hidden sm:table-cell">Class</TableHead>
                            <TableHead className="hidden md:table-cell">Wallet</TableHead>
                            <TableHead className="hidden lg:table-cell">Guardian phone</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {roster.map((f) => (
                            <TableRow key={f.studentId} className={picked.has(f.studentId) ? "bg-primary/5" : ""}>
                              <TableCell>
                                <Checkbox
                                  checked={picked.has(f.studentId)}
                                  onCheckedChange={(v) => {
                                    const next = new Set(picked);
                                    if (v) next.add(f.studentId); else next.delete(f.studentId);
                                    setPicked(next);
                                  }}
                                  aria-label={`Select ${f.name}`}
                                />
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <Avatar className="size-8"><AvatarFallback style={{ background: avatarColor(f.name) }} className="text-white text-[11px]">{initials(f.name)}</AvatarFallback></Avatar>
                                  <div className="min-w-0">
                                    <div className="font-medium truncate">{f.name}</div>
                                    <div className="text-xs text-muted-foreground">{f.index}{f.rollNo != null ? ` · roll ${f.rollNo}` : ""}</div>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="hidden sm:table-cell text-sm">{f.classroomName}</TableCell>
                              <TableCell className="hidden md:table-cell text-sm">
                                <span className={f.walletPrepaidCents < 0 ? "text-red-600 font-medium" : "text-muted-foreground"}>{fmtCedi(f.walletPrepaidCents)}</span>
                              </TableCell>
                              <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">{f.guardianPhone}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  ) : (
                    <div className="py-10"><EmptyState icon={<GraduationCap className="size-5" />} title="No finalists here" hint="The graduation list fills from ACTIVE learners sitting in the exit grade of your ladder." /></div>
                  )}
                </CardContent>
                {picked.size > 0 && (
                  <div className="border-t p-3 flex items-center justify-between gap-3">
                    <div className="text-sm text-muted-foreground">{picked.size} learner{picked.size === 1 ? "" : "s"} selected — they leave the roll, receive a GRD certificate and join the alumni register.</div>
                    <Button className="gap-1.5" onClick={() => setConfirmOpen(true)} disabled={busy}>
                      <GraduationCap className="size-4" /> Graduate {picked.size}
                    </Button>
                  </div>
                )}
              </Card>
            </>
          )}
        </TabsContent>

        {/* ── alumni register ── */}
        <TabsContent value="register" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="size-4 absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input className="pl-8" placeholder="Search name, index, year, certificate…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Select value={yearF} onValueChange={setYearF}>
              <SelectTrigger className="w-[130px]"><SelectValue placeholder="Year batch" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All years</SelectItem>
                {st.byYear.map((y) => <SelectItem key={y.year} value={String(y.year)}>{y.year} ({y.count})</SelectItem>)}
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
                                <div className="text-xs text-muted-foreground truncate">{a.index} · {a.certificateSerial ?? "no certificate"}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell"><Badge variant="secondary">{a.graduationYear}</Badge></TableCell>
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
                                  <Button size="icon" variant="ghost" className="size-8" title="Edit contact & engagement" onClick={() => { setEditing(a); setForm({ alumniPhone: a.alumniPhone, alumniEmail: a.alumniEmail, alumniAddress: a.alumniAddress, destinationSchool: a.destinationSchool, destinationNote: a.destinationNote, contactStatus: a.contactStatus, associationMember: a.associationMember, mentorshipOffer: a.mentorshipOffer, notes: a.notes, lastContactAt: a.lastContactAt, honors: a.honors, ceremonyName: a.ceremonyName }); }}>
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
                    title={st.total ? "No alumni match" : "The register is waiting"}
                    hint={st.total ? "Loosen the search or filters." : "Graduate your first batch from the Graduation desk — they land here automatically with their certificate serial."}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── certificates ── */}
        <TabsContent value="certs" className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <ScrollText className="size-4 text-amber-600" /> Graduation certificates
                <Badge variant="outline" className="font-mono text-[10px]">GRD-YYYY-####</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground leading-relaxed mb-4">
                Every graduation mints a serial-numbered certificate automatically — the particulars are snapshotted at the ceremony, so the printed sheet stays accurate for decades. Print any alumnus&apos;s certificate here; the register table&apos;s printer icon does the same.
              </p>
              {st.total ? (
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

      {/* ── graduate confirm ── */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Graduate {picked.size} learner{picked.size === 1 ? "" : "s"}?</AlertDialogTitle>
            <AlertDialogDescription>
              Each selected learner leaves the active roll, receives a serial-numbered graduation certificate ({`GRD-${gradYear || new Date().getUTCFullYear()}-####`}) and joins the alumni register. Graduations are audited and can be reverted one by one from the register.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not yet</AlertDialogCancel>
            <AlertDialogAction onClick={doGraduate} disabled={busy}>{busy ? "Graduating…" : "Graduate them"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── graduation result ── */}
      <Dialog open={!!result} onOpenChange={(o) => !o && setResult(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto nice-scroll">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><CheckCircle2 className="size-5 text-emerald-600" /> {result?.graduated.length ?? 0} graduated</DialogTitle>
            <DialogDescription>{result?.graduated.length ?? 0} learner{result?.graduated.length === 1 ? "" : "s"} joined the alumni register{result?.failed.length ? `, ${result.failed.length} could not be graduated` : ""}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-sm">
            {result?.graduated.map((g) => (
              <div key={g.name} className="flex items-center justify-between rounded-lg border px-3 py-2">
                <span className="font-medium">{g.name}</span>
                <span className="font-mono text-xs text-muted-foreground">{g.serial} · {g.year}</span>
              </div>
            ))}
            {result?.failed.map((f) => (
              <div key={f.studentId} className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950 px-3 py-2 text-xs">
                <XCircle className="size-3.5 text-red-600 shrink-0 mt-0.5" />
                <span>{f.error}</span>
              </div>
            ))}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setResult(null)}>Done</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── edit engagement ── */}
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
                <SelectContent>{data.contactStatuses.map((c) => <SelectItem key={c} value={c}>{c.replace("_", " ")}</SelectItem>)}</SelectContent>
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

      {/* ── revert confirm ── */}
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

      {/* ── certificate print ── */}
      <Dialog open={!!printFor} onOpenChange={(o) => !o && setPrintFor(null)}>
        <DialogContent className="max-w-[820px] max-h-[92vh] overflow-y-auto nice-scroll">
          <DialogHeader className="no-print">
            <DialogTitle>{printFor?.certificateSerial} · Graduation Certificate</DialogTitle>
            <DialogDescription>A4 portrait. The sheet prints exactly as shown — letterhead, particulars and signatory block.</DialogDescription>
          </DialogHeader>
          <div className="print-area">{printFor && <GradSheet a={printFor} school={data.school} />}</div>
          <DialogFooter className="no-print">
            <Button variant="outline" onClick={() => setPrintFor(null)}>Close</Button>
            <Button className="gap-1.5" onClick={() => window.print()}><Printer className="size-4" /> Print</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ── the A4 graduation certificate — Ghana-format official sheet ── */
function GradSheet({ a, school }: { a: Alumnus; school: Data["school"] }) {
  const hue = school.logoColor ?? "#0F6B47";
  const issued = a.exitDate
    ? new Date(`${a.exitDate}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    : "—";
  const addressLine = `${school.town}${school.district ? `, ${school.district}` : ""} · ${school.region} Region${school.phone ? ` · Tel. ${school.phone}` : ""}`;
  const title = a.gender === "F" ? "ALUMNA" : "ALUMNUS";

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
          This is to certify that <b>{a.name}</b> (index number <b>{a.index}</b>) has successfully completed the course of study of <b>{school.name}</b>, having graduated from <b>{a.graduatedFromName}</b> in the year batch <b>{a.graduationYear}</b>
          {a.ceremonyName ? <> at the <b>{a.ceremonyName}</b></> : null} and is hereby admitted to the rank of <b>{title}</b> of this school.
        </p>
        {a.honors && a.honors !== "None" && <p>The graduate completed the course <b>with {a.honors}</b>.</p>}
        {a.destinationSchool && <p>The graduate has proceeded to <b>{a.destinationSchool}</b>{a.destinationNote ? ` (${a.destinationNote})` : ""}.</p>}
        <p>Given under the seal of the school. Any alteration renders this certificate invalid.</p>
      </div>

      <table className="w-full my-4 text-[11px]" cellPadding={0}>
        <tbody>
          {([
            ["Full name of graduate", a.name],
            ["Index number", a.index],
            ["Class graduated from", `${a.graduatedFromName} (${a.graduatedFromGrade})`],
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
          <div className="border-t border-dotted border-stone-400 pt-1 text-[10px] font-semibold">Headteacher&apos;s Signature & Date</div>
        </div>
        <div className="text-center">
          <div className="border-t border-dotted border-stone-400 pt-1 text-[10px] font-semibold">Proprietor / School Seal</div>
        </div>
      </div>
    </div>
  );
}
