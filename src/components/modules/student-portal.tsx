"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStore, type NavTarget } from "@/lib/store";
import { apiGet, apiPost } from "@/lib/api";
import { ModuleHeader, LoadingBlock, EmptyState } from "@/components/ui-helpers";
import { fmtCedi, fmtDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/date-field";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { avatarColor } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  Backpack, CalendarDays, BookOpen, GraduationCap, Wallet, Megaphone, Clock, AlertTriangle, CheckCircle2,
  UserRound, Laptop, Send, BookPlus, Hourglass, XCircle, MessageSquare, PenLine, Loader2, HandHeart, Lock,
  Users, Bus, FileText, ScrollText, KeyRound, ChevronLeft, ChevronRight, PartyPopper, CreditCard,
  ExternalLink, Phone, MapPin, Cake,
} from "lucide-react";
import { PortalMessenger } from "@/components/portal-messenger";

type Slot = { day: number; start: number; end: number; subject: string; teacher: string | null };
type Mark = { subject: string; assessment: string; type: string; score: number; max: number };
type ReportCard = {
  id: string; term: string; classroom: string; average: number | null; position: number | null; classSize: number | null;
  conduct: string | null; interest: string | null; attendance: string | null; teacherRemark: string | null; headRemark: string | null;
  promotion: string | null; published: boolean;
  results: { subject: string; isCore: boolean; total: number | null; grade: string | null; remark: string | null }[];
};
// iEduPro parity: learners request books themselves and track the librarian's decision
type BookRequestLite = {
  id: string; book: string; startAt: string; endAt: string; status: string;
  handledAt: string | null; handledByName: string | null; createdAt: string; overdue: boolean;
};
type CatalogueBook = { id: string; title: string; author: string | null; category: string; available: number };
// wave 65 — homework from the teachers' board (portal view)
type HwLite = {
  id: string; title: string; subject: string; classroom: string; instructions: string;
  dueDate: string; overdue: boolean; status: string; maxScore: number; postedBy: string;
  myStatus: string; myNote: string | null; myScore: number | null; myFeedback: string | null;
};
type AttRecord = { date: string; status: string };
type InvoiceLite = {
  id: string; invoiceNo: string; status: string; dueDate: string | null; createdAt: string;
  total: number; discount: number; discountReason: string | null; paid: number; balance: number; term: string | null;
  items: { name: string; amount: number }[];
  receipts: { id: string; receiptNo: string; amount: number; method: string; paidAt: string; receivedByName: string | null; reference: string | null }[];
};
type MaterialLite = { id: string; title: string; subject: string | null; description: string | null; linkUrl: string | null; body: string | null; author: string; createdAt: string };
type SyllabusLite = { subject: string; week: number; strand: string | null; subStrand: string | null; contentStandard: string | null; indicator: string | null; topic: string; completed: boolean };
type TransportLite = {
  route: string; vehicle: string; driver: string; driverPhone: string;
  pickupStop: string | null; dropStop: string | null; farePerTrip: number;
  boardings: { date: string; direction: string; fare: number; paid: number }[];
};
type ProfileLite = {
  name: string; otherNames: string | null; gender: string; dateOfBirth: string | null;
  nyansapoIndex: string; photoUrl: string | null; guardianName: string; guardianPhone: string;
  relationship: string; guardianEmail: string | null; hometown: string | null; previousSchool: string | null;
  bloodGroup: string | null; allergies: string | null; admissionDate: string;
};

const REQ_STATUS: Record<string, { label: string; className: string; icon: React.ReactNode }> = {
  PENDING: { label: "Waiting for librarian", className: "bg-amber-600", icon: <Hourglass className="size-3" /> },
  ISSUED: { label: "Issued", className: "bg-emerald-600", icon: <CheckCircle2 className="size-3" /> },
  REJECTED: { label: "Declined", className: "bg-destructive", icon: <XCircle className="size-3" /> },
};

type StudentData = {
  role: string; school: { name: string; motto: string | null; town: string; region: string } | null;
  year: string | null; term: string | null;
  stats: { activeStudents: number; teachers: number; activeParents: number; presentToday: number };
  calendar: {
    notices: { id: string; title: string; date: string; priority: string; body: string; postedByName: string }[];
    studentBirthdays: { name: string; mmdd: string }[];
    teacherBirthdays: { name: string; mmdd: string }[];
  };
  me: {
    id: string; name: string; nyansapoIndex: string; gender: string;
    classroom: string | null; classroomId: string | null; classTeacher: string | null;
    attendance: { total: number; present: number; late: number; absent: number; rate: number | null; recent: { date: string; status: string }[]; records: AttRecord[] };
    timetable: Slot[];
    subjects: { name: string; code: string | null; isCore: boolean; teachers: string[] }[];
    teachers: { name: string; title: string | null; subjects: string[] }[];
    studyMaterials: MaterialLite[];
    syllabus: SyllabusLite[];
    examTimetable: { id: string; examName: string; subject: string; date: string; startMinute: number; durationMin: number; venue: string | null }[];
    transport: TransportLite | null;
    marks: Mark[];
    reportCards: ReportCard[];
    library: { book: string; dueAt: string; overdue: boolean }[];
    bookRequests: BookRequestLite[];
    wallet: { prepaid: number; transport: number } | null;
    feesBalance: number;
    invoices: InvoiceLite[];
    profile: ProfileLite;
    homework: HwLite[];
  };
  announcements: { id: string; title: string; body: string; postedByName: string; postedAt: string; priority: string }[];
  libraryCatalogue: CatalogueBook[];
  paymentsProviders: string[];
};

const DAYS = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const ATT_COLOR: Record<string, string> = { PRESENT: "bg-emerald-600", LATE: "bg-amber-500", ABSENT: "bg-destructive", SICK: "bg-sky-500", SICK_HOME: "bg-sky-500", SICK_CLINIC: "bg-sky-500", EXCUSED: "bg-zinc-400", BUSY: "bg-violet-500" };
const ATT_LETTER: Record<string, string> = { PRESENT: "P", LATE: "L", ABSENT: "A", SICK: "S", SICK_HOME: "S", SICK_CLINIC: "S", EXCUSED: "E", BUSY: "B" };
const ATT_LABEL: Record<string, string> = { PRESENT: "Present", LATE: "Late", ABSENT: "Absent", SICK: "Sick", SICK_HOME: "Sick at home", SICK_CLINIC: "Sick at clinic", EXCUSED: "Excused", BUSY: "Busy" };
const fmtTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function StudentPortal({ target }: { target?: NavTarget }) {
  const { currentSchoolId, setModule } = useStore();
  const [data, setData] = useState<StudentData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const [counselOpen, setCounselOpen] = useState(false);
  const [payTarget, setPayTarget] = useState<{ kind: "fees"; invoice: InvoiceLite } | { kind: "wallet"; walletKind: "PREPAID" | "TRANSPORT" } | null>(null);

  const load = useCallback(() => {
    if (!currentSchoolId) return;
    apiGet<StudentData>(`/api/school/${currentSchoolId}/ops/portal?view=student`)
      .then(setData)
      .catch((e) => setErr(e.message));
  }, [currentSchoolId]);
  useEffect(() => { load(); }, [load]);

  const byDay = useMemo(() => {
    const g: Record<number, Slot[]> = {};
    (data?.me.timetable ?? []).forEach((s) => { (g[s.day] ??= []).push(s); });
    Object.values(g).forEach((list) => list.sort((a, b) => a.start - b.start));
    return g;
  }, [data]);

  if (err) return <div className="text-destructive text-sm">{err}</div>;
  if (!data) return <LoadingBlock label="Loading your portal…" />;
  const me = data.me;
  const overdueBooks = me.library.filter((l) => l.overdue);
  const pendingRequests = me.bookRequests.filter((r) => r.status === "PENDING").length;
  /* wave 21 — only published terminal reports reach the learner */
  const pubCards = me.reportCards.filter((rc) => rc.published);
  /* wave 65 — outstanding homework count for the tab badge */
  const hwPending = me.homework.filter((h) => h.status === "OPEN" && (h.myStatus === "PENDING")).length;

  /* wave 87 — the active tab comes from the app sidebar's target (ONE
     navigation, like the parent portal): unknown/stale tabs fall back to
     the overview, and clicking a tab updates the same target.
     iEduPro parity tabs: every page on the legacy student sidebar now has
     a home here — subjects, teachers, fees/invoices, study material,
     syllabus, transport, noticeboard and the account/profile page. */
  const VALID_TABS = new Set(["overview", "homework", "timetable", "subjects", "teachers", "results", "attendance", "fees", "studymaterial", "syllabus", "transport", "library", "exams", "noticeboard", "messages", "account"]);
  const requestedTab = target?.tab ?? "overview";
  const activeTab = VALID_TABS.has(requestedTab) ? requestedTab : "overview";

  return (
    <div>
      <ModuleHeader
        title={`My Learning — ${me.name}`}
        description={`${me.classroom ?? "—"} · ${data.term ?? "Term"} ${data.year ? `· ${data.year}` : ""} · Class teacher: ${me.classTeacher ?? "—"}`}
        actions={<Badge variant="outline" className="font-mono">{me.nyansapoIndex}</Badge>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <Tile icon={<CalendarDays className="size-4" />} label="My attendance" value={me.attendance.rate !== null ? `${me.attendance.rate}%` : "—"} sub={`${me.attendance.present} present of ${me.attendance.total}`} tone={me.attendance.rate !== null && me.attendance.rate >= 90 ? "good" : undefined} />
        <Tile icon={<GraduationCap className="size-4" />} label="Latest average" value={pubCards[0]?.average != null ? `${pubCards[0].average}%` : "—"} sub={pubCards[0]?.term ?? "awaiting published reports"} />
        <Tile icon={<BookOpen className="size-4" />} label="Library books" value={me.library.length} sub={overdueBooks.length ? `${overdueBooks.length} overdue — return soon!` : "none overdue"} tone={overdueBooks.length ? "danger" : undefined} />
        <Tile icon={<Wallet className="size-4" />} label="Fees" value={me.feesBalance > 0 ? fmtCedi(me.feesBalance, { compact: true }) : "Settled"} sub={me.feesBalance > 0 ? "outstanding balance" : "nothing owing — keep it up!"} tone={me.feesBalance > 0 ? "danger" : "good"} />
      </div>

      <Tabs value={activeTab} onValueChange={(t) => setModule("campus", { tab: t })}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="homework" className="gap-1.5"><BookPlus className="size-4" /> Homework{hwPending ? ` (${hwPending})` : ""}</TabsTrigger>
          <TabsTrigger value="timetable">Timetable</TabsTrigger>
          <TabsTrigger value="subjects">Subjects</TabsTrigger>
          <TabsTrigger value="teachers">Teachers</TabsTrigger>
          <TabsTrigger value="results">My results</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="fees">Fees</TabsTrigger>
          <TabsTrigger value="studymaterial">Study material</TabsTrigger>
          <TabsTrigger value="syllabus">Syllabus</TabsTrigger>
          <TabsTrigger value="transport">Transport</TabsTrigger>
          <TabsTrigger value="library">Library</TabsTrigger>
          <TabsTrigger value="exams">Online exams</TabsTrigger>
          <TabsTrigger value="noticeboard">Noticeboard</TabsTrigger>
          <TabsTrigger value="messages" className="gap-1.5"><MessageSquare className="size-4" /> Messages</TabsTrigger>
          <TabsTrigger value="account">Account</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-3 space-y-4">
          {/* iEduPro student_dashboard.php parity — the "General Information"
              strip: active students, teachers, active parents, present today */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Tile icon={<Backpack className="size-4" />} label="Active students" value={data.stats.activeStudents} sub="learning at my school this term" />
            <Tile icon={<Users className="size-4" />} label="Teachers" value={data.stats.teachers} sub="teaching staff" />
            <Tile icon={<UserRound className="size-4" />} label="Active parents" value={data.stats.activeParents} sub="families on the portal" />
            <Tile icon={<CheckCircle2 className="size-4" />} label="Present today" value={data.stats.presentToday} sub="students in school today" tone="good" />
          </div>

          <div className="grid lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2">
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><CalendarDays className="size-4" /> Today & this week</CardTitle></CardHeader>
              <CardContent>
                {me.timetable.length ? (
                  <div className="grid sm:grid-cols-2 gap-2">
                    {[1, 2, 3, 4, 5].map((d) => (
                      <div key={d} className={`rounded-lg border p-3 ${d === (new Date().getDay() || 5) ? "border-primary/50 bg-primary/5" : ""}`}>
                        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">{DAYS[d]}{d === (new Date().getDay() || 5) ? " · today" : ""}</div>
                        {(byDay[d] ?? []).length ? (byDay[d] ?? []).map((s, i) => (
                          <div key={i} className="flex items-center justify-between text-sm py-0.5">
                            <span className="truncate">{s.subject}</span>
                            <span className="text-[10px] text-muted-foreground tabular-nums shrink-0 ml-2">{fmtTime(s.start)}–{fmtTime(s.end)}</span>
                          </div>
                        )) : <div className="text-xs text-muted-foreground">free day</div>}
                      </div>
                    ))}
                  </div>
                ) : <EmptyState title="No timetable yet" hint="Your class routine will appear here." />}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Megaphone className="size-4" /> Notices</CardTitle></CardHeader>
              <CardContent className="space-y-2.5 max-h-80 overflow-y-auto nice-scroll">
                {data.announcements.length ? data.announcements.slice(0, 6).map((a) => (
                  <div key={a.id} className="rounded-lg border p-2.5">
                    <div className="flex items-center gap-1.5">
                      {a.priority === "HIGH" && <Badge className="bg-destructive text-[9px]">urgent</Badge>}
                      <span className="text-sm font-medium">{a.title}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-3">{a.body}</p>
                    <div className="text-[10px] text-muted-foreground mt-1">{fmtDate(a.postedAt)}</div>
                  </div>
                )) : <EmptyState title="No notices" />}
              </CardContent>
            </Card>
          </div>

          {/* iEduPro parity — the dashboard's event calendar: noticeboard
              events plus every student & teacher birthday, one month at a time */}
          <EventCalendar calendar={data.calendar} />

          {/* wave 71 — the G&C door: a private way to ask for a chat */}
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-primary/10 shrink-0"><HandHeart className="size-5 text-primary" /></span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">Need someone to talk to?</div>
                <div className="text-xs text-muted-foreground flex items-center gap-1"><Lock className="size-3" /> Send a private note to the school counsellor — only they and the head can read it. They will arrange a quiet time to chat.</div>
              </div>
              <Button size="sm" className="gap-1.5 shrink-0" onClick={() => setCounselOpen(true)}>
                <HandHeart className="size-4" /> Talk to the counsellor
              </Button>
            </CardContent>
          </Card>

          {me.marks.length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Latest exercises this term</CardTitle></CardHeader>
              <CardContent>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {me.marks.slice(0, 6).map((m, i) => {
                    const pct = Math.round((m.score / Math.max(1, m.max)) * 100);
                    return (
                      <div key={i} className="rounded-lg border p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium truncate">{m.subject}</span>
                          <span className="text-sm font-bold tabular-nums">{m.score}/{m.max}</span>
                        </div>
                        <div className="text-[10px] text-muted-foreground mb-1.5 truncate">{m.assessment}</div>
                        <Progress value={pct} className="h-1.5" />
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="homework" className="mt-3">
          <StudentHomework homework={me.homework} studentId={me.id} onChanged={load} />
        </TabsContent>

        <TabsContent value="timetable" className="mt-3">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Weekly routine — {me.classroom}</CardTitle></CardHeader>
            <CardContent>
              {me.timetable.length ? (
                <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map((d) => (
                    <div key={d} className="rounded-lg border p-2.5 min-h-32">
                      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">{DAYS[d]}</div>
                      <div className="space-y-1">
                        {(byDay[d] ?? []).map((s, i) => (
                          <div key={i} className="rounded-md bg-secondary/60 px-2 py-1.5">
                            <div className="text-xs font-medium truncate">{s.subject}</div>
                            <div className="text-[10px] text-muted-foreground flex items-center gap-1"><Clock className="size-2.5" /> {fmtTime(s.start)}–{fmtTime(s.end)}</div>
                            {s.teacher && <div className="text-[10px] text-muted-foreground truncate flex items-center gap-1"><UserRound className="size-2.5" /> {s.teacher}</div>}
                          </div>
                        ))}
                        {!(byDay[d] ?? []).length && <div className="text-xs text-muted-foreground">—</div>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : <EmptyState title="No timetable published yet" />}
            </CardContent>
          </Card>

          {me.examTimetable.length > 0 && (
            <Card className="mt-4">
              <CardHeader className="pb-2"><CardTitle className="text-base">Exam timetable — {me.classroom}</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow><TableHead>Date</TableHead><TableHead>Exam</TableHead><TableHead>Subject</TableHead><TableHead>Starts</TableHead><TableHead className="hidden sm:table-cell">Venue</TableHead></TableRow>
                  </TableHeader>
                  <TableBody>
                    {me.examTimetable.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell className="whitespace-nowrap">{fmtDate(e.date)}</TableCell>
                        <TableCell className="font-medium">{e.examName}</TableCell>
                        <TableCell>{e.subject}</TableCell>
                        <TableCell className="tabular-nums">{fmtTime(e.startMinute)}</TableCell>
                        <TableCell className="hidden sm:table-cell text-muted-foreground">{e.venue ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* iEduPro parity — the legacy subject.php page: my class's subjects */}
        <TabsContent value="subjects" className="mt-3">
          {me.subjects.length ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {me.subjects.map((s) => (
                <Card key={s.name}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex size-10 items-center justify-center rounded-full text-white shrink-0" style={{ background: avatarColor(s.name) }}>
                        <BookOpen className="size-5" />
                      </span>
                      {s.isCore && <Badge variant="secondary">core</Badge>}
                    </div>
                    <div className="mt-2.5 font-semibold">{s.name}</div>
                    {s.code && <div className="text-xs text-muted-foreground font-mono">{s.code}</div>}
                    <div className="mt-2 border-t pt-2">
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">Taught by</div>
                      {s.teachers.length ? s.teachers.map((t) => (
                        <div key={t} className="text-sm flex items-center gap-1.5"><UserRound className="size-3.5 text-muted-foreground" /> {t}</div>
                      )) : <div className="text-xs text-muted-foreground">teacher to be assigned</div>}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : <EmptyState icon={<BookOpen className="size-8" />} title="No subjects yet" hint="Your subjects appear once the class timetable is published." />}
        </TabsContent>

        {/* iEduPro parity — the legacy teacher_list page: the staff who teach me */}
        <TabsContent value="teachers" className="mt-3">
          {me.teachers.length ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {me.teachers.map((t) => (
                <Card key={t.name}>
                  <CardContent className="p-4 flex items-start gap-3">
                    <span className="flex size-11 items-center justify-center rounded-full text-white font-semibold shrink-0" style={{ background: avatarColor(t.name) }}>
                      {t.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold leading-tight">{t.name}</div>
                      <div className="text-xs text-muted-foreground">{t.title ?? "Teacher"}</div>
                      {t.subjects.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {t.subjects.slice(0, 4).map((s) => <Badge key={s} variant="outline" className="text-[9px]">{s}</Badge>)}
                          {t.subjects.length > 4 && <Badge variant="outline" className="text-[9px]">+{t.subjects.length - 4}</Badge>}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : <EmptyState icon={<Users className="size-8" />} title="No teachers yet" hint="Your teachers appear once the class timetable is published." />}
        </TabsContent>

        <TabsContent value="results" className="mt-3 space-y-4">
          {/* wave 21 — the school publishes results from Results & Report Cards */}
          {pubCards.length ? pubCards.map((rc) => (
            <Card key={rc.id}>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">{rc.term} — {rc.classroom}</CardTitle>
                  <div className="flex items-center gap-2">
                    {rc.position != null && <Badge variant="secondary">{rc.position} of {rc.classSize}</Badge>}
                    {rc.promotion && <Badge className={rc.promotion === "PROMOTED" ? "bg-emerald-600" : "bg-amber-600"}>{rc.promotion}</Badge>}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-3 mb-3">
                  <Mini label="Average" value={rc.average != null ? `${rc.average}%` : "—"} tone="good" />
                  <Mini label="Conduct" value={rc.conduct ?? "—"} />
                  <Mini label="Interest" value={rc.interest ?? "—"} />
                </div>
                <Table>
                  <TableHeader>
                    <TableRow><TableHead>Subject</TableHead><TableHead>Score</TableHead><TableHead>Grade</TableHead><TableHead className="hidden sm:table-cell">Remark</TableHead></TableRow>
                  </TableHeader>
                  <TableBody>
                    {rc.results.map((r, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-medium">{r.subject}{r.isCore && <Badge variant="outline" className="ml-1.5 text-[9px]">core</Badge>}</TableCell>
                        <TableCell className="tabular-nums">{r.total != null ? `${r.total}%` : "—"}</TableCell>
                        <TableCell>{r.grade ? <Badge variant="secondary">{r.grade}</Badge> : "—"}</TableCell>
                        <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">{r.remark ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {rc.teacherRemark && <p className="mt-3 text-sm rounded-lg bg-secondary/50 p-3"><b>Class teacher:</b> {rc.teacherRemark}</p>}
                {rc.headRemark && <p className="mt-2 text-sm rounded-lg bg-secondary/50 p-3"><b>Head of school:</b> {rc.headRemark}</p>}
              </CardContent>
            </Card>
          )) : <EmptyState icon={<GraduationCap className="size-8" />} title={me.reportCards.length ? "Results not published yet" : "No reports yet"} hint={me.reportCards.length ? "Your school has compiled this term's results but hasn't published them yet — they will appear here once released." : "Your terminal reports appear here once published."} />}
        </TabsContent>

        <TabsContent value="attendance" className="mt-3 space-y-4">
          <MonthlyAttendance records={me.attendance.records} totalStats={me.attendance} />
        </TabsContent>

        {/* iEduPro parity — the legacy invoice.php + pay_invoice.php pages:
            my invoices, receipts and online payment in one place */}
        <TabsContent value="fees" className="mt-3">
          <FeesTab
            me={me}
            providers={data.paymentsProviders}
            onPay={(t) => setPayTarget(t)}
          />
        </TabsContent>

        {/* iEduPro parity — the legacy study_material page */}
        <TabsContent value="studymaterial" className="mt-3">
          {me.studyMaterials.length ? (
            <div className="grid md:grid-cols-2 gap-3">
              {me.studyMaterials.map((m) => (
                <Card key={m.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        {m.subject && <Badge variant="secondary" className="text-[10px] mb-1.5">{m.subject}</Badge>}
                        <div className="font-semibold leading-snug">{m.title}</div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">by {m.author} · {fmtDate(m.createdAt)}</div>
                      </div>
                      <span className="flex size-9 items-center justify-center rounded-full bg-secondary shrink-0"><FileText className="size-4 text-muted-foreground" /></span>
                    </div>
                    {m.description && <p className="text-sm text-muted-foreground mt-2">{m.description}</p>}
                    {m.body && <p className="text-sm mt-2 rounded-lg bg-secondary/40 border p-2.5 whitespace-pre-wrap max-h-40 overflow-y-auto nice-scroll">{m.body}</p>}
                    {m.linkUrl && (
                      <Button asChild size="sm" variant="outline" className="mt-2.5 gap-1.5">
                        <a href={m.linkUrl} target="_blank" rel="noreferrer"><ExternalLink className="size-3.5" /> Open resource</a>
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : <EmptyState icon={<FileText className="size-8" />} title="No study material yet" hint="Your teachers will share revision notes and past questions here." />}
        </TabsContent>

        {/* iEduPro parity — the legacy academic_syllabus page (GES scheme of learning) */}
        <TabsContent value="syllabus" className="mt-3">
          {me.syllabus.length ? (
            <div className="space-y-4">
              {Object.entries(
                me.syllabus.reduce<Record<string, SyllabusLite[]>>((acc, t) => { (acc[t.subject] ??= []).push(t); return acc; }, {})
              ).map(([subject, topics]) => (
                <Card key={subject}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2"><ScrollText className="size-4" /> {subject}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow><TableHead className="w-14">Week</TableHead><TableHead>Topic</TableHead><TableHead className="hidden md:table-cell">Strand / sub-strand</TableHead></TableRow>
                      </TableHeader>
                      <TableBody>
                        {topics.map((t, i) => (
                          <TableRow key={i}>
                            <TableCell className="font-mono text-xs">{t.week}</TableCell>
                            <TableCell>
                              <span className={cn("font-medium", t.completed && "line-through text-muted-foreground")}>{t.topic}</span>
                              {t.contentStandard && <div className="text-[10px] text-muted-foreground mt-0.5">{t.contentStandard}</div>}
                            </TableCell>
                            <TableCell className="hidden md:table-cell text-xs text-muted-foreground">{[t.strand, t.subStrand].filter(Boolean).join(" › ") || "—"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : <EmptyState icon={<ScrollText className="size-8" />} title="No syllabus published yet" hint="This term's GES scheme of learning for your class will appear here." />}
        </TabsContent>

        {/* iEduPro parity — the legacy transport page: my route, stops & boardings */}
        <TabsContent value="transport" className="mt-3">
          {me.transport ? (
            <div className="grid lg:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Bus className="size-4" /> My route</CardTitle></CardHeader>
                <CardContent className="space-y-2.5">
                  <div className="text-lg font-semibold">{me.transport.route}</div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="rounded-lg border p-2.5"><div className="text-[10px] uppercase text-muted-foreground">Vehicle</div><div className="font-medium font-mono text-xs">{me.transport.vehicle}</div></div>
                    <div className="rounded-lg border p-2.5"><div className="text-[10px] uppercase text-muted-foreground">Trip fare</div><div className="font-medium">{fmtCedi(me.transport.farePerTrip)}</div></div>
                    <div className="rounded-lg border p-2.5"><div className="text-[10px] uppercase text-muted-foreground">Pickup</div><div className="font-medium truncate">{me.transport.pickupStop ?? "—"}</div></div>
                    <div className="rounded-lg border p-2.5"><div className="text-[10px] uppercase text-muted-foreground">Drop-off</div><div className="font-medium truncate">{me.transport.dropStop ?? "—"}</div></div>
                  </div>
                  <div className="rounded-lg border p-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex size-8 items-center justify-center rounded-full bg-secondary shrink-0"><UserRound className="size-4" /></span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{me.transport.driver}</div>
                        <div className="text-[11px] text-muted-foreground">driver</div>
                      </div>
                    </div>
                    {me.transport.driverPhone && (
                      <Button asChild size="sm" variant="outline" className="gap-1.5 shrink-0">
                        <a href={`tel:${me.transport.driverPhone}`}><Phone className="size-3.5" /> {me.transport.driverPhone}</a>
                      </Button>
                    )}
                  </div>
                  {me.wallet && me.wallet.transport > 0 && (
                    <div className="rounded-lg border border-primary/30 bg-primary/5 p-2.5 text-sm">
                      Transport wallet: <b>{fmtCedi(me.wallet.transport)}</b> — the day's fare deducts automatically when you board.
                    </div>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Recent boardings</CardTitle></CardHeader>
                <CardContent>
                  {me.transport.boardings.length ? (
                    <div className="space-y-2 max-h-96 overflow-y-auto nice-scroll">
                      {me.transport.boardings.map((b, i) => (
                        <div key={i} className="flex items-center justify-between rounded-lg border px-3 py-2.5">
                          <div>
                            <div className="text-sm font-medium">{fmtDate(b.date)}</div>
                            <div className="text-[11px] text-muted-foreground">{b.direction === "BOTH" ? "to school & back" : b.direction === "IN" ? "to school" : b.direction === "OUT" ? "back home" : "recorded"}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-bold tabular-nums">{fmtCedi(b.fare)}</div>
                            <div className={cn("text-[10px]", b.paid >= b.fare ? "text-emerald-600" : "text-destructive")}>{b.paid >= b.fare ? "paid" : "owing"}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : <EmptyState title="No boardings recorded yet" />}
                </CardContent>
              </Card>
            </div>
          ) : <EmptyState icon={<Bus className="size-8" />} title="Not on the school bus" hint="If you ride the school bus, your route and stops will appear here." />}
        </TabsContent>

        <TabsContent value="library" className="mt-3 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base flex items-center gap-2"><BookOpen className="size-4" /> Books out in my name</CardTitle>
                <Button size="sm" variant="outline" className="h-8 gap-1.5" onClick={() => setRequestOpen(true)}>
                  <BookPlus className="size-3.5" /> Request a book
                </Button>
              </CardHeader>
              <CardContent>
                {me.library.length ? (
                  <div className="space-y-2">
                    {me.library.map((l, i) => (
                      <div key={i} className={`flex items-center justify-between rounded-lg border px-3 py-2.5 ${l.overdue ? "border-destructive/40 bg-destructive/5" : ""}`}>
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-8 items-center justify-center rounded-full text-white" style={{ background: avatarColor(l.book) }}><BookOpen className="size-4" /></span>
                          <div>
                            <div className="text-sm font-medium">{l.book}</div>
                            <div className="text-xs text-muted-foreground">due {fmtDate(l.dueAt)}</div>
                          </div>
                        </div>
                        {l.overdue
                          ? <Badge className="bg-destructive gap-1"><AlertTriangle className="size-3" /> overdue</Badge>
                          : <Badge variant="secondary" className="gap-1"><CheckCircle2 className="size-3" /> on time</Badge>}
                      </div>
                    ))}
                  </div>
                ) : <EmptyState title="No books out" hint="Request a book below — the librarian will issue it." />}
              </CardContent>
            </Card>

            {/* iEduPro parity: my book requests with the librarian's decision */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <BookPlus className="size-4" /> My requests
                  {pendingRequests > 0 && <Badge className="bg-amber-600 text-[10px]">{pendingRequests} waiting</Badge>}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {me.bookRequests.length ? (
                  <div className="space-y-2 max-h-96 overflow-y-auto nice-scroll">
                    {me.bookRequests.map((r) => {
                      const s = REQ_STATUS[r.status] ?? REQ_STATUS.PENDING;
                      return (
                        <div key={r.id} className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 ${r.overdue ? "border-destructive/40 bg-destructive/5" : ""}`}>
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">{r.book}</div>
                            <div className="text-xs text-muted-foreground">
                              {fmtDate(r.startAt)} → {fmtDate(r.endAt)}
                              {r.status !== "PENDING" && r.handledByName ? ` · by ${r.handledByName}` : ""}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <Badge className={cn("gap-1", s.className)}>{s.icon} {s.label}</Badge>
                            {r.overdue && <Badge className="bg-destructive gap-1"><AlertTriangle className="size-3" /> overdue</Badge>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : <EmptyState title="No requests yet" hint="Pick a book from the catalogue and choose your dates — the librarian confirms." />}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── ONLINE EXAMS (iEduPro parity — learners sit published MCQ papers) ── */}
        <TabsContent value="exams" className="mt-3">
          <StudentExams studentId={me.id} classroomId={me.classroomId ?? null} />
        </TabsContent>

        {/* iEduPro parity — the legacy noticeboard page: every school notice */}
        <TabsContent value="noticeboard" className="mt-3">
          {data.announcements.length ? (
            <div className="grid md:grid-cols-2 gap-3">
              {data.announcements.map((a) => (
                <Card key={a.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {a.priority === "HIGH" && <Badge className="bg-destructive text-[9px]">urgent</Badge>}
                      <span className="font-semibold">{a.title}</span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-2 whitespace-pre-wrap">{a.body}</p>
                    <div className="text-[11px] text-muted-foreground mt-2.5 border-t pt-2">{a.postedByName} · {fmtDate(a.postedAt)}</div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : <EmptyState icon={<Megaphone className="size-8" />} title="No notices yet" />}
        </TabsContent>

        <TabsContent value="messages" className="mt-3">
          {/* wave 40 — two-way conversations with the class teacher & the head
              (same threads the staff Messages module replies from) */}
          <PortalMessenger />
        </TabsContent>

        {/* iEduPro parity — the legacy manage_profile page: my details + password */}
        <TabsContent value="account" className="mt-3">
          <AccountTab profile={me.profile} classroom={me.classroom} onChanged={load} />
        </TabsContent>
      </Tabs>

      {/* iEduPro parity: request a book from the catalogue with desired dates */}
      <BookRequestDialog
        open={requestOpen}
        onOpenChange={setRequestOpen}
        catalogue={data.libraryCatalogue}
        studentId={me.id}
        schoolId={currentSchoolId!}
        onDone={load}
      />

      {/* wave 71 — confidential self-referral to the G&C unit */}
      <CounselRequestDialog
        open={counselOpen}
        onOpenChange={setCounselOpen}
        studentId={me.id}
        schoolId={currentSchoolId!}
      />

      {/* iEduPro pay_invoice parity — online fees payment / wallet top-up */}
      <StudentPayDialog
        open={!!payTarget}
        onOpenChange={(o) => !o && setPayTarget(null)}
        target={payTarget}
        studentId={me.id}
        schoolId={currentSchoolId!}
        providers={data.paymentsProviders}
        onDone={load}
      />
    </div>
  );
}

/* ── Event calendar (iEduPro student_dashboard.php parity) — a month grid of
   noticeboard events plus every student & teacher birthday, like the legacy
   fullCalendar. Dots mark days with events; tapping a day lists them. ── */
function EventCalendar({ calendar }: { calendar: StudentData["calendar"] }) {
  const [ym, setYm] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; });
  const [dayOpen, setDayOpen] = useState<{ iso: string; events: { kind: "notice" | "student-bd" | "teacher-bd"; label: string; detail?: string }[] } | null>(null);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, { kind: "notice" | "student-bd" | "teacher-bd"; label: string; detail?: string }[]>();
    const put = (iso: string, ev: { kind: "notice" | "student-bd" | "teacher-bd"; label: string; detail?: string }) => {
      const key = iso.slice(0, 10);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(ev);
    };
    calendar.notices.forEach((n) => put(new Date(n.date).toISOString(), { kind: "notice", label: n.title, detail: n.body.slice(0, 140) }));
    const bd = (name: string, mmdd: string, kind: "student-bd" | "teacher-bd") => put(`${ym.y}-${mmdd}T00:00:00.000Z`, { kind, label: `${name}'s birthday` });
    calendar.studentBirthdays.forEach((b) => bd(b.name, b.mmdd, "student-bd"));
    calendar.teacherBirthdays.forEach((b) => bd(b.name, b.mmdd, "teacher-bd"));
    return map;
  }, [calendar, ym.y]);

  // weeks grid, Monday-first
  const weeks = useMemo(() => {
    const first = new Date(Date.UTC(ym.y, ym.m, 1));
    const start = new Date(first);
    start.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
    const out: { iso: string; day: number; inMonth: boolean }[][] = [];
    for (let w = 0; w < 6; w++) {
      const row: { iso: string; day: number; inMonth: boolean }[] = [];
      for (let d = 0; d < 7; d++) {
        const dt = new Date(start); dt.setUTCDate(start.getUTCDate() + w * 7 + d);
        row.push({ iso: dt.toISOString().slice(0, 10), day: dt.getUTCDate(), inMonth: dt.getUTCMonth() === ym.m });
      }
      if (row.some((c) => c.inMonth)) out.push(row);
    }
    return out;
  }, [ym]);
  const todayIso = new Date().toISOString().slice(0, 10);

  const dot = (k: string) => k === "notice" ? "bg-primary" : k === "student-bd" ? "bg-emerald-500" : "bg-amber-500";

  return (
    <Card>
      <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base flex items-center gap-2"><CalendarDays className="size-4" /> Event schedule</CardTitle>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="outline" className="size-8 p-0" aria-label="Previous month" onClick={() => setYm(({ y, m }) => (m === 0 ? { y: y - 1, m: 11 } : { y, m: m - 1 }))}><ChevronLeft className="size-4" /></Button>
          <div className="text-sm font-semibold min-w-32 text-center">{MONTHS[ym.m]} {ym.y}</div>
          <Button size="sm" variant="outline" className="size-8 p-0" aria-label="Next month" onClick={() => setYm(({ y, m }) => (m === 11 ? { y: y + 1, m: 0 } : { y, m: m + 1 }))}><ChevronRight className="size-4" /></Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d}>{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {weeks.flat().map((c) => {
            const evs = eventsByDay.get(c.iso) ?? [];
            return (
              <button
                key={c.iso}
                onClick={() => evs.length && setDayOpen({ iso: c.iso, events: evs })}
                className={cn(
                  "relative rounded-lg border min-h-11 p-1 text-left transition-colors",
                  c.inMonth ? "hover:bg-secondary/60" : "opacity-40",
                  c.iso === todayIso && "border-primary/60 bg-primary/5",
                  evs.length && c.inMonth && "cursor-pointer",
                )}
              >
                <span className="text-xs tabular-nums">{c.day}</span>
                {evs.length > 0 && c.inMonth && (
                  <span className="absolute bottom-1 left-1 flex gap-0.5">
                    {evs.slice(0, 3).map((e, i) => <span key={i} className={cn("size-1.5 rounded-full", dot(e.kind))} />)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-3 mt-2.5 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-primary" /> notice</span>
          <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-emerald-500" /> student birthday</span>
          <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-amber-500" /> teacher birthday</span>
        </div>
      </CardContent>

      <Dialog open={!!dayOpen} onOpenChange={(o) => !o && setDayOpen(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><PartyPopper className="size-4" /> {dayOpen && fmtDate(dayOpen.iso)}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {dayOpen?.events.map((e, i) => (
              <div key={i} className="rounded-lg border p-2.5 flex items-start gap-2">
                <span className={cn("mt-1 size-2 rounded-full shrink-0", dot(e.kind))} />
                <div>
                  <div className="text-sm font-medium">{e.label}</div>
                  {e.detail && <div className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{e.detail}</div>}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

/* ── Monthly attendance report (iEduPro attendance_report_view parity) — the
   learner's own month grid with colour-coded days, a legend and month stats.
   The legacy page was a 31-column dot table; this is the same data as a
   month calendar, which also works on a small phone. ── */
function MonthlyAttendance({ records, totalStats }: { records: AttRecord[]; totalStats: StudentData["me"]["attendance"] }) {
  const [ym, setYm] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; });

  const byDate = useMemo(() => {
    const m = new Map<string, string>();
    records.forEach((r) => m.set(r.date, r.status));
    return m;
  }, [records]);

  const monthStats = useMemo(() => {
    const prefix = `${ym.y}-${String(ym.m + 1).padStart(2, "0")}`;
    const inMonth = records.filter((r) => r.date.startsWith(prefix));
    const present = inMonth.filter((r) => r.status === "PRESENT").length;
    const late = inMonth.filter((r) => r.status === "LATE").length;
    const absent = inMonth.filter((r) => r.status === "ABSENT").length;
    const other = inMonth.length - present - late - absent;
    const presentish = inMonth.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
    return { total: inMonth.length, present, late, absent, other, rate: inMonth.length ? Math.round((presentish / inMonth.length) * 100) : null };
  }, [records, ym]);

  const weeks = useMemo(() => {
    const first = new Date(Date.UTC(ym.y, ym.m, 1));
    const start = new Date(first);
    start.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
    const out: { iso: string; day: number; inMonth: boolean }[][] = [];
    for (let w = 0; w < 6; w++) {
      const row: { iso: string; day: number; inMonth: boolean }[] = [];
      for (let d = 0; d < 7; d++) {
        const dt = new Date(start); dt.setUTCDate(start.getUTCDate() + w * 7 + d);
        row.push({ iso: dt.toISOString().slice(0, 10), day: dt.getUTCDate(), inMonth: dt.getUTCMonth() === ym.m });
      }
      if (row.some((c) => c.inMonth)) out.push(row);
    }
    return out;
  }, [ym]);
  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base flex items-center gap-2"><CalendarDays className="size-4" /> My attendance — month view</CardTitle>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="outline" className="size-8 p-0" aria-label="Previous month" onClick={() => setYm(({ y, m }) => (m === 0 ? { y: y - 1, m: 11 } : { y, m: m - 1 }))}><ChevronLeft className="size-4" /></Button>
            <div className="text-sm font-semibold min-w-32 text-center">{MONTHS[ym.m]} {ym.y}</div>
            <Button size="sm" variant="outline" className="size-8 p-0" aria-label="Next month" onClick={() => setYm(({ y, m }) => (m === 11 ? { y: y + 1, m: 0 } : { y, m: m + 1 }))}><ChevronRight className="size-4" /></Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d}>{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {weeks.flat().map((c) => {
              const status = byDate.get(c.iso);
              return (
                <div
                  key={c.iso}
                  title={status ? `${fmtDate(c.iso)} — ${ATT_LABEL[status] ?? status}` : undefined}
                  className={cn(
                    "relative rounded-lg border min-h-11 p-1",
                    !c.inMonth && "opacity-40",
                    c.iso === todayIso && "border-primary/60",
                    status && ATT_COLOR[status],
                    status && "border-transparent",
                  )}
                >
                  <span className={cn("text-xs tabular-nums", status ? "text-white font-semibold" : "")}>{c.day}</span>
                  {status && <span className="absolute bottom-0.5 right-1 text-[10px] font-bold text-white/90">{ATT_LETTER[status] ?? "?"}</span>}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1.5 mt-2.5 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-emerald-600" /> P — present</span>
            <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-amber-500" /> L — late</span>
            <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-destructive" /> A — absent</span>
            <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-sky-500" /> S — sick</span>
            <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-zinc-400" /> E — excused</span>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Mini label={`${MONTHS[ym.m]} present`} value={monthStats.present} tone="good" />
        <Mini label="Late" value={monthStats.late} tone="warn" />
        <Mini label="Absent" value={monthStats.absent} tone="bad" />
        <Mini label="Days recorded" value={monthStats.total} />
        <Mini label="Month rate" value={monthStats.rate !== null ? `${monthStats.rate}%` : "—"} tone={monthStats.rate !== null && monthStats.rate >= 90 ? "good" : undefined} />
      </div>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">All-time summary</CardTitle></CardHeader>
        <CardContent>
          {totalStats.total ? (
            <>
              <div className="grid grid-cols-4 gap-3 mb-4">
                <Mini label="Present" value={totalStats.present} tone="good" />
                <Mini label="Late" value={totalStats.late} tone="warn" />
                <Mini label="Absent" value={totalStats.absent} tone="bad" />
                <Mini label="Sessions" value={totalStats.total} />
              </div>
              <div className="mb-1 flex justify-between text-xs text-muted-foreground"><span>Attendance rate</span><span className="font-semibold">{totalStats.rate}%</span></div>
              <Progress value={totalStats.rate ?? 0} className="h-2" />
              <div className="mt-4 flex gap-1.5 flex-wrap">
                {totalStats.recent.map((r, i) => (
                  <div key={i} className="w-16 rounded-lg border overflow-hidden">
                    <div className={`h-1.5 ${ATT_COLOR[r.status] ?? "bg-zinc-300"}`} />
                    <div className="px-1.5 py-1">
                      <div className="text-[10px] font-medium">{r.status}</div>
                      <div className="text-[9px] text-muted-foreground">{fmtDate(r.date).slice(0, 6)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : <EmptyState title="No attendance recorded yet" />}
        </CardContent>
      </Card>
    </div>
  );
}

/* ── Fees tab (iEduPro invoice.php / pay_invoice.php parity) — my invoices
   with line items and receipts, wallet balances, and online payment. ── */
function FeesTab({ me, providers, onPay }: {
  me: StudentData["me"]; providers: string[];
  onPay: (t: { kind: "fees"; invoice: InvoiceLite } | { kind: "wallet"; walletKind: "PREPAID" | "TRANSPORT" }) => void;
}) {
  const live = providers.length > 0;
  const unpaid = me.invoices.filter((i) => i.balance > 0 && i.status !== "WRITTEN_OFF");
  const settled = me.invoices.filter((i) => i.balance <= 0 || i.status === "WRITTEN_OFF");
  const totalBilled = me.invoices.reduce((s, i) => s + i.total - i.discount, 0);
  const totalPaid = me.invoices.reduce((s, i) => s + i.paid, 0);

  const InvoiceCard = ({ i }: { i: InvoiceLite }) => (
    <Card className={i.balance > 0 ? "border-destructive/30" : undefined}>
      <CardHeader className="pb-2 flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="text-base font-mono">{i.invoiceNo}</CardTitle>
          <div className="text-xs text-muted-foreground mt-0.5">
            {i.term ?? "—"}{i.dueDate ? ` · due ${fmtDate(i.dueDate)}` : ""}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <Badge className={i.status === "PAID" ? "bg-emerald-600" : i.status === "PARTIAL" ? "bg-amber-600" : i.status === "OVERDUE" ? "bg-destructive" : "bg-zinc-500"}>{i.status.toLowerCase()}</Badge>
          {i.balance > 0 && live && (
            <Button size="sm" className="h-7 gap-1.5" onClick={() => onPay({ kind: "fees", invoice: i })}>
              <CreditCard className="size-3.5" /> Pay now
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
          <Mini label="Billed" value={fmtCedi(i.total)} />
          {i.discount > 0 && <Mini label="Discount" value={`−${fmtCedi(i.discount)}`} tone="good" />}
          <Mini label="Paid" value={fmtCedi(i.paid)} tone="good" />
          <Mini label="Balance" value={fmtCedi(Math.max(0, i.balance))} tone={i.balance > 0 ? "bad" : "good"} />
        </div>
        {i.items.length > 0 && (
          <div className="rounded-lg border divide-y">
            {i.items.map((it, k) => (
              <div key={k} className="flex items-center justify-between px-3 py-1.5 text-sm">
                <span>{it.name}</span><span className="tabular-nums font-medium">{fmtCedi(it.amount)}</span>
              </div>
            ))}
          </div>
        )}
        {i.receipts.length > 0 && (
          <div className="mt-3">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1.5">Receipts</div>
            <div className="space-y-1.5">
              {i.receipts.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-lg bg-secondary/50 px-3 py-2 text-sm">
                  <div className="min-w-0">
                    <span className="font-mono text-xs">{r.receiptNo}</span>
                    <span className="text-[11px] text-muted-foreground ml-2">{fmtDate(r.paidAt)} · {r.method.replace(/_/g, " ").toLowerCase()}{r.receivedByName ? ` · ${r.receivedByName}` : ""}</span>
                  </div>
                  <span className="font-bold tabular-nums shrink-0">{fmtCedi(r.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tile icon={<FileText className="size-4" />} label="Billed to date" value={fmtCedi(totalBilled, { compact: true })} sub={`${me.invoices.length} invoice${me.invoices.length === 1 ? "" : "s"}`} />
        <Tile icon={<CheckCircle2 className="size-4" />} label="Paid" value={fmtCedi(totalPaid, { compact: true })} sub="thank you!" tone="good" />
        <Tile icon={<Wallet className="size-4" />} label="Balance" value={me.feesBalance > 0 ? fmtCedi(me.feesBalance, { compact: true }) : "Settled"} sub={me.feesBalance > 0 ? "outstanding" : "nothing owing"} tone={me.feesBalance > 0 ? "danger" : "good"} />
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between"><span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">My wallets</span><Wallet className="size-4" /></div>
          <div className="mt-1.5 text-sm font-bold tabular-nums">
            {me.wallet ? <>{fmtCedi(me.wallet.prepaid)} <span className="text-[11px] font-normal text-muted-foreground">prepaid</span></> : "—"}
          </div>
          {me.wallet && me.wallet.transport > 0 && (
            <div className="text-sm font-bold tabular-nums">{fmtCedi(me.wallet.transport)} <span className="text-[11px] font-normal text-muted-foreground">transport</span></div>
          )}
          {live && (
            <div className="flex gap-1.5 mt-2">
              <Button size="sm" variant="outline" className="h-7 text-[11px] px-2" onClick={() => onPay({ kind: "wallet", walletKind: "PREPAID" })}>Top up</Button>
              <Button size="sm" variant="outline" className="h-7 text-[11px] px-2" onClick={() => onPay({ kind: "wallet", walletKind: "TRANSPORT" })}>Transport</Button>
            </div>
          )}
        </div>
      </div>

      {!live && me.feesBalance > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          Online payment isn&apos;t switched on at your school yet — please pay at the school office. Your receipts will still appear here.
        </div>
      )}

      {unpaid.length > 0 && (
        <div className="space-y-4">
          {unpaid.map((i) => <InvoiceCard key={i.id} i={i} />)}
        </div>
      )}
      {settled.length > 0 && (
        <div className="space-y-4">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">Settled invoices</div>
          {settled.map((i) => <InvoiceCard key={i.id} i={i} />)}
        </div>
      )}
      {me.invoices.length === 0 && (
        <Card><CardContent className="py-8"><EmptyState icon={<Wallet className="size-8" />} title="No invoices yet" hint="Your school's fee invoices will appear here." /></CardContent></Card>
      )}
    </div>
  );
}

/* ── Online payment dialog (compact parent-portal PayDialog parity) — MoMo
   prompt or payment link, with live status polling until it settles. ── */
type PayReq = { id: string; clientReference: string; status: string; amount: number; provider: string };
type PayChk = { status: string; appliedNote: string | null; failureReason: string | null; checkoutUrl: string | null };

function StudentPayDialog({ open, onOpenChange, target, studentId, schoolId, providers, onDone }: {
  open: boolean; onOpenChange: (o: boolean) => void;
  target: { kind: "fees"; invoice: InvoiceLite } | { kind: "wallet"; walletKind: "PREPAID" | "TRANSPORT" } | null;
  studentId: string; schoolId: string; providers: string[]; onDone: () => void;
}) {
  const live = providers.length > 0;
  const [provider, setProvider] = useState("HUBTEL");
  const [method, setMethod] = useState<"MOMO_PROMPT" | "PAYMENT_LINK">("MOMO_PROMPT");
  const [phone, setPhone] = useState("");
  const [amountGhs, setAmountGhs] = useState("");
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState<{ request: PayReq; payUrl: string | null } | null>(null);
  const [pollId, setPollId] = useState<string | null>(null);
  const [result, setResult] = useState<PayChk | null>(null);
  const settledRef = useRef(false);

  // poll payment.check every 3s while a request is live
  useEffect(() => {
    if (!pollId) return;
    let alive = true;
    const tick = async () => {
      try {
        const res = await apiPost<{ request: PayChk & { id: string } }>(`/api/school/${schoolId}/ops/portal`, { action: "payment.check", requestId: pollId });
        if (!alive) return;
        const c = res.request;
        if (c.status === "COMPLETED" || c.status === "FAILED" || c.status === "CANCELLED") {
          setResult(c); setPollId(null);
          if (c.status === "COMPLETED" && !settledRef.current) {
            settledRef.current = true;
            toast({ title: "Payment received — medaase!", description: c.appliedNote ?? undefined });
            onDone();
          }
        }
      } catch { /* transient — the next tick retries */ }
    };
    const t = setInterval(tick, 3000);
    return () => { alive = false; clearInterval(t); };
  }, [pollId, schoolId, onDone]);

  useEffect(() => {
    if (open && target) {
      settledRef.current = false;
      setProvider(providers[0] ?? "HUBTEL");
      setMethod("MOMO_PROMPT");
      setPhone("");
      setAmountGhs(target.kind === "fees" ? (target.invoice.balance / 100).toFixed(2) : "");
      setBusy(false); setActive(null); setPollId(null); setResult(null);
    } else if (!open) {
      setActive(null); setPollId(null); setResult(null);
    }
  }, [open, target, providers]);

  async function submit() {
    if (!target) return;
    const amountCents = Math.round(Number(amountGhs) * 100);
    if (!Number.isFinite(amountCents) || amountCents < 50) { toast({ title: "Enter an amount", description: "Minimum is ₵0.50." }); return; }
    if (target.kind === "fees" && amountCents > target.invoice.balance) { toast({ title: "Amount too high", description: `The balance on ${target.invoice.invoiceNo} is ${fmtCedi(target.invoice.balance)}.` }); return; }
    setBusy(true);
    try {
      const effMethod = provider === "HUBTEL" ? method : "PAYMENT_LINK";
      const body = target.kind === "fees"
        ? { action: "fees.pay-online", studentId, invoiceId: target.invoice.id, amountCents, method: effMethod, provider, payerMsisdn: phone || undefined }
        : { action: "wallet.topup", studentId, walletKind: target.walletKind, amountCents, method: effMethod, provider, payerMsisdn: phone || undefined };
      const res = await apiPost<{ ok: boolean; request: PayReq; payUrl: string | null }>(`/api/school/${schoolId}/ops/portal`, body);
      settledRef.current = false;
      setResult(null);
      setActive({ request: res.request, payUrl: res.payUrl ?? null });
      setPollId(res.request.id);
    } catch (e: any) {
      toast({ title: "Could not start the payment", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  if (!target) return null;
  const title = target.kind === "fees" ? "Pay school fees online" : target.walletKind === "TRANSPORT" ? "Top up transport wallet" : "Top up prepaid wallet";
  const payPage = active?.payUrl || (active ? `/pay/${active.request.clientReference}` : null);
  const status = result?.status ?? active?.request.status;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Wallet className="size-4.5" /> {title}</DialogTitle>
          <DialogDescription>
            {target.kind === "fees" ? `Invoice ${target.invoice.invoiceNo} · balance ${fmtCedi(target.invoice.balance)}` : "Charged to your MoMo or card via the school's payment gateway."}
          </DialogDescription>
        </DialogHeader>
        {active ? (
          <>
            <div className="rounded-xl border p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">{fmtCedi(active.request.amount)}</span>
                <Badge className={status === "COMPLETED" ? "bg-emerald-600" : status === "FAILED" || status === "CANCELLED" ? "bg-destructive" : "bg-amber-600"}>
                  {(status ?? "pending").toLowerCase()}
                </Badge>
              </div>
              {status !== "COMPLETED" && status !== "FAILED" && status !== "CANCELLED" && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Waiting for the payment… check your phone if you chose a MoMo prompt.</div>
              )}
              {status === "COMPLETED" && <div className="text-sm text-emerald-600 dark:text-emerald-400">{result?.appliedNote ?? "Payment applied to your account."}</div>}
              {(status === "FAILED" || status === "CANCELLED") && <div className="text-sm text-destructive">{result?.failureReason ?? "The payment did not go through."}</div>}
              {payPage && status !== "COMPLETED" && (
                <Button asChild size="sm" variant="outline" className="gap-1.5 w-full">
                  <a href={payPage} target="_blank" rel="noreferrer"><ExternalLink className="size-3.5" /> Open payment page</a>
                </Button>
              )}
            </div>
            <DialogFooter>
              {(status === "FAILED" || status === "CANCELLED") && (
                <Button variant="outline" onClick={() => { setActive(null); setResult(null); settledRef.current = false; }}>Try again</Button>
              )}
              <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div className="grid gap-3">
              <div className="space-y-1.5">
                <Label>Amount (GHS)</Label>
                <Input type="number" inputMode="decimal" min={0.5} step="0.01" value={amountGhs} onChange={(e) => setAmountGhs(e.target.value)} />
                <p className="text-[11px] text-muted-foreground">
                  {target.kind === "fees" ? `Balance ${fmtCedi(target.invoice.balance)} — partial payments are fine.` : "Minimum ₵0.50 per transaction."}
                </p>
              </div>
              {providers.length > 1 && (
                <div className="space-y-1.5">
                  <Label>Gateway</Label>
                  <Select value={provider} onValueChange={(v) => { setProvider(v); if (v !== "HUBTEL") setMethod("PAYMENT_LINK"); }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {providers.map((p) => <SelectItem key={p} value={p}>{p === "HUBTEL" ? "Hubtel (MoMo)" : p === "PAYSTACK" ? "Paystack" : p === "FLUTTERWAVE" ? "Flutterwave" : p}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {provider === "HUBTEL" && (
                <>
                  <div className="space-y-1.5">
                    <Label>Pay with</Label>
                    <Select value={method} onValueChange={(v) => setMethod(v === "PAYMENT_LINK" ? "PAYMENT_LINK" : "MOMO_PROMPT")}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MOMO_PROMPT">MoMo prompt — approve on your phone</SelectItem>
                        <SelectItem value="PAYMENT_LINK">Payment link — open a checkout page</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {method === "MOMO_PROMPT" && (
                    <div className="space-y-1.5">
                      <Label>MoMo number</Label>
                      <Input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. 024 123 4567" />
                    </div>
                  )}
                </>
              )}
              {!live && <p className="text-[11px] text-muted-foreground rounded-lg bg-secondary/60 p-2.5">Sandbox mode — no live gateway keys are configured, so this creates a test request.</p>}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button onClick={submit} disabled={busy} className="gap-1.5">
                {busy ? <Loader2 className="size-4 animate-spin" /> : <CreditCard className="size-4" />} Start payment
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ── Account tab (iEduPro manage_profile parity) — my details plus
   self-service password change (verify current, set new). ── */
function AccountTab({ profile, classroom, onChanged }: { profile: ProfileLite; classroom: string | null; onChanged: () => void }) {
  const { currentSchoolId, session } = useStore();
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [busy, setBusy] = useState(false);

  async function changePassword() {
    if (newPw.length < 6) { toast({ title: "Password too short", description: "Use at least 6 characters." }); return; }
    if (newPw !== confirmPw) { toast({ title: "Passwords don't match", description: "Type the new password again in the confirm box." }); return; }
    setBusy(true);
    try {
      await apiPost(`/api/school/${currentSchoolId}/ops/portal`, {
        action: "account.change-password", currentPassword: currentPw, newPassword: newPw,
      });
      toast({ title: "Password changed", description: "Use your new password next time you sign in." });
      setCurrentPw(""); setNewPw(""); setConfirmPw("");
      onChanged();
    } catch (e: any) {
      toast({ title: "Could not change password", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  const rows: [string, React.ReactNode][] = [
    ["Full name", profile.name + (profile.otherNames ? ` (${profile.otherNames})` : "")],
    ["Student index", <span key="i" className="font-mono">{profile.nyansapoIndex}</span>],
    ["Class", classroom ?? "—"],
    ["Gender", profile.gender === "M" ? "Male" : "Female"],
    ["Date of birth", profile.dateOfBirth ? fmtDate(profile.dateOfBirth) : "—"],
    ["Admitted", fmtDate(profile.admissionDate)],
    ["Guardian", `${profile.guardianName} (${profile.relationship.toLowerCase()})`],
    ["Guardian phone", profile.guardianPhone],
    ["Hometown", profile.hometown ?? "—"],
    ["Previous school", profile.previousSchool ?? "—"],
    ["Blood group", profile.bloodGroup ?? "—"],
    ["Allergies", profile.allergies ?? "—"],
  ];

  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><UserRound className="size-4" /> My details</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 mb-4">
            {profile.photoUrl ? (
              <img src={profile.photoUrl} alt="My portrait" className="size-16 rounded-full object-cover border" />
            ) : (
              <span className="flex size-16 items-center justify-center rounded-full text-white text-xl font-semibold" style={{ background: avatarColor(profile.name) }}>
                {profile.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
              </span>
            )}
            <div>
              <div className="font-semibold">{profile.name}</div>
              <div className="text-xs text-muted-foreground">{classroom ?? "—"} · {session?.email}</div>
            </div>
          </div>
          <div className="divide-y rounded-lg border">
            {rows.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className="text-muted-foreground shrink-0">{k}</span>
                <span className="font-medium text-right truncate">{v}</span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground mt-2.5">To correct any detail, ask the school office — they keep your official record.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><KeyRound className="size-4" /> Change my password</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label>Current password</Label>
            <Input type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} autoComplete="current-password" />
          </div>
          <div className="space-y-1.5">
            <Label>New password</Label>
            <Input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="new-password" />
          </div>
          <div className="space-y-1.5">
            <Label>Confirm new password</Label>
            <Input type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} autoComplete="new-password" />
          </div>
          <Button onClick={changePassword} disabled={busy || !currentPw || !newPw || !confirmPw} className="gap-1.5">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />} Change password
          </Button>
          <p className="text-[11px] text-muted-foreground">Pick something only you know — at least 6 characters. Never share it, not even with friends.</p>
        </CardContent>
      </Card>
    </div>
  );
}

/* ── wave 71 — confidential self-referral: the learner (or their parent, from
    the parent portal) asks the G&C unit for a private chat. It lands as a
    SELF-source case on the counsellor's board — nothing is posted publicly. ── */
const COUNSEL_TOPICS = [
  { value: "ACADEMIC", label: "School work is hard right now" },
  { value: "PEER", label: "Friends / classmates" },
  { value: "FAMILY", label: "Something at home" },
  { value: "HEALTH", label: "Not feeling well (body or mind)" },
  { value: "FINANCIAL", label: "School fees or money worries" },
  { value: "OTHER", label: "Something else" },
];

function CounselRequestDialog({ open, onOpenChange, studentId, schoolId }: {
  open: boolean; onOpenChange: (o: boolean) => void; studentId: string; schoolId: string;
}) {
  const [topic, setTopic] = useState("PEER");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) { setTopic("PEER"); setMessage(""); }
  }, [open]);

  async function submit() {
    if (!message.trim()) { toast({ title: "Write a short note first", description: "Just a few words — the counsellor will ask the rest gently." }); return; }
    setBusy(true);
    try {
      await apiPost(`/api/school/${schoolId}/ops/portal`, {
        action: "counsel.self-refer",
        studentId, topic, message: message.trim(),
      });
      toast({
        title: "Note sent — well done for asking",
        description: "The counsellor will arrange a quiet time with you soon. This note is private.",
      });
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Could not send the note", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><HandHeart className="size-4.5 text-primary" /> Talk to the counsellor</DialogTitle>
          <DialogDescription>
            This goes straight to the school counsellor as a private note. No teacher or classmate sees it.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="space-y-1.5">
            <Label>What is it about?</Label>
            <Select value={topic} onValueChange={setTopic}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {COUNSEL_TOPICS.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Your note (private)</Label>
            <Textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write a few words — you can say as much or as little as you want." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={busy || !message.trim()} onClick={submit} className="gap-1.5">
            {busy ? "Sending…" : <><Send className="size-4" /> Send privately</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Request-a-book dialog (iEduPro parity) — pick a title from the catalogue,
    choose the issue/return dates, and the librarian sees it in their queue. ── */
function BookRequestDialog({ open, onOpenChange, catalogue, studentId, schoolId, onDone }: {
  open: boolean; onOpenChange: (o: boolean) => void;
  catalogue: CatalogueBook[]; studentId: string; schoolId: string; onDone: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const defaultEnd = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  const [bookId, setBookId] = useState("");
  const [startAt, setStartAt] = useState(today);
  const [endAt, setEndAt] = useState(defaultEnd);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) { setBookId(""); setStartAt(today); setEndAt(defaultEnd); }
  }, [open]);

  const book = catalogue.find((b) => b.id === bookId) ?? null;

  async function submit() {
    if (!bookId) { toast({ title: "Choose a book" }); return; }
    if (!startAt || !endAt || endAt <= startAt) { toast({ title: "Check your dates", description: "The return date must be after the issue date." }); return; }
    setBusy(true);
    try {
      await apiPost(`/api/school/${schoolId}/ops/portal`, { action: "book-request.create", bookId, studentId, startAt, endAt });
      toast({ title: "Request sent", description: `"${book?.title}" — the librarian will confirm shortly.` });
      onOpenChange(false);
      onDone();
    } catch (e: any) {
      toast({ title: "Request failed", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><BookPlus className="size-4.5" /> Request a book</DialogTitle>
          <DialogDescription>Pick a title and when you&apos;d like it — the librarian issues it if a copy is on the shelf.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="space-y-1.5">
            <Label>Book *</Label>
            <Select value={bookId} onValueChange={setBookId}>
              <SelectTrigger><SelectValue placeholder="Choose from the catalogue…" /></SelectTrigger>
              <SelectContent className="max-h-64">
                {catalogue.map((b) => (
                  <SelectItem key={b.id} value={b.id} disabled={b.available < 1}>
                    {b.title} — {b.available < 1 ? "all copies out" : `${b.available} on shelf`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {book && <p className="text-[11px] text-muted-foreground">{book.author ?? "—"} · {book.category}</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Issue date</Label>
              <DateField value={startAt} onChange={(v) => setStartAt(v ?? "")} />
            </div>
            <div className="space-y-1.5">
              <Label>Return by</Label>
              <DateField value={endAt} onChange={(v) => setEndAt(v ?? "")} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={busy || !bookId} onClick={submit} className="gap-1.5">
            {busy ? "Sending…" : <><Send className="size-4" /> Send request</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Tile({ icon, label, value, sub, tone }: { icon: React.ReactNode; label: string; value: React.ReactNode; sub?: string; tone?: "good" | "danger" }) {
  return (
    <div className={`rounded-xl border bg-card p-4 ${tone === "danger" ? "border-destructive/30" : ""}`}>
      <div className="flex items-center justify-between"><span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>{icon}</div>
      <div className={`mt-1.5 text-xl font-bold tabular-nums ${tone === "danger" ? "text-destructive" : tone === "good" ? "text-emerald-600 dark:text-emerald-400" : ""}`}>{value}</div>
      <div className="text-[11px] text-muted-foreground truncate">{sub}</div>
    </div>
  );
}

function Mini({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "good" | "warn" | "bad" }) {
  return (
    <div className="rounded-lg border p-2.5 text-center">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={`text-lg font-bold tabular-nums ${tone === "good" ? "text-emerald-600 dark:text-emerald-400" : tone === "bad" ? "text-destructive" : tone === "warn" ? "text-amber-600" : ""}`}>{value}</div>
    </div>
  );
}

/* ── Online exams tab — the learner sits published papers for their class
    (iEduPro online_exam parity; MCQ + true/false + fill-in-the-blanks,
    auto-marked against the answer key; a countdown auto-submits) ── */
type PortalExam = {
  id: string; title: string; subjectName: string; description: string | null;
  classroom: string | null; classroomId: string | null; durationMins: number;
  status: string; questionCount: number; totalMarks: number;
  questions: { id: string; type: string; prompt: string; optionA: string | null; optionB: string | null; optionC: string | null; optionD: string | null }[];
  attempts: { studentId: string; score: number | null; max: number }[];
};

function StudentExams({ studentId, classroomId }: { studentId: string; classroomId: string | null }) {
  const { currentSchoolId } = useStore();
  const [exams, setExams] = useState<PortalExam[] | null>(null);
  const [sitting, setSitting] = useState<PortalExam | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [blankInputs, setBlankInputs] = useState<Record<string, string>>({});
  const [justScored, setJustScored] = useState<{ score: number; max: number } | null>(null);
  const [secsLeft, setSecsLeft] = useState<number | null>(null);
  const submittedRef = useRef(false);

  const load = () => {
    if (!currentSchoolId) return;
    apiGet<{ exams: PortalExam[] }>(`/api/school/${currentSchoolId}/ops/exams`)
      .then((d) => setExams(d.exams))
      .catch(() => setExams([]));
  };
  useEffect(() => { load(); }, [currentSchoolId]);

  /** open the paper: tell the server (live-monitor signal) and start the countdown */
  async function openPaper(e: PortalExam) {
    setSitting(e); setAnswers({}); setBlankInputs({}); setJustScored(null);
    submittedRef.current = false;
    setSecsLeft(e.durationMins * 60);
    apiPost(`/api/school/${currentSchoolId}/ops/exams`, { action: "start-attempt", examId: e.id, studentId }).catch(() => {});
  }

  /** assemble fill-blank inputs (one per blank) into comma-joined answer strings */
  function assembled(): Record<string, string> {
    const out = { ...answers };
    for (const q of sitting?.questions ?? []) {
      if (q.type !== "FILL_BLANKS") continue;
      const idx = String(sitting!.questions.indexOf(q));
      const blanks = q.prompt.split("-").length - 1;
      const words: string[] = [];
      for (let b = 0; b < blanks; b++) {
        const v = blankInputs[`${idx}:${b}`]?.trim();
        if (v) words.push(v);
      }
      out[idx] = words.join(",");
    }
    return out;
  }

  async function submit(auto = false) {
    if (!sitting || submittedRef.current) return;
    submittedRef.current = true;
    try {
      const res = await apiPost<any>(`/api/school/${currentSchoolId}/ops/exams`, {
        action: "submit-attempt", examId: sitting.id, studentId, answers: assembled(),
      });
      setJustScored({ score: res.score, max: res.max });
      setSitting(null);
      setAnswers({}); setBlankInputs({}); setSecsLeft(null);
      if (auto) toast({ title: "Time is up — your paper was submitted automatically" });
      load();
    } catch (e: any) {
      submittedRef.current = false;
      toast({ title: "Submit failed", description: e.message, variant: "destructive" });
    }
  }

  /* countdown — auto-submits at zero (iEduPro modal_time_out parity) */
  useEffect(() => {
    if (secsLeft == null || !sitting) return;
    const t = setTimeout(() => {
      if (secsLeft <= 0) submit(true);
      else setSecsLeft((s) => (s == null ? null : s - 1));
    }, 1000);
    return () => clearTimeout(t);
  }, [secsLeft, sitting]);

  if (!exams) return <LoadingBlock label="Loading exams…" />;
  const forMe = exams.filter((e) => e.status === "PUBLISHED" && (!e.classroomId || e.classroomId === classroomId));
  const answeredCount = () => {
    const a = assembled();
    return (sitting?.questions ?? []).filter((q, i) => a[String(i)] !== undefined && a[String(i)] !== "").length;
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Laptop className="size-4" /> Open exams</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {forMe.length ? forMe.map((e) => {
            const att = e.attempts[0];
            const done = att && att.score != null;
            return (
              <div key={e.id} className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium">{e.title}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {e.subjectName} · {e.classroom ?? "all classes"} · {e.questionCount} questions · {e.totalMarks} marks · {e.durationMins} min
                    {e.description ? ` · ${e.description}` : ""}
                  </div>
                </div>
                {done ? (
                  <Badge variant="secondary" className="gap-1"><CheckCircle2 className="size-3" /> submitted — {att!.score}/{att!.max}</Badge>
                ) : (
                  <Button size="sm" className="gap-1.5" onClick={() => openPaper(e)}><Send className="size-3.5" /> {att ? "Continue" : "Sit exam"}</Button>
                )}
              </div>
            );
          }) : <EmptyState title="No open exams" hint="Your teachers will publish online exams here." />}
        </CardContent>
      </Card>

      {justScored && (
        <Card className="border-emerald-300 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20">
          <CardContent className="pt-4 text-center">
            <div className="text-lg font-semibold">Medaase — submitted!</div>
            <div className="text-sm text-muted-foreground">You scored {justScored.score} of {justScored.max} ({Math.round((justScored.score / Math.max(1, justScored.max)) * 100)}%)</div>
          </CardContent>
        </Card>
      )}
      <Dialog open={!!sitting} onOpenChange={(o) => { if (!o) { setSitting(null); setAnswers({}); setBlankInputs({}); setSecsLeft(null); } }}>
        <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto nice-scroll">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-2 pr-8">
              <span className="truncate">{sitting?.title}</span>
              {secsLeft != null && (
                <span className={cn("text-xs font-bold tabular-nums px-2 py-1 rounded-full", secsLeft <= 60 ? "bg-red-100 text-red-700 animate-pulse" : "bg-secondary")}>
                  {Math.floor(secsLeft / 60)}:{String(secsLeft % 60).padStart(2, "0")}
                </span>
              )}
            </DialogTitle>
            <DialogDescription>
              {sitting?.subjectName} · {sitting?.questionCount} questions · {sitting?.totalMarks} marks · {sitting?.durationMins} minutes.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {(sitting?.questions ?? []).map((q, i) => (
              <div key={q.id} className="rounded-xl border p-3">
                {q.type === "FILL_BLANKS" ? (
                  <>
                    <div className="font-medium text-sm mb-2">
                      {i + 1}.{" "}
                      {q.prompt.split("-").map((part, j, all) => (
                        <span key={j}>
                          {part}
                          {j < all.length - 1 && (
                            <input
                              value={blankInputs[`${i}:${j}`] ?? ""}
                              onChange={(e) => setBlankInputs((b) => ({ ...b, [`${i}:${j}`]: e.target.value }))}
                              className="inline-block w-24 border-b-2 border-primary bg-transparent px-1 mx-1 text-center focus:outline-none"
                              placeholder="…"
                            />
                          )}
                        </span>
                      ))}
                    </div>
                    <div className="text-[11px] text-muted-foreground">Fill each blank — spelling counts, capital letters don&apos;t.</div>
                  </>
                ) : q.type === "TRUE_FALSE" ? (
                  <>
                    <div className="font-medium text-sm mb-2">{i + 1}. {q.prompt}</div>
                    <div className="grid grid-cols-2 gap-2">
                      {(["TRUE", "FALSE"] as const).map((v) => {
                        const picked = answers[String(i)] === v;
                        return (
                          <button
                            key={v}
                            onClick={() => setAnswers((a) => ({ ...a, [String(i)]: v }))}
                            className={cn(
                              "rounded-lg border p-2 text-left text-sm transition-colors",
                              picked ? "border-primary bg-primary/10 font-medium" : "hover:bg-secondary/50",
                            )}
                          >
                            {v === "TRUE" ? "True" : "False"}
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="font-medium text-sm mb-2">{i + 1}. {q.prompt}</div>
                    <div className="grid grid-cols-2 gap-2">
                      {(["A", "B", "C", "D"] as const).map((L) => {
                        const opt = (q as any)[`option${L}`] as string | null;
                        if (!opt) return null;
                        const picked = answers[String(i)] === L;
                        return (
                          <button
                            key={L}
                            onClick={() => setAnswers((a) => ({ ...a, [String(i)]: L }))}
                            className={cn(
                              "rounded-lg border p-2 text-left text-sm transition-colors",
                              picked ? "border-primary bg-primary/10 font-medium" : "hover:bg-secondary/50",
                            )}
                          >
                            <b className="mr-1.5">{L}.</b>{opt}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setSitting(null); setAnswers({}); setBlankInputs({}); setSecsLeft(null); }}>Cancel</Button>
            <Button className="gap-1.5" onClick={() => submit()} disabled={answeredCount() !== (sitting?.questions.length ?? 0)}>
              Submit {answeredCount()}/{sitting?.questions.length ?? 0}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ── wave 65 — Homework tab: the learner's own assignment list ──
   Read the teacher's instructions, confirm "I have done it" (late is flagged
   automatically after the due date), and see the score + teacher feedback
   once marking is done. Parents submit on the child's behalf from their own
   portal tab. */
function StudentHomework({ homework, studentId, onChanged }: {
  homework: HwLite[]; studentId: string; onChanged: () => void;
}) {
  const { currentSchoolId } = useStore();
  const [submitting, setSubmitting] = useState<HwLite | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const open = homework.filter((h) => h.status === "OPEN");
  const done = homework.filter((h) => h.status === "CLOSED" || h.myStatus === "GRADED" || h.myStatus === "SUBMITTED" || h.myStatus === "LATE");

  async function submitHw() {
    if (!submitting) return;
    setBusy(true);
    try {
      const r = await apiPost<{ status: string }>(`/api/school/${currentSchoolId}/ops/portal`, {
        action: "homework.self-submit", homeworkId: submitting.id, studentId, note,
      });
      toast({
        title: r.status === "LATE" ? "Submitted — marked late" : "Homework submitted",
        description: r.status === "LATE"
          ? "The due date has passed. Your teacher will still see it."
          : "Nice one — your teacher has been notified.",
      });
      setSubmitting(null); setNote(""); onChanged();
    } catch (e: any) {
      toast({ title: "Could not submit", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  const HW_CHIP: Record<string, string> = {
    PENDING: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
    SUBMITTED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    LATE: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
    GRADED: "bg-primary/15 text-primary border-primary/30",
    EXCUSED: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-300 border-zinc-500/30",
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Mini label="Outstanding" value={open.filter((h) => h.myStatus === "PENDING").length} tone={open.some((h) => h.myStatus === "PENDING") ? "warn" : "good"} />
        <Mini label="Handed in" value={homework.filter((h) => h.myStatus === "SUBMITTED" || h.myStatus === "LATE").length} tone="good" />
        <Mini label="Marked" value={homework.filter((h) => h.myStatus === "GRADED").length} />
      </div>

      {[open.length > 0 && "open", done.length > 0 && "done"].filter(Boolean).length === 0 && (
        <Card><CardContent className="py-8"><EmptyState icon={<BookPlus className="size-8" />} title="No homework yet" hint="When your teacher posts an assignment, it appears here." /></CardContent></Card>
      )}

      {open.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><PenLine className="size-4" /> Current assignments</CardTitle></CardHeader>
          <CardContent className="space-y-2.5">
            {open.map((h) => {
              const dueIn = Math.ceil((new Date(h.dueDate).getTime() - Date.now()) / 86400000);
              return (
                <div key={h.id} className="rounded-xl border p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant="secondary" className="text-[10px]">{h.subject}</Badge>
                        <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium", HW_CHIP[h.myStatus] ?? "")}>{h.myStatus.toLowerCase()}</span>
                      </div>
                      <div className="font-semibold leading-snug mt-1.5">{h.title}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">by {h.postedBy} · max {h.maxScore} marks</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={cn("text-[11px] font-semibold", h.overdue ? "text-destructive" : dueIn <= 1 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground")}>
                        {h.overdue ? "overdue" : dueIn <= 0 ? "due today" : dueIn === 1 ? "due tomorrow" : `due in ${dueIn}d`}
                      </div>
                      <div className="text-[10px] text-muted-foreground">{fmtDate(h.dueDate)}</div>
                    </div>
                  </div>
                  <p className="text-sm mt-2 rounded-lg bg-secondary/40 border p-2.5 whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto">{h.instructions}</p>
                  {h.myFeedback && (
                    <div className="mt-2 rounded-lg border border-primary/30 bg-primary/5 p-2.5 text-sm">
                      <span className="font-medium">Teacher: </span>{h.myFeedback}
                      {h.myScore != null && <Badge className="ml-2 bg-primary">{h.myScore}/{h.maxScore}</Badge>}
                    </div>
                  )}
                  {(h.myStatus === "PENDING") ? (
                    <Button size="sm" className="mt-2.5 gap-1.5" onClick={() => { setSubmitting(h); setNote(""); }}>
                      <CheckCircle2 className="size-3.5" /> I have done it
                    </Button>
                  ) : h.myNote ? (
                    <div className="text-[11px] text-muted-foreground mt-2">Your note: &ldquo;{h.myNote}&rdquo;</div>
                  ) : null}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {done.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Earlier work</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {done.map((h) => (
              <div key={h.id} className="flex items-center justify-between gap-3 rounded-lg border p-2.5">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{h.title}</div>
                  <div className="text-[11px] text-muted-foreground">{h.subject} · due {fmtDate(h.dueDate)}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium", HW_CHIP[h.myStatus] ?? "")}>{h.myStatus.toLowerCase()}</span>
                  {h.myScore != null && <span className="text-sm font-bold tabular-nums">{h.myScore}/{h.maxScore}</span>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Dialog open={!!submitting} onOpenChange={(o) => !o && setSubmitting(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><CheckCircle2 className="size-4.5" /> Confirm — {submitting?.title}</DialogTitle>
            <DialogDescription>
              Tell your teacher the work is done. Handing in after the due date is recorded as late.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label htmlFor="hw-note">Note for the teacher (optional)</Label>
            <Textarea id="hw-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="e.g. I finished all 10 sums; my exercise book is in my bag." />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubmitting(null)}>Not yet</Button>
            <Button onClick={submitHw} disabled={busy} className="gap-1.5">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />} Submit homework
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
