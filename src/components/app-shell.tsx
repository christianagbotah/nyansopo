"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useStore, hasSchoolScope, isAssociationRole, ROLE_LABELS, ModuleId, NavTarget } from "@/lib/store";
import { canModule, canAny, gateRole, ROLE_LEVELS, ROLE_LEVEL_LABELS } from "@/lib/rbac";
import { apiGet } from "@/lib/api";
import { PrintPortal } from "@/components/print-portal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { LogoMark, KenteStrip } from "@/components/brand";
import { cn } from "@/lib/utils";
import { initials, fmtAgo } from "@/lib/format";
import { packPurge } from "@/lib/offline-pack";
import { toast } from "@/hooks/use-toast";
import { flushQueue } from "@/lib/api";
import { NotificationBell } from "@/components/notification-bell";
import { CommandPalette } from "@/components/command-palette";
import { MetroMenu, MetroEdgeTrigger } from "@/components/metro-menu";
import { HelpCenter } from "@/components/help-center";
import { PAGE_INDEX, type PageEntry } from "@/lib/page-index";
import { PageTransition } from "@/components/motion";

/* Wave 33 — modules lazy-load (next/dynamic): only the active module's chunk
   compiles in dev (the 4 GB sandbox OOM-killed next-server when the whole
   graph built on first paint) and each module splits into its own production
   chunk. Render sites are untouched — every usage is still <Dashboard />. */
function ModuleSkeleton() {
  return (
    <div className="space-y-4 py-8">
      <div className="h-8 w-64 animate-pulse rounded-md bg-muted" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />)}
      </div>
      <div className="h-64 animate-pulse rounded-lg bg-muted" />
    </div>
  );
}
const Dashboard = dynamic(() => import("@/components/modules/dashboard").then((m: any) => m.Dashboard), { loading: () => <ModuleSkeleton /> });
const Students = dynamic(() => import("@/components/modules/students").then((m: any) => m.Students), { loading: () => <ModuleSkeleton /> });
const Admissions = dynamic(() => import("@/components/modules/admissions").then((m: any) => m.Admissions), { loading: () => <ModuleSkeleton /> });
const Fees = dynamic(() => import("@/components/modules/fees").then((m: any) => m.Fees), { loading: () => <ModuleSkeleton /> });
const Attendance = dynamic(() => import("@/components/modules/attendance").then((m: any) => m.Attendance), { loading: () => <ModuleSkeleton /> });
const Gradebook = dynamic(() => import("@/components/modules/gradebook").then((m: any) => m.Gradebook), { loading: () => <ModuleSkeleton /> });
const Curriculum = dynamic(() => import("@/components/modules/curriculum").then((m: any) => m.Curriculum), { loading: () => <ModuleSkeleton /> });
const Classes = dynamic(() => import("@/components/modules/classes").then((m: any) => m.Classes), { loading: () => <ModuleSkeleton /> });
const Reports = dynamic(() => import("@/components/modules/reports").then((m: any) => m.Reports), { loading: () => <ModuleSkeleton /> });
const BranchConsole = dynamic(() => import("@/components/modules/branch-console").then((m: any) => m.BranchConsole), { loading: () => <ModuleSkeleton /> });
const AiCenter = dynamic(() => import("@/components/modules/ai-center").then((m: any) => m.AiCenter), { loading: () => <ModuleSkeleton /> });
const AssociationPortal = dynamic(() => import("@/components/modules/association-portal").then((m: any) => m.AssociationPortal), { loading: () => <ModuleSkeleton /> });
const Settings = dynamic(() => import("@/components/modules/settings").then((m: any) => m.Settings), { loading: () => <ModuleSkeleton /> });
const DailyServices = dynamic(() => import("@/components/modules/daily-services").then((m: any) => m.DailyServices), { loading: () => <ModuleSkeleton /> });
const MomoPayments = dynamic(() => import("@/components/modules/momo-payments").then((m: any) => m.MomoPayments), { loading: () => <ModuleSkeleton /> });
const Transportation = dynamic(() => import("@/components/modules/transport").then((m: any) => m.Transportation), { loading: () => <ModuleSkeleton /> });
const SmsCenter = dynamic(() => import("@/components/modules/sms-center").then((m: any) => m.SmsCenter), { loading: () => <ModuleSkeleton /> });
const Accounts = dynamic(() => import("@/components/modules/accounts").then((m: any) => m.Accounts), { loading: () => <ModuleSkeleton /> });
const Budgets = dynamic(() => import("@/components/modules/budgets").then((m: any) => m.Budgets), { loading: () => <ModuleSkeleton /> });
const Results = dynamic(() => import("@/components/modules/results").then((m: any) => m.Results), { loading: () => <ModuleSkeleton /> });
const Messages = dynamic(() => import("@/components/modules/messages").then((m: any) => m.Messages), { loading: () => <ModuleSkeleton /> });
const Payroll = dynamic(() => import("@/components/modules/payroll").then((m: any) => m.Payroll), { loading: () => <ModuleSkeleton /> });
const Inventory = dynamic(() => import("@/components/modules/inventory").then((m: any) => m.Inventory), { loading: () => <ModuleSkeleton /> });
const Finance = dynamic(() => import("@/components/modules/finance").then((m: any) => m.Finance), { loading: () => <ModuleSkeleton /> });
const LibraryPortal = dynamic(() => import("@/components/modules/library-portal").then((m: any) => m.LibraryPortal), { loading: () => <ModuleSkeleton /> });
const ShopPortal = dynamic(() => import("@/components/modules/shop-portal").then((m: any) => m.ShopPortal), { loading: () => <ModuleSkeleton /> });
const OnlineExams = dynamic(() => import("@/components/modules/online-exams").then((m: any) => m.OnlineExams), { loading: () => <ModuleSkeleton /> });
const RbacConsole = dynamic(() => import("@/components/modules/rbac-console").then((m: any) => m.RbacConsole), { loading: () => <ModuleSkeleton /> });
const CashierConsole = dynamic(() => import("@/components/modules/cashier-console").then((m: any) => m.CashierConsole), { loading: () => <ModuleSkeleton /> });
const ConductorPortal = dynamic(() => import("@/components/modules/conductor-portal").then((m: any) => m.ConductorPortal), { loading: () => <ModuleSkeleton /> });
const StaffPortal = dynamic(() => import("@/components/modules/staff-portal").then((m: any) => m.StaffPortal), { loading: () => <ModuleSkeleton /> });
const ParentPortal = dynamic<{ target?: NavTarget }>(() => import("@/components/modules/parent-portal").then((m: any) => m.ParentPortal), { loading: () => <ModuleSkeleton /> });
const StudentPortal = dynamic<{ target?: NavTarget }>(() => import("@/components/modules/student-portal").then((m: any) => m.StudentPortal), { loading: () => <ModuleSkeleton /> });
const Boarding = dynamic(() => import("@/components/modules/boarding").then((m: any) => m.Boarding), { loading: () => <ModuleSkeleton /> });
const Discipline = dynamic(() => import("@/components/modules/discipline").then((m: any) => m.Discipline), { loading: () => <ModuleSkeleton /> });
const Health = dynamic(() => import("@/components/modules/health").then((m: any) => m.Health), { loading: () => <ModuleSkeleton /> });
const Counsel = dynamic(() => import("@/components/modules/counsel").then((m: any) => m.Counsel), { loading: () => <ModuleSkeleton /> });
const Clubs = dynamic(() => import("@/components/modules/clubs").then((m: any) => m.Clubs), { loading: () => <ModuleSkeleton /> });
const StaffDaily = dynamic(() => import("@/components/modules/staff-daily").then((m: any) => m.StaffDaily), { loading: () => <ModuleSkeleton /> });
const BiometricDevices = dynamic(() => import("@/components/modules/biometric-devices").then((m: any) => m.BiometricDevices), { loading: () => <ModuleSkeleton /> });
const CampusCameras = dynamic(() => import("@/components/modules/cctv").then((m: any) => m.CampusCameras), { loading: () => <ModuleSkeleton /> });
const CommandCenter = dynamic(() => import("@/components/modules/command-center").then((m: any) => m.CommandCenter), { loading: () => <ModuleSkeleton /> });
const StaffAppraisals = dynamic(() => import("@/components/modules/appraisal").then((m: any) => m.StaffAppraisals), { loading: () => <ModuleSkeleton /> });
const TimetableIntel = dynamic(() => import("@/components/modules/timetable-intel").then((m: any) => m.TimetableIntel), { loading: () => <ModuleSkeleton /> });
const FrontOffice = dynamic(() => import("@/components/modules/front-office").then((m: any) => m.FrontOffice), { loading: () => <ModuleSkeleton /> });
const Certificates = dynamic(() => import("@/components/modules/certificates").then((m: any) => m.Certificates), { loading: () => <ModuleSkeleton /> });
const Alumni = dynamic(() => import("@/components/modules/alumni").then((m: any) => m.Alumni), { loading: () => <ModuleSkeleton /> });
const AuditTrail = dynamic(() => import("@/components/modules/audit").then((m: any) => m.AuditTrail), { loading: () => <ModuleSkeleton /> });
const SyncCenter = dynamic(() => import("@/components/modules/sync-center").then((m: any) => m.SyncCenter), { loading: () => <ModuleSkeleton /> });
const Website = dynamic(() => import("@/components/modules/website").then((m: any) => m.Website), { loading: () => <ModuleSkeleton /> });
const Siren = dynamic(() => import("@/components/modules/siren").then((m: any) => m.Siren), { loading: () => <ModuleSkeleton /> });
const SirenTicker = dynamic<{ schoolId: string | null }>(() => import("@/components/modules/siren").then((m: any) => m.SirenTicker), { ssr: false });
const AiCopilot = dynamic(() => import("@/components/owner-assistant").then((m: any) => m.AiCopilot), { ssr: false });
const Waec = dynamic(() => import("@/components/modules/waec").then((m: any) => m.Waec), { loading: () => <ModuleSkeleton /> });
const StaffCpd = dynamic(() => import("@/components/modules/staff-cpd").then((m: any) => m.StaffCpd), { loading: () => <ModuleSkeleton /> });
const Emis = dynamic(() => import("@/components/modules/emis").then((m: any) => m.Emis), { loading: () => <ModuleSkeleton /> });
const Office = dynamic(() => import("@/components/modules/office").then((m: any) => m.Office), { loading: () => <ModuleSkeleton /> });
const Homework = dynamic(() => import("@/components/modules/homework").then((m: any) => m.HomeworkModule), { loading: () => <ModuleSkeleton /> });
const EarlyWarning = dynamic(() => import("@/components/modules/early-warning").then((m: any) => m.EarlyWarning), { loading: () => <ModuleSkeleton /> });
const SaasBilling = dynamic(() => import("@/components/modules/saas-billing").then((m: any) => m.SaasBilling), { loading: () => <ModuleSkeleton /> });
const ProviderSettings = dynamic(() => import("@/components/modules/provider-settings").then((m: any) => m.ProviderSettings), { loading: () => <ModuleSkeleton /> });
const SetupWizard = dynamic(() => import("@/components/modules/setup").then((m: any) => m.SetupWizard), { loading: () => <ModuleSkeleton /> });
import { applyThemeToDOM, type SchoolTheme } from "@/lib/theme";
import { sortClassrooms } from "@/lib/classes";
import {
  LayoutDashboard, Users, Banknote, CalendarCheck, ClipboardList, GraduationCap, ArrowLeftRight, Building2,
  BrainCircuit, Settings as SettingsIcon, Landmark, Menu, CloudOff, Cloud, RefreshCcw, LogOut, Moon, Sun, Sparkles,
  Download, ChevronDown, ChevronRight, School, MessageSquareText, UtensilsCrossed, Bus, Smartphone, Calculator, Package, PieChart, LayoutList,
  BookOpen, ShieldCheck, Receipt, Route, UserRound, Home, Laptop, BedDouble, NotebookPen, Search, LayoutGrid, SmartphoneNfc,
  QrCode, UserPlus, Printer, Wallet, BarChart3, CalendarDays, HandCoins, FileWarning, ListChecks, ScanLine, ClipboardPen, Percent,
  PanelLeftClose, PanelLeftOpen, Palette, SlidersHorizontal, Archive, FileText, BookMarked, Target, PiggyBank, Award, IdCard,
  MessagesSquare, Landmark as LedgerIcon, DatabaseBackup, Gavel, HeartPulse, Stethoscope, Ruler, Trophy, Footprints,
  DoorOpen, CalendarClock, FileBadge, History, Truck, AlarmClock, Globe, BadgeCheck, ClipboardCheck,
  BookPlus, HandHeart, Store, Radar, BadgePercent, CreditCard, KeyRound, Rocket, ScrollText, Megaphone,
  UsersRound, CircleHelp, Fingerprint, Cctv, Gauge,
} from "lucide-react";

type NavLeaf = { id: string; label: string; icon?: any; target?: NavTarget };
type NavChild = NavLeaf & { children?: NavLeaf[] };
type NavItem = { id: ModuleId; label: string; icon: any; section?: string; target?: NavTarget; children?: NavChild[] };

/* permission-based navigation (RBAC): each module is gated by the session's
   effective permissions — role defaults plus any per-user overrides from the
   Users & Access console. iEduPro admin levels 1–5 map onto the same rules. */
const SCHOOL_NAV: NavItem[] = [
  { id: "command", label: "Command Center", icon: Gauge, section: "Overview" },
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, section: "Overview" },
  { id: "cashier", label: "Cashier Console", icon: Receipt, section: "Overview" },
  { id: "conductor", label: "Conductor Portal", icon: Route, section: "Overview" },
  { id: "students", label: "Students", icon: Users, section: "People" },
  { id: "admissions", label: "Admissions & Transfers", icon: ArrowLeftRight, section: "People" },
  { id: "staffduty", label: "Staff Attendance & Duty", icon: Footprints, section: "People" },
  { id: "biometric", label: "Attendance Devices", icon: Fingerprint, section: "People" },
  { id: "staffcpd", label: "NTC Licences & CPD", icon: BadgeCheck, section: "People" },
  { id: "appraisal", label: "Staff Appraisals", icon: ClipboardCheck, section: "People" },
  { id: "frontoffice", label: "Front Office", icon: DoorOpen, section: "People" },
  { id: "fees", label: "Fees & Billing", icon: Banknote, section: "Finance" },
  { id: "momo", label: "MoMo & Payment Links", icon: SmartphoneNfc, section: "Finance" },
  { id: "daily", label: "Daily Services & Tuck", icon: UtensilsCrossed, section: "Finance" },
  { id: "transport", label: "Transportation", icon: Bus, section: "Finance" },
  { id: "boarding", label: "Boarding Houses", icon: BedDouble, section: "Facilities" },
  { id: "cctv", label: "Campus Cameras", icon: Cctv, section: "Facilities" },
  { id: "payroll", label: "HR & Payroll", icon: Calculator, section: "Finance" },
  { id: "inventory", label: "Inventory & Stores", icon: Package, section: "Finance" },
  { id: "shop", label: "School Shop", icon: Store, section: "Finance" },
  { id: "finance", label: "Finance & Analytics", icon: PieChart, section: "Finance" },
  { id: "accounts", label: "Accounts & Ledger", icon: LedgerIcon, section: "Finance" },
  { id: "budget", label: "Budgets & Fiscal Years", icon: PiggyBank, section: "Finance" },
  { id: "attendance", label: "Attendance", icon: CalendarCheck, section: "Academic" },
  { id: "discipline", label: "Discipline & Conduct", icon: Gavel, section: "Academic" },
  { id: "health", label: "Health & Sick Bay", icon: HeartPulse, section: "Academic" },
  { id: "counsel", label: "Guidance & Counselling", icon: HandHeart, section: "Academic" },
  { id: "clubs", label: "Clubs & Societies", icon: Trophy, section: "Academic" },
  { id: "classes", label: "Classes & Timetable", icon: LayoutList, section: "Academic" },
  { id: "timetable", label: "Timetable Intelligence", icon: CalendarClock, section: "Academic" },
  { id: "gradebook", label: "Gradebook", icon: ClipboardList, section: "Academic" },
  { id: "homework", label: "Homework & Assignments", icon: BookPlus, section: "Academic" },
  { id: "results", label: "Results & Report Cards", icon: Award, section: "Academic" },
  { id: "radar", label: "Early-Warning Radar", icon: Radar, section: "Academic" },
  { id: "certificates", label: "Certificates & Documents", icon: FileBadge, section: "Academic" },
  { id: "alumni", label: "Graduation Center", icon: UsersRound, section: "Academic" },
  { id: "curriculum", label: "Curriculum & Notes", icon: NotebookPen, section: "Academic" },
  { id: "reports", label: "Exams & Reports", icon: GraduationCap, section: "Academic" },
  { id: "exams", label: "Online Exams", icon: Laptop, section: "Academic" },
  { id: "waec", label: "WAEC Candidacy", icon: IdCard, section: "Academic" },
  { id: "library", label: "Library", icon: BookOpen, section: "Academic" },
  { id: "sms", label: "SMS Centre", icon: Smartphone, section: "Communication" },
  { id: "messages", label: "Messages", icon: MessagesSquare, section: "Communication" },
  { id: "ai", label: "AI Assistant", icon: BrainCircuit, section: "Support" },
  { id: "staffhub", label: "My Staff Portal", icon: UserRound, section: "Support" },
  { id: "website", label: "Website", icon: Globe, section: "Support" },
  { id: "siren", label: "Siren & Bells", icon: AlarmClock, section: "Support" },
  { id: "office", label: "Office Suite", icon: FileText, section: "Support" },
  { id: "settings", label: "Settings", icon: SettingsIcon, section: "Support" },
  { id: "rbac", label: "Users & Access", icon: ShieldCheck, section: "Support" },
  { id: "audit", label: "Audit Trail", icon: History, section: "Support" },
  { id: "emis", label: "EMIS Returns", icon: ClipboardCheck, section: "Support" },
  { id: "sync", label: "Sync Center", icon: RefreshCcw, section: "Support" },
];

/* wave 85 — the parent portal's grouped navigation lives IN the app sidebar
   (ONE menu, not two): every entry opens the portal module with a tab target
   the page renders. Groups mirror the report-folder layout — Home, Family,
   Academics, Finance, School life — replacing the flat "Parent Portal" link
   plus the second in-page sidebar/pill-bar. Transport is always offered;
   non-riding children see a "not enrolled" note on the section. */
const PARENT_MENU: NavItem[] = [
  { id: "portal", label: "Overview", icon: Home, section: "Home", target: { tab: "overview" } },
  { id: "portal", label: "My children", icon: Users, section: "Family", target: { tab: "children" } },
  { id: "portal", label: "Teachers", icon: School, section: "Family", target: { tab: "teachers" } },
  { id: "portal", label: "Homework", icon: BookPlus, section: "Academics", target: { tab: "homework" } },
  { id: "portal", label: "Exams", icon: CalendarDays, section: "Academics", target: { tab: "exams" } },
  { id: "portal", label: "Assessment reports", icon: BarChart3, section: "Academics", target: { tab: "assessment" } },
  { id: "portal", label: "Attendance", icon: CalendarCheck, section: "Academics", target: { tab: "attendance" } },
  { id: "portal", label: "Fees & payments", icon: Wallet, section: "Finance", target: { tab: "fees" } },
  { id: "portal", label: "Scholarships & discounts", icon: BadgePercent, section: "Finance", target: { tab: "discounts" } },
  { id: "portal", label: "Library", icon: BookOpen, section: "School life", target: { tab: "library" } },
  { id: "portal", label: "Meals & dining", icon: UtensilsCrossed, section: "School life", target: { tab: "meals" } },
  { id: "portal", label: "Transport", icon: Bus, section: "School life", target: { tab: "transport" } },
  { id: "portal", label: "School shop", icon: Store, section: "School life", target: { tab: "shop" } },
  { id: "portal", label: "Messages", icon: MessageSquareText, section: "School life", target: { tab: "messages" } },
];

/* wave 87 — the learner portal gets the same grouped navigation the parent
   portal has (ONE menu): every entry opens the learner module with a tab
   target. Groups mirror the portal's own tabs — Home, Academics, School life,
   Me. iEduPro parity: every page on the legacy student sidebar (subjects,
   teachers, invoices/payment, study material, syllabus, transport,
   noticeboard, account) is a first-class menu item here too. */
const STUDENT_MENU: NavItem[] = [
  { id: "campus", label: "Overview", icon: Home, section: "Home", target: { tab: "overview" } },
  { id: "campus", label: "Homework", icon: BookPlus, section: "Academics", target: { tab: "homework" } },
  { id: "campus", label: "Timetable", icon: CalendarDays, section: "Academics", target: { tab: "timetable" } },
  { id: "campus", label: "Subjects", icon: BookOpen, section: "Academics", target: { tab: "subjects" } },
  { id: "campus", label: "My teachers", icon: Users, section: "Academics", target: { tab: "teachers" } },
  { id: "campus", label: "My results", icon: GraduationCap, section: "Academics", target: { tab: "results" } },
  { id: "campus", label: "Attendance", icon: CalendarCheck, section: "Academics", target: { tab: "attendance" } },
  { id: "campus", label: "Online exams", icon: Laptop, section: "Academics", target: { tab: "exams" } },
  { id: "campus", label: "Study material", icon: FileText, section: "Academics", target: { tab: "studymaterial" } },
  { id: "campus", label: "Syllabus", icon: ScrollText, section: "Academics", target: { tab: "syllabus" } },
  { id: "campus", label: "Fees & receipts", icon: Wallet, section: "School life", target: { tab: "fees" } },
  { id: "campus", label: "Library", icon: BookOpen, section: "School life", target: { tab: "library" } },
  { id: "campus", label: "Transport", icon: Bus, section: "School life", target: { tab: "transport" } },
  { id: "campus", label: "Noticeboard", icon: Megaphone, section: "School life", target: { tab: "noticeboard" } },
  { id: "campus", label: "Messages", icon: MessageSquareText, section: "School life", target: { tab: "messages" } },
  { id: "campus", label: "My account", icon: UserRound, section: "Me", target: { tab: "account" } },
];

/* iEduPro level bands — classroom gradeLevel → the CI3 class groups
   (CRECHE / NURSERY / KG / BASIC / JHS …), in the canonical order. */
type LevelBand = { key: string; label: string; match: (grade: string, stage?: string | null) => boolean };
const LEVEL_BANDS: LevelBand[] = [
  { key: "CRECHE", label: "Creche & Nursery", match: (g) => /^(CRECHE|NURSERY|CR|PLAY)/i.test(g) || /^B0/.test(g) },
  { key: "KG", label: "Kindergarten (KG)", match: (g, s) => /KG/i.test(g) || /kindergarten/i.test(s ?? "") },
  { key: "PRIMARY", label: "Primary (B1–B6)", match: (g) => /^B[1-6]$/.test(g.trim()) || /^YEAR [1-6]$|^Y[1-6]$/i.test(g.trim()) || /^PYP [1-6]$/i.test(g.trim()) },
  { key: "JHS", label: "Junior High (B7–B9)", match: (g) => /^B[7-9]$/.test(g.trim()) || /^JHS/i.test(g) },
  { key: "SENIOR", label: "Senior (Y10+)", match: (g) => /^YEAR (1[0-3])$|^Y1[0-3]$/i.test(g.trim()) || /MYP [4-5]/i.test(g.trim()) },
];
const bandOf = (grade: string, stage?: string | null): LevelBand =>
  LEVEL_BANDS.find((b) => b.match(grade, stage)) ?? { key: "OTHER", label: "Other classes", match: () => false };

function levelGroups(classrooms: { id: string; name: string; grade: string; stage?: string | null }[]): { band: string; label: string; classes: { id: string; name: string }[] }[] {
  const byBand = new Map<string, { label: string; classes: { id: string; name: string }[] }>();
  // CI3 getFullClassList ordering: Creche → Nursery → KG → Basic 1..6 → JHS → int'l
  for (const c of sortClassrooms(classrooms.map((x) => ({ ...x, gradeLevel: x.grade })))) {
    const band = bandOf(c.grade, c.stage);
    const e = byBand.get(band.key) ?? { label: band.label, classes: [] };
    e.classes.push({ id: c.id, name: c.name });
    byBand.set(band.key, e);
  }
  // canonical CI3 order: Creche → KG → Primary → JHS → Senior → other
  const rank = (key: string) => (LEVEL_BANDS.findIndex((b) => b.key === key) + 1) || (LEVEL_BANDS.length + 1);
  return [...byBand.entries()]
    .sort((a, b) => rank(a[0]) - rank(b[0]))
    .map(([band, v]) => ({ band, label: v.label, classes: v.classes }));
}

function NavList({ items, current, target, onSelect }: { items: NavItem[]; current: ModuleId; target: NavTarget; onSelect: (m: ModuleId, t?: NavTarget) => void }) {
  // group consecutive items by section
  const groups: { section?: string; items: NavItem[] }[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.section === item.section) last.items.push(item);
    else groups.push({ section: item.section, items: [item] });
  }
  return (
    <nav aria-label="Main navigation" className="flex-1 space-y-1 px-3 py-4 overflow-y-auto nice-scroll">
      {groups.map((g, gi) => (
        <div key={gi}>
          {g.section && (
            <div className="pt-3 pb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/40">{g.section}</div>
          )}
          {g.items.map((item) => (
            <NavNode key={`${item.id}-${item.target?.tab ?? ""}`} item={item} current={current} target={target} onSelect={onSelect} />
          ))}
        </div>
      ))}
    </nav>
  );
}

/* one top-level entry — renders its children (level 2) and grandchildren
   (level 3) as collapsible branches, iEduPro navigation.php style:
   parent → child menu → per-class grandchild links */
function NavNode({ item, current, target, onSelect }: { item: NavItem; current: ModuleId; target: NavTarget; onSelect: (m: ModuleId, t?: NavTarget) => void }) {
  /* tri-state open: null = follow the active branch (auto-expand on deep
     links), true/false = the user's explicit choice */
  const [open, setOpen] = useState<boolean | null>(null);
  const branchContainsActive = !!item.children?.some(
    (c) => (current === item.id && (!c.target || (!c.target.tab && !c.target.classroomId))) ||
      (current === item.id && c.target && ((c.target.tab && target?.tab === c.target.tab) || (c.target.classroomId && target?.classroomId === c.target.classroomId))) ||
      c.children?.some((g) => current === item.id && g.target?.classroomId && target?.classroomId === g.target.classroomId),
  );
  const expanded = open ?? branchContainsActive;
  const isPlainLink = !item.children?.length;
  /* wave 85 — flat links carrying a tab target (the parent portal menu) light
     up only on their own tab; "overview" is the portal's default landing
     section, so it also matches a cleared target. Branch items keep the old
     rule (highlight on the module root only). */
  const tabMatch = !item.target?.tab || (target?.tab ?? "overview") === item.target.tab;
  const active = current === item.id && (isPlainLink ? tabMatch : !target);
  return (
    <div>
      <button
        onClick={() => (isPlainLink ? onSelect(item.id, item.target) : setOpen(!expanded))}
        aria-expanded={isPlainLink ? undefined : expanded}
        aria-current={isPlainLink && active ? "page" : undefined}
        className={cn(
          "group relative w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all text-left",
          active
            ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
            : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground hover:translate-x-0.5",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "absolute left-0 top-1/2 -translate-y-1/2 h-0 w-[3px] rounded-full transition-all duration-200",
            active ? "h-5 opacity-100" : "opacity-0 group-hover:h-3 group-hover:opacity-60",
          )}
          style={{ background: "linear-gradient(180deg, var(--theme-primary), var(--theme-accent))" }}
        />
        <item.icon className="size-4.5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
        <span className="truncate">{item.label}</span>
        {item.id === "admissions" && <Badge className="ml-auto bg-red-600 text-[10px] px-1.5">demo</Badge>}
        {!isPlainLink && (
          <ChevronRight className={cn("ml-auto size-3.5 shrink-0 transition-transform", expanded && "rotate-90")} />
        )}
      </button>
      {expanded && !!item.children?.length && (
        <ul className="mt-0.5 mb-1 ml-4 space-y-0.5 border-l border-sidebar-border/60 pl-2">
          {item.children.map((c) =>
            c.children?.length ? (
              <li key={c.id}>
                <div className="px-2 pt-1.5 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/40">{c.label}</div>
                <ul className="space-y-0.5">
                  {c.children.map((g) => (
                    <li key={g.id}>
                      <button
                        onClick={() => onSelect(item.id, g.target)}
                        className={cn(
                          "w-full text-left rounded-md px-2.5 py-1.5 text-[12.5px] transition-colors truncate",
                          current === item.id && target?.classroomId === g.target?.classroomId && g.target?.classroomId
                            ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                            : "text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground",
                        )}
                        title={g.label}
                      >
                        {g.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            ) : (
              <li key={c.id}>
                <button
                  onClick={() => onSelect(item.id, c.target)}
                  className={cn(
                    "w-full text-left rounded-md px-2.5 py-1.5 text-[13px] transition-colors truncate flex items-center gap-2",
                    current === item.id && ((!c.target && !target) || (c.target?.tab && target?.tab === c.target.tab) || (!c.target?.tab && !c.target?.classroomId && !target))
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground",
                  )}
                  title={c.label}
                >
                  {c.icon && <c.icon className="size-3.5 shrink-0" />}
                  <span className="truncate">{c.label}</span>
                </button>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}

/* installable-PWA prompt (Chrome/Edge/Android). iOS Safari never fires
   beforeinstallprompt — it gets a Share -> Add to Home Screen hint instead. */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export function AppShell() {
  const { session, schools, currentSchoolId, setCurrentSchool, module, navTarget, cashierTab, setModule, online, queue, syncing, packAt, logout, setAiOpen, planModules, planName, planStatus } = useStore();
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window === "undefined") return "light";
    return ((localStorage.getItem("theme") as "light" | "dark") ?? "light");
  });
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  /* iOS Safari never fires beforeinstallprompt — the manual Share -> Add to
     Home Screen path is offered instead (hidden once standalone). Fixed at
     launch, so a lazy initializer is enough (no setState-in-effect). */
  const [iosSafari] = useState(() => {
    if (typeof window === "undefined") return false;
    const nav = navigator as Navigator & { standalone?: boolean };
    return /iphone|ipad|ipod/i.test(navigator.userAgent) && !nav.standalone;
  });
  const [navOpen, setNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  /* wave 123 — the Help Center drawer (button in the topbar + F1 anywhere) */
  const [helpOpen, setHelpOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F1") { e.preventDefault(); setHelpOpen(true); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  const [metroOpen, setMetroOpen] = useState(false);
  /* sidebar rail: "auto" collapses only on the fee collection portal
     (Cashier › Collection portal — the CI3 portal is a full-width console),
     "open"/"closed" is the user's manual pin — persisted so the workspace
     stays how they left it */
  const [rail, setRail] = useState<"auto" | "open" | "closed">(() => {
    if (typeof window === "undefined") return "auto";
    return ((localStorage.getItem("sidebar-rail") as "auto" | "open" | "closed") ?? "auto");
  });
  useEffect(() => { localStorage.setItem("sidebar-rail", rail); }, [rail]);
  const railCollapsed = rail === "closed" || (rail === "auto" && module === "cashier" && cashierTab === "collect");
  /* iEduPro nested navigation: class directory for the level bands
     (Students → level → class; Classes → level → class timetable). Loaded
     from the settings resource of the active school. */
  const [classrooms, setClassrooms] = useState<{ id: string; name: string; grade: string; stage?: string | null }[]>([]);

  useEffect(() => {
    if (!currentSchoolId || !session) return;
    if (!(canModule(session.role, session.permissions, "students") || canModule(session.role, session.permissions, "classes"))) return;
    apiGet<any>(`/api/school/${currentSchoolId}/settings`)
      .then((d) => setClassrooms(d.classrooms ?? []))
      .catch(() => setClassrooms([]));
  }, [currentSchoolId, session?.id, session?.role, session?.permissions]);

  const currentSchool = useMemo(() => schools.find((s) => s.id === currentSchoolId) ?? null, [schools, currentSchoolId]);
  const assocScope = isAssociationRole(session?.role);
  const isGroupOwner = session?.role === "GROUP_OWNER";
  const roleLevel = session ? (session.roleLevel ?? ROLE_LEVELS[session.role]) : undefined;
  /* module-gating role: custom backoffice roles behave like SCHOOL_ADMIN for
     the hard role gates (dashboard) — everything else is permission-list-gated */
  const gatingRole = gateRole(session);

  /* wave 146 — onboarding lock: while the CURRENT school hasn't finished the
     post-signup wizard, its admins see ONLY Setup & Import (sidebar, command
     palette, content). The full admin dashboard unlocks when they finish or
     skip setup. Other roles, operators and onboarded schools are unaffected. */
  const onboarding =
    ["GROUP_OWNER", "SUPER_ADMIN", "SCHOOL_ADMIN"].includes(session?.role ?? "") &&
    (currentSchool ?? schools[0] ?? null)?.onboarded === false;

  /* ── wave 90 — subscription state for the soft-enforcement banner ── */
  const [saasBanner, setSaasBanner] = useState<{ enforcement: string; title: string; detail: string } | null>(null);
  const bannerRoles = ["GROUP_OWNER", "SYSTEM_ADMIN", "SUPER_ADMIN", "SCHOOL_ADMIN"];
  useEffect(() => {
    if (!currentSchoolId || !session || !bannerRoles.includes(session.role)) return;
    let alive = true;
    apiGet<{ state: any }>(`/api/saas/state?schoolId=${currentSchoolId}`)
      .then(({ state }) => {
        if (!alive) return;
        if (!state || state.enforcement === "ok") { setSaasBanner(null); return; }
        const plan = state.planName ?? "Trial";
        const end = state.periodEnd ? new Date(state.periodEnd).toLocaleDateString("en-GH", { day: "numeric", month: "short" }) : "";
        const grace = state.graceUntil ? new Date(state.graceUntil).toLocaleDateString("en-GH", { day: "numeric", month: "short" }) : "";
        setSaasBanner(
          state.enforcement === "trial"
            ? { enforcement: "trial", title: `${plan} trial — ${state.daysLeft} day${state.daysLeft === 1 ? "" : "s"} left`, detail: `Trial ends ${end}. Activate a plan in Platform Billing to keep going.` }
            : state.enforcement === "grace"
              ? { enforcement: "grace", title: "Subscription past due", detail: `Settle the ${state.termLabel} invoice — grace until ${grace}.` }
              : { enforcement: "expired", title: "Subscription expired", detail: "Renew in Platform Billing to restore full access." },
        );
      })
      .catch(() => { if (alive) setSaasBanner(null); });
    return () => { alive = false; };
  }, [currentSchoolId, session?.role, module]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("theme", theme);
  }, [theme]);

  /* ── school theming (CI3 app_theme parity): load the school's colours and
     paint the whole shell — top bar, sidebar, buttons, modal headers, charts.
     Falls back to the Nyansapo brand when no theme row exists. ── */
  useEffect(() => {
    if (!currentSchoolId || !session) return;
    apiGet<{ theme: SchoolTheme }>(`/api/school/${currentSchoolId}/ops/theme`)
      .then((d) => { if (d?.theme) applyThemeToDOM(d.theme); })
      .catch(() => null);
  }, [currentSchoolId, session?.id]);

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setInstallEvent(e as InstallPromptEvent); };
    const onInstalled = () => setInstallEvent(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function promptInstall() {
    if (!installEvent) return;
    installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice?.outcome === "accepted") {
      toast({ title: "Installed", description: "Find Nyansapo on your home screen or desktop." });
    }
    setInstallEvent(null);
  }

  function hintIOSInstall() {
    toast({ title: "Add to Home Screen", description: "In Safari, tap Share, then choose Add to Home Screen to install Nyansapo." });
  }

  function toggleTheme() {
    setTheme(theme === "light" ? "dark" : "light");
  }

  const navItems = useMemo(() => {
    // wave 146 — setup lock: an un-onboarded school gets a focused rail with
    // the wizard only (the guard effect below pins the module to it)
    if (onboarding) return [{ id: "setup", label: "Setup & Import", icon: Rocket, section: "Support" }];
    const items: NavItem[] = [];
    if (assocScope) items.push({ id: "association", label: "Association Portal", icon: Landmark });

    // ── dynamic iEduPro-style children ──
    const classGroups = levelGroups(classrooms);
    const studentChildren: NavChild[] = [
      { id: "students-all", label: "Directory — all learners", icon: LayoutList },
      ...classGroups.map<NavChild>((g) => ({
        id: `students-${g.band}`,
        label: `${g.label} (${g.classes.length})`,
        children: g.classes.map((c) => ({ id: `students-${c.id}`, label: c.name, target: { classroomId: c.id } })),
      })),
    ];
    const classChildren: NavChild[] = [
      { id: "classes-all", label: "All classes & timetable", icon: LayoutList },
      ...classGroups.map<NavChild>((g) => ({
        id: `classes-${g.band}`,
        label: `${g.label} (${g.classes.length})`,
        children: g.classes.map((c) => ({ id: `classes-${c.id}`, label: c.name, target: { classroomId: c.id } })),
      })),
    ];
    const isTeacher = session?.role === "TEACHER";
    const dailyChildren: NavChild[] = [
      { id: "daily-pos", label: "Counter / POS", target: { tab: "pos" } },
      { id: "daily-wallets", label: "Wallets", target: { tab: "wallets" } },
      { id: "daily-ledger", label: "Ledger & arrears", target: { tab: "ledger" } },
      ...(isTeacher ? [] : [
        { id: "daily-services", label: "Services & enrolment", target: { tab: "services" } },
        { id: "daily-meals", label: "Meals & opt-ins", target: { tab: "meals" } },
        { id: "daily-rates", label: "Fee rates", target: { tab: "rates" } },
        { id: "daily-recon", label: "Reconciliation", target: { tab: "recon" } },
      ]),
      { id: "daily-trend", label: "14-day trend", target: { tab: "trend" } },
      /* CI3 teacher/daily_payment_report parity — the date-range payment matrix */
      { id: "daily-payreport", label: "Payment report", target: { tab: "payreport" } },
    ];
    /* CI3 student_payment.php tabs — Bill items / Create invoices / Bulk manage */
    const feesChildren: NavChild[] = [
      { id: "fees-bill-items", label: "Bill items", target: { tab: "bill-items" } },
      { id: "fees-create", label: "Create invoices", target: { tab: "create" } },
      { id: "fees-invoices", label: "Bulk manage invoices", target: { tab: "invoices" } },
      { id: "fees-receipts", label: "Receipts", target: { tab: "receipts" } },
      { id: "fees-structures", label: "Fee structures", target: { tab: "structures" } },
      { id: "fees-discounts", label: "Discounts", target: { tab: "discounts" } },
      { id: "fees-arrears", label: "Arrears chase-list", target: { tab: "arrears" } },
      { id: "fees-drive", label: "Drive list", target: { tab: "drive-list" } },
      { id: "fees-aging", label: "Receivables aging", target: { tab: "aging" } },
      { id: "fees-credits", label: "Credits", target: { tab: "credits" } },
      { id: "fees-approvals", label: "Modification approvals", target: { tab: "approvals" } },
    ];
    /* CI3 cashier sidebar: portal → collections → summary → handover → receipts */
    const cashierChildren: NavChild[] = [
      { id: "cashier-portal", label: "Fee collection portal", target: { tab: "portal" } },
      { id: "cashier-collections", label: "My collections", target: { tab: "collections" } },
      { id: "cashier-summary", label: "Daily summary", target: { tab: "summary" } },
      { id: "cashier-receipts", label: "Print receipts", target: { tab: "receipts" } },
      { id: "cashier-ledger", label: "Student ledger", target: { tab: "ledger" } },
    ];
    /* CI3 attendance sidebar: dashboard / mark / report / scanner */
    const attendanceChildren: NavChild[] = [
      { id: "att-register", label: "Mark attendance", target: { tab: "register" } },
      { id: "att-analytics", label: "Analytics & trends", target: { tab: "analytics" } },
      { id: "att-monthly", label: "Monthly report", target: { tab: "monthly" } },
      { id: "att-scanner", label: "Barcode scanner", target: { tab: "scanner" } },
    ];
    /* discipline sidebar: the conduct register, commendations wall,
       learner profiles and analytics (iEduPro discipline parity) */
    const disciplineChildren: NavChild[] = [
      { id: "disc-register", label: "Conduct register", target: { tab: "register" } },
      { id: "disc-commendations", label: "Commendations", target: { tab: "commendations" } },
      { id: "disc-profiles", label: "Learner profiles", target: { tab: "profiles" } },
      { id: "disc-analytics", label: "Conduct analytics", target: { tab: "analytics" } },
    ];
    /* health sidebar: the sick-bay register, SHEP screenings, learner health
       profiles and wellness analytics (wave 26 clinic parity) */
    const healthChildren: NavChild[] = [
      { id: "health-sickbay", label: "Sick-bay register", target: { tab: "sickbay" } },
      { id: "health-screenings", label: "Screenings", target: { tab: "screenings" } },
      { id: "health-profiles", label: "Health profiles", target: { tab: "profiles" } },
      { id: "health-analytics", label: "Wellness analytics", target: { tab: "analytics" } },
    ];
    /* clubs sidebar: the club register, meetings, events, learner
       co-curricular profiles and participation analytics (wave 27) */
    const clubsChildren: NavChild[] = [
      { id: "clubs-register", label: "Club register", target: { tab: "register" } },
      { id: "clubs-meetings", label: "Meeting register", target: { tab: "meetings" } },
      { id: "clubs-events", label: "Competitions & events", target: { tab: "events" } },
      { id: "clubs-profiles", label: "Co-curricular profiles", target: { tab: "profiles" } },
      { id: "clubs-analytics", label: "Participation analytics", target: { tab: "analytics" } },
    ];
    /* staff attendance & duty sidebar (wave 28 — the staff movement book) */
    const staffdutyChildren: NavChild[] = [
      { id: "staffduty-register", label: "Daily staff register", target: { tab: "register" } },
      { id: "staffduty-leave", label: "Leave ledger", target: { tab: "leave" } },
      { id: "staffduty-roster", label: "Duty roster", target: { tab: "roster" } },
      { id: "staffduty-movement", label: "Movement book", target: { tab: "movement" } },
      { id: "staffduty-cover", label: "Substitution cover", target: { tab: "cover" } },
      { id: "staffduty-analytics", label: "Staff ops analytics", target: { tab: "analytics" } },
    ];
    const frontofficeChildren: NavChild[] = [
      { id: "frontoffice-board", label: "Front desk board", target: { tab: "board" } },
      { id: "frontoffice-visitors", label: "Visitors book", target: { tab: "visitors" } },
      { id: "frontoffice-appointments", label: "Appointments book", target: { tab: "appointments" } },
      { id: "frontoffice-calls", label: "Phone call log", target: { tab: "calls" } },
      { id: "frontoffice-postal", label: "Postal register", target: { tab: "postal" } },
      { id: "frontoffice-events", label: "School events", target: { tab: "events" } },
    ];
    /* certificates sidebar (wave 30): the issue register, the issue desk and
       the A4 document formats (leaving certificate, testimonial, letters) */
    const certificatesChildren: NavChild[] = [
      { id: "cert-register", label: "Issue register", target: { tab: "register" } },
      { id: "cert-issue", label: "Issue a document", target: { tab: "issue" } },
      { id: "cert-formats", label: "Document formats", target: { tab: "formats" } },
    ];
    /* wave 65 — Timetable Intelligence: teacher grids, clash detection,
       the absent-teacher cover planner (slot-accurate + instant alerts) */
    const timetableChildren: NavChild[] = [
      { id: "timetable-teachers", label: "Teacher timetables", target: { tab: "teachers" } },
      { id: "timetable-cover", label: "Cover planner", target: { tab: "cover" } },
    ];

    /* CI3 settings sidebar: general / theme / sms / permissions / payment */
    const settingsChildren: NavChild[] = [
      { id: "set-system", label: "System settings", target: { tab: "system" } },
      { id: "set-branding", label: "Branding & logos", target: { tab: "branding" } },
      { id: "set-academic", label: "Calendar & terms", target: { tab: "calendar" } },
      { id: "set-classes", label: "Classes", target: { tab: "classes" } },
      { id: "set-subjects", label: "Subjects", target: { tab: "subjects" } },
      { id: "set-grading", label: "Grading scale", target: { tab: "grading" } },
      { id: "set-statutory", label: "Statutory (SSNIT) rates", target: { tab: "statutory" } },
    ];

    /* sync center sidebar (wave 39): dashboard / devices / conflicts / journal / policy (+ wave 40 data pack, wave 41 code reserve) */
    const syncChildren: NavChild[] = [
      { id: "sync-dash", label: "Dashboard", target: { tab: "dashboard" } },
      { id: "sync-devices", label: "Devices", target: { tab: "devices" } },
      { id: "sync-conflicts", label: "Conflicts", target: { tab: "conflicts" } },
      { id: "sync-journal", label: "Sync journal", target: { tab: "journal" } },
      { id: "sync-policy", label: "Sync policy", target: { tab: "policy" } },
      { id: "sync-pack", label: "Data pack", target: { tab: "pack" } },
      { id: "sync-reserve", label: "Code reserve", target: { tab: "reserve" } },
    ];

    // boarding (iEduPro navigation.php FACILITIES): houses → dorms → beds + reports
    const boardingChildren: NavChild[] = [
      { id: "boarding-houses", label: "Boarding houses", target: { tab: "houses" } },
      { id: "boarding-dorms", label: "Dormitories", target: { tab: "dorms" } },
      { id: "boarding-beds", label: "Beds", target: { tab: "beds" } },
      { id: "boarding-assign", label: "Student assignment", target: { tab: "assign" } },
      { id: "boarding-reports", label: "Occupancy reports", target: { tab: "reports" } },
    ];

    // curriculum (iEduPro STUDENTS section: lesson notes, syllabus, study material)
    const curriculumChildren: NavChild[] = [
      { id: "curriculum-notes", label: "Lesson notes", target: { tab: "notes" } },
      { id: "curriculum-templates", label: "Note templates", target: { tab: "templates" } },
      { id: "curriculum-syllabus", label: "Scheme of learning", target: { tab: "syllabus" } },
      { id: "curriculum-materials", label: "Study material", target: { tab: "materials" } },
      { id: "curriculum-completion", label: "Completion dashboard", target: { tab: "completion" } },
    ];

    // website (wave 54 — public school site CMS, CI3 frontend_pages parity)
    const websiteChildren: NavChild[] = [
      { id: "website-publish", label: "Publish & link", target: { tab: "publish" } },
      { id: "website-slider", label: "Hero slider", target: { tab: "slider" } },
      { id: "website-events", label: "Events", target: { tab: "events" } },
      { id: "website-news", label: "News", target: { tab: "news" } },
      { id: "website-gallery", label: "Gallery", target: { tab: "gallery" } },
      { id: "website-pages", label: "Pages", target: { tab: "pages" } },
      { id: "website-staff", label: "Staff showcase", target: { tab: "staff" } },
      { id: "website-inbox", label: "Contact inbox", target: { tab: "inbox" } },
    ];

    // siren & bells (wave 55 — the electronic school bell)
    const sirenChildren: NavChild[] = [
      { id: "siren-live", label: "Live console", target: { tab: "live" } },
      { id: "siren-schedule", label: "Ring timetable", target: { tab: "schedule" } },
      { id: "siren-tones", label: "Tones & AI voices", target: { tab: "tones" } },
      { id: "siren-history", label: "Firing history", target: { tab: "history" } },
    ];

    // nyansapo office (wave 56 — Microsoft Office-like portal)
    const officeChildren: NavChild[] = [
      { id: "office-all", label: "All files", target: { tab: "all" } },
      { id: "office-docs", label: "Documents", target: { tab: "DOC" } },
      { id: "office-sheets", label: "Spreadsheets", target: { tab: "SHEET" } },
      { id: "office-slides", label: "Presentations", target: { tab: "SLIDE" } },
    ];

    // waec candidacy (wave 57 — BECE/WASSCE registration & mocks)
    const waecChildren: NavChild[] = [
      { id: "waec-candidates", label: "Candidacies", target: { tab: "candidates" } },
      { id: "waec-mocks", label: "Mock results", target: { tab: "mocks" } },
      { id: "waec-analysis", label: "Analysis", target: { tab: "analysis" } },
    ];

    // NTC licences & CPD (wave 58 — Ghana National Teaching Council)
    const staffcpdChildren: NavChild[] = [
      { id: "staffcpd-licences", label: "Licence register", target: { tab: "licences" } },
      { id: "staffcpd-log", label: "CPD log", target: { tab: "log" } },
      { id: "staffcpd-board", label: "Points board", target: { tab: "board" } },
    ];

    // GES EMIS annual return (wave 58 — the school census)
    const emisChildren: NavChild[] = [
      { id: "emis-preview", label: "Census preview", target: { tab: "preview" } },
      { id: "emis-archive", label: "Filed returns", target: { tab: "archive" } },
    ];

    // permission-gated school modules
    for (const item of SCHOOL_NAV) {
      if (item.id === "branches") continue;
      if (!canModule(gatingRole, session?.permissions, item.id)) continue;
      // wave 111 · package scope — modules the school's SaaS plan does not
      // unlock stay out of the navigation entirely (demo/platform sessions
      // carry no plan and see everything)
      if (planModules && !planModules.includes(item.id)) continue;
      const enriched: NavItem = { ...item };
      if (item.id === "students" && classGroups.length) enriched.children = studentChildren;
      if (item.id === "classes" && classGroups.length) enriched.children = classChildren;
      if (item.id === "timetable") enriched.children = timetableChildren;
      if (item.id === "daily") enriched.children = dailyChildren;
      if (item.id === "fees") enriched.children = feesChildren;
      if (item.id === "cashier") enriched.children = cashierChildren;
      if (item.id === "attendance") enriched.children = attendanceChildren;
      if (item.id === "discipline") enriched.children = disciplineChildren;
      if (item.id === "health") enriched.children = healthChildren;
      if (item.id === "clubs") enriched.children = clubsChildren;
      if (item.id === "staffduty") enriched.children = staffdutyChildren;
      if (item.id === "frontoffice") enriched.children = frontofficeChildren;
      if (item.id === "certificates") enriched.children = certificatesChildren;
      if (item.id === "settings") enriched.children = settingsChildren;
      if (item.id === "sync") enriched.children = syncChildren;
      if (item.id === "boarding") enriched.children = boardingChildren;
      if (item.id === "curriculum") enriched.children = curriculumChildren;
      if (item.id === "website") enriched.children = websiteChildren;
      if (item.id === "siren") enriched.children = sirenChildren;
      if (item.id === "office") enriched.children = officeChildren;
      if (item.id === "waec") enriched.children = waecChildren;
      if (item.id === "staffcpd") enriched.children = staffcpdChildren;
      if (item.id === "emis") enriched.children = emisChildren;
      items.push(enriched);
    }
    // proprietor branch console
    if (isGroupOwner) {
      const idx = items.findIndex((i) => i.id === "reports");
      // wave 112 · package scope — proprietor surfaces follow the plan too:
      // Branch Console is a Growth/Association feature (multi-school), Billing
      // ships with every package (an owner must always see their subscription),
      // Provider Settings (payment/DNS API keys) is Growth and up. planModules
      // is null for demo/platform sessions — they keep everything.
      if ((!planModules || planModules.includes("branches")) && idx >= 0)
        items.splice(idx + 1, 0, { id: "branches", label: "Branch Console", icon: Building2, section: "Academic" });
    }
    // wave 113 — the platform operator's surfaces: Platform Billing (school
    // subscriptions + the control-plane Operator console) and Provider Settings
    // belong to the deployment's operator, not to any school's staff ladder —
    // rbac.canModule already admits SYSTEM_ADMIN, but the items were only ever
    // pushed for GROUP_OWNER, so the operator could not reach their own console.
    if (isGroupOwner || session?.role === "SYSTEM_ADMIN") {
      if (!planModules || planModules.includes("billing"))
        items.push({ id: "billing", label: "Platform Billing", icon: CreditCard, section: "Support" });
      if (!planModules || planModules.includes("providers"))
        items.push({ id: "providers", label: "Provider Settings", icon: KeyRound, section: "Support" });
    }
    // wave 91 — setup & data import for every school admin (auto-opens after signup)
    if (["GROUP_OWNER", "SUPER_ADMIN", "SCHOOL_ADMIN"].includes(session?.role ?? "")) {
      items.push({ id: "setup", label: "Setup & Import", icon: Rocket, section: "Support" });
    }
    // parent & learner portals — wave 85: parents get the portal's full
    // grouped menu inline (single navigation); wave 87 gives learners the same.
    if (canModule(gatingRole, session?.permissions, "portal")) items.push(...PARENT_MENU);
    // wave 87 — learners get their grouped portal menu too (deep-linked tabs)
    if (canModule(gatingRole, session?.permissions, "campus")) items.push(...STUDENT_MENU);
    return items;
  }, [assocScope, isGroupOwner, session?.role, session?.permissions, classrooms, planModules, onboarding]);

  /* guard: never sit on a module outside the role's reach (deep links, stale store) */
  useEffect(() => {
    if (!navItems.length) return;
    if (!navItems.some((i) => i.id === module)) setModule(navItems[0].id);
  }, [navItems, module, setModule]);

  /* ── Metro Start sections (CI3 metro_menu.php): every section holds AT MOST
     6 square tiles — candidates are permission-filtered and the first 6 allowed
     win, so a full-permission wall is a perfectly uniform 2×3 grid where no
     section is ever longer or shorter than another. Sections keep whatever
     they can reach (a narrow role never loses a whole group), but never exceed
     6 tiles — the wall stays aligned, the full catalogue handles the rest. ── */
  /* ── Metro page catalogue (wave 10): every page in the app, permission-filtered
     for this session — searched by the Start screen so a user can find any page. ── */
  const metroPages = useMemo(() => {
    const role = gateRole(session);
    const perms = session?.permissions;
    return PAGE_INDEX.filter((p) => {
      if (p.roles) {
        // hard role lists gate the REAL role (PARENT/STUDENT/GROUP_OWNER/association);
        // a custom backoffice role never matches portal lists
        if (p.roles.includes("PARENT") || p.roles.includes("STUDENT") || p.roles.includes("GROUP_OWNER") || p.roles.some((r) => r.startsWith("ASSOCIATION_"))) {
          return p.roles.includes(session?.role as string);
        }
        return false;
      }
      if (!canModule(role, perms, p.module)) return false;
      if (p.perm && !canAny(perms, p.perm)) return false;
      return true;
    }) as PageEntry[];
  }, [session, gatingRole]);

  const metroSections = useMemo(() => {
    const open = (m: string) => canModule(gatingRole, session?.permissions, m);
    const canFees = open("fees");
    const canDaily = open("daily");
    const canCashier = open("cashier");
    // the MS-Metro flat palette (metro_menu.php .tile-*)
    const C = { blue: "#0078d4", green: "#107c10", orange: "#d83b01", purple: "#5c2d91", teal: "#008272", amber: "#ff8c00", cyan: "#00bcf2", emerald: "#00b294", red: "#e81123", pink: "#ec008c", violet: "#881798", gray: "#5d5a58" };
    const defs: { title: string; tiles: { key: string; label: string; icon: any; module: string; target?: any; color: string; when?: boolean }[] }[] = [
      {
        title: "Dashboard & Quick Access",
        tiles: [
          { key: "m-dash", label: "Dashboard", icon: LayoutDashboard, module: "dashboard", color: C.blue, when: open("dashboard") },
          { key: "m-cashier", label: "Cashier Console", icon: Receipt, module: "cashier", target: { tab: "portal" }, color: C.green, when: canCashier },
          { key: "m-pos", label: "Collect Daily Fees", icon: UtensilsCrossed, module: "daily", target: { tab: "pos" }, color: C.teal, when: canDaily },
          { key: "m-mark", label: "Mark Attendance", icon: CalendarCheck, module: "attendance", target: { tab: "register" }, color: C.amber, when: open("attendance") },
          { key: "m-inv", label: "Invoices", icon: Banknote, module: "fees", target: { tab: "invoices" }, color: C.purple, when: canFees },
          { key: "m-sms", label: "Compose SMS", icon: Smartphone, module: "sms", color: C.cyan, when: open("sms") },
          { key: "m-conductor", label: "Conductor Portal", icon: Route, module: "conductor", color: C.emerald, when: open("conductor") },
          { key: "m-wallets", label: "Wallets", icon: Wallet, module: "daily", target: { tab: "wallets" }, color: C.cyan, when: canDaily },
          { key: "m-attan", label: "Attendance Trends", icon: BarChart3, module: "attendance", target: { tab: "analytics" }, color: C.violet, when: open("attendance") },
        ],
      },
      {
        title: "Students & People",
        tiles: [
          { key: "m-students", label: "All Students", icon: Users, module: "students", color: C.blue, when: open("students") },
          { key: "m-admit", label: "Admit Student", icon: UserPlus, module: "admissions", color: C.green, when: open("admissions") },
          { key: "m-scan", label: "QR Scanner", icon: QrCode, module: "students", target: { tab: "scanner" }, color: C.orange, when: open("students") },
          { key: "m-staff", label: "Staff Portal", icon: UserRound, module: "staffhub", color: C.purple, when: open("staffhub") },
          { key: "m-rbac", label: "Users & Access", icon: ShieldCheck, module: "rbac", color: C.red, when: open("rbac") },
          { key: "m-classes", label: "Classes", icon: LayoutList, module: "classes", color: C.teal, when: open("classes") },
          { key: "m-payroll", label: "HR & Payroll", icon: Calculator, module: "payroll", color: C.violet, when: open("payroll") },
          { key: "m-cpd", label: "NTC & CPD", icon: BadgeCheck, module: "staffcpd", color: C.green, when: open("staffcpd") },
          { key: "m-notes", label: "Lesson Notes", icon: NotebookPen, module: "curriculum", target: { tab: "notes" }, color: C.cyan, when: open("curriculum") },
          { key: "m-monthly", label: "Monthly Register", icon: CalendarDays, module: "attendance", target: { tab: "monthly" }, color: C.amber, when: open("attendance") },
          /* wave 87 — the wall now surfaces every module the sidebar offers */
          { key: "m-frontoffice", label: "Front Office", icon: DoorOpen, module: "frontoffice", color: C.gray, when: open("frontoffice") },
          { key: "m-staffduty", label: "Staff Attendance & Duty", icon: Footprints, module: "staffduty", color: C.teal, when: open("staffduty") },
          { key: "m-clubs", label: "Clubs & Societies", icon: Trophy, module: "clubs", color: C.amber, when: open("clubs") },
        ],
      },
      {
        title: "Student Billing",
        tiles: [
          { key: "m-bill", label: "Bill Items", icon: ListChecks, module: "fees", target: { tab: "bill-items" }, color: C.blue, when: canFees },
          { key: "m-create", label: "Create Invoices", icon: ClipboardPen, module: "fees", target: { tab: "create" }, color: C.green, when: canFees },
          { key: "m-bulk", label: "Bulk Manage", icon: FileWarning, module: "fees", target: { tab: "invoices" }, color: C.orange, when: canFees },
          { key: "m-receipts", label: "Receipts", icon: Printer, module: "fees", target: { tab: "receipts" }, color: C.purple, when: canFees },
          { key: "m-struct", label: "Fee Structure", icon: Banknote, module: "fees", target: { tab: "structures" }, color: C.teal, when: canFees },
          { key: "m-disc", label: "Discounts", icon: Percent, module: "fees", target: { tab: "discounts" }, color: C.pink, when: canFees },
          { key: "m-credits", label: "Student Credits", icon: Wallet, module: "fees", target: { tab: "credits" }, color: C.emerald, when: canFees },
          { key: "m-drive", label: "Drive List", icon: Truck, module: "fees", target: { tab: "drive-list" }, color: C.red, when: canFees },
          { key: "m-aging", label: "Receivables Aging", icon: AlarmClock, module: "fees", target: { tab: "aging" }, color: C.violet, when: canFees },
        ],
      },
      {
        title: "Collections & Cashier",
        tiles: [
          { key: "m-portal", label: "Collection Portal", icon: Receipt, module: "cashier", target: { tab: "portal" }, color: C.green, when: canCashier },
          { key: "m-mycoll", label: "My Collections", icon: HandCoins, module: "cashier", target: { tab: "collections" }, color: C.blue, when: canCashier },
          { key: "m-summary", label: "Daily Summary", icon: BarChart3, module: "cashier", target: { tab: "summary" }, color: C.purple, when: canCashier },
          { key: "m-printr", label: "Print Receipts", icon: Printer, module: "cashier", target: { tab: "receipts" }, color: C.orange, when: canCashier },
          { key: "m-momo", label: "MoMo & Links", icon: SmartphoneNfc, module: "momo", color: C.cyan, when: open("momo") },
          { key: "m-arrears", label: "Arrears Chase", icon: FileWarning, module: "fees", target: { tab: "arrears" }, color: C.red, when: canFees },
          { key: "m-trend", label: "14-Day Trend", icon: BarChart3, module: "daily", target: { tab: "trend" }, color: C.amber, when: canDaily },
        ],
      },
      {
        title: "Daily Services & Transport",
        tiles: [
          { key: "m-wallets", label: "Wallets", icon: Wallet, module: "daily", target: { tab: "wallets" }, color: C.blue, when: canDaily },
          { key: "m-ledger", label: "Ledger & Arrears", icon: ListChecks, module: "daily", target: { tab: "ledger" }, color: C.green, when: canDaily },
          { key: "m-services", label: "Services & Enrolment", icon: UtensilsCrossed, module: "daily", target: { tab: "services" }, color: C.teal, when: canDaily },
          { key: "m-rates", label: "Fee Rates", icon: HandCoins, module: "daily", target: { tab: "rates" }, color: C.amber, when: canDaily },
          { key: "m-recon", label: "Reconciliation", icon: BarChart3, module: "daily", target: { tab: "recon" }, color: C.purple, when: canDaily },
          { key: "m-transport", label: "Transport", icon: Bus, module: "transport", color: C.cyan, when: open("transport") },
          { key: "m-boarding", label: "Boarding", icon: BedDouble, module: "boarding", color: C.violet, when: open("boarding") },
          { key: "m-trend2", label: "14-Day Trend", icon: BarChart3, module: "daily", target: { tab: "trend" }, color: C.pink, when: canDaily },
          { key: "m-scanatt", label: "Barcode Scanner", icon: ScanLine, module: "attendance", target: { tab: "scanner" }, color: C.gray, when: open("attendance") },
        ],
      },
      {
        title: "Academics & Exams",
        tiles: [
          { key: "m-grade", label: "Manage Marks", icon: ClipboardList, module: "gradebook", color: C.blue, when: open("gradebook") },
          { key: "m-homework", label: "Homework", icon: BookPlus, module: "homework", color: C.teal, when: open("homework") },
          { key: "m-curr", label: "Lesson Notes", icon: NotebookPen, module: "curriculum", target: { tab: "notes" }, color: C.green, when: open("curriculum") },
          { key: "m-reports", label: "Reports & Marksheets", icon: GraduationCap, module: "reports", color: C.purple, when: open("reports") },
          { key: "m-discipline", label: "Discipline", icon: Gavel, module: "discipline", color: C.red, when: open("discipline") },
          { key: "m-sickbay", label: "Sick Bay", icon: Stethoscope, module: "health", target: { tab: "sickbay" }, color: C.red, when: open("health") },
          { key: "m-screenings", label: "Screenings", icon: Ruler, module: "health", target: { tab: "screenings" }, color: C.teal, when: open("health") },
          { key: "m-exams", label: "Online Exams", icon: Laptop, module: "exams", color: C.teal, when: open("exams") },
          { key: "m-waec", label: "WAEC Candidacy", icon: IdCard, module: "waec", color: C.amber, when: open("waec") },
          { key: "m-emis", label: "EMIS Census", icon: ClipboardCheck, module: "emis", color: C.gray, when: open("emis") },
          { key: "m-library", label: "Library", icon: BookOpen, module: "library", color: C.orange, when: open("library") },
          { key: "m-tt", label: "Timetable", icon: CalendarDays, module: "classes", target: { tab: "timetable" }, color: C.cyan, when: open("classes") },
          { key: "m-syll", label: "Syllabus", icon: BookOpen, module: "curriculum", target: { tab: "syllabus" }, color: C.pink, when: open("curriculum") },
          /* wave 87 — welfare, documents & the early-warning radar join the wall */
          { key: "m-counsel", label: "Guidance & Counselling", icon: HandHeart, module: "counsel", color: C.pink, when: open("counsel") },
          { key: "m-certs", label: "Certificates & Documents", icon: FileBadge, module: "certificates", color: C.gray, when: open("certificates") },
          { key: "m-alumni", label: "Graduation Center", icon: UsersRound, module: "alumni", color: C.violet, when: open("alumni") },
          { key: "m-radar", label: "Early-Warning Radar", icon: Radar, module: "radar", color: C.red, when: open("radar") },
        ],
      },
      {
        title: "Finance & Communication",
        tiles: [
          { key: "m-finance", label: "Finance Analytics", icon: PieChart, module: "finance", color: C.green, when: open("finance") },
          { key: "m-inventory", label: "Point of Sale", icon: Package, module: "inventory", color: C.blue, when: open("inventory") },
          { key: "m-payroll2", label: "Pay Salaries", icon: Calculator, module: "payroll", color: C.violet, when: open("payroll") },
          { key: "m-smsc", label: "SMS Automation", icon: MessageSquareText, module: "sms", target: { tab: "automations" }, color: C.cyan, when: open("sms") },
          { key: "m-ai", label: "AI Assistant", icon: BrainCircuit, module: "ai", color: C.purple, when: open("ai") },
          { key: "m-settings", label: "System Settings", icon: SettingsIcon, module: "settings", target: { tab: "system" }, color: C.gray, when: open("settings") },
          { key: "m-cashier-ledger", label: "Student Ledger", icon: ListChecks, module: "cashier", target: { tab: "ledger" }, color: C.teal, when: canCashier },
          /* wave 87 — the full finance & communication surface */
          { key: "m-accounts", label: "Accounts & Ledger", icon: LedgerIcon, module: "accounts", color: C.emerald, when: open("accounts") },
          { key: "m-budget", label: "Budgets & Fiscal Years", icon: PiggyBank, module: "budget", color: C.green, when: open("budget") },
          { key: "m-shop", label: "School Shop", icon: Store, module: "shop", color: C.orange, when: open("shop") },
          { key: "m-messages", label: "Messages", icon: MessagesSquare, module: "messages", color: C.cyan, when: open("messages") },
          { key: "m-audit", label: "Audit Trail", icon: History, module: "audit", color: C.gray, when: open("audit") },
        ],
      },
      {
        title: "System & Administration",
        tiles: [
          { key: "m-profile", label: "School Profile", icon: School, module: "settings", target: { tab: "profile" }, color: C.blue, when: open("settings") },
          { key: "m-branding", label: "Branding & Logos", icon: Palette, module: "settings", target: { tab: "branding" }, color: C.green, when: open("settings") },
          { key: "m-calendar", label: "Calendar & Terms", icon: CalendarDays, module: "settings", target: { tab: "calendar" }, color: C.teal, when: open("settings") },
          { key: "m-subjects", label: "Subjects", icon: BookOpen, module: "settings", target: { tab: "subjects" }, color: C.amber, when: open("settings") },
          { key: "m-grading", label: "Grading Scale", icon: SlidersHorizontal, module: "settings", target: { tab: "grading" }, color: C.purple, when: open("settings") },
          { key: "m-statutory", label: "Statutory Rates", icon: Landmark, module: "settings", target: { tab: "statutory" }, color: C.gray, when: open("settings") },
          /* wave 87 — the operations wall: sync, bells, office & the public site */
          { key: "m-sync", label: "Sync Center", icon: RefreshCcw, module: "sync", color: C.cyan, when: open("sync") },
          { key: "m-siren", label: "Siren & Bells", icon: AlarmClock, module: "siren", color: C.red, when: open("siren") },
          { key: "m-office", label: "Office Suite", icon: FileText, module: "office", color: C.blue, when: open("office") },
          { key: "m-website", label: "Website", icon: Globe, module: "website", color: C.teal, when: open("website") },
        ],
      },
      {
        title: "Reports & Analytics",
        tiles: [
          { key: "m-tcards", label: "Terminal Reports", icon: GraduationCap, module: "reports", target: { tab: "cards" }, color: C.blue, when: open("reports") },
          { key: "m-cumulative", label: "Cumulative Records", icon: Archive, module: "reports", target: { tab: "cumulative" }, color: C.green, when: open("reports") },
          { key: "m-bece", label: "BECE Papers", icon: FileText, module: "reports", target: { tab: "papers" }, color: C.orange, when: open("reports") },
          { key: "m-gb-analytics", label: "Gradebook Analytics", icon: BarChart3, module: "gradebook", target: { tab: "analytics" }, color: C.purple, when: open("gradebook") },
          { key: "m-framework", label: "Curriculum Framework", icon: BookMarked, module: "curriculum", target: { tab: "framework" }, color: C.teal, when: open("curriculum") },
          { key: "m-completion", label: "Completion Dashboard", icon: Target, module: "curriculum", target: { tab: "completion" }, color: C.cyan, when: open("curriculum") },
        ],
      },
    ];
    /* wave 86 — the parent's Start wall mirrors the portal sidebar exactly
       (Home & Family / Academics / Finance / School life): every portal
       section is a tile, so the Start screen and the sidebar tell one
       story. The strict CI3 "exactly 6 tiles per section" rule stays for
       the staff walls; parent groups are sized by their content, exactly
       like the sidebar groups are. */
    const parentDefs: { title: string; tiles: { key: string; label: string; icon: any; module: string; target?: any; color: string }[] }[] =
      open("portal") ? [
        {
          title: "Home & Family",
          tiles: [
            { key: "p-overview", label: "Overview", icon: Home, module: "portal", target: { tab: "overview" }, color: C.blue },
            { key: "p-children", label: "My children", icon: Users, module: "portal", target: { tab: "children" }, color: C.teal },
            { key: "p-teachers", label: "Teachers", icon: School, module: "portal", target: { tab: "teachers" }, color: C.purple },
          ],
        },
        {
          title: "Academics",
          tiles: [
            { key: "p-homework", label: "Homework", icon: BookPlus, module: "portal", target: { tab: "homework" }, color: C.green },
            { key: "p-exams", label: "Exams", icon: CalendarDays, module: "portal", target: { tab: "exams" }, color: C.violet },
            { key: "p-assessment", label: "Assessment reports", icon: BarChart3, module: "portal", target: { tab: "assessment" }, color: C.amber },
            { key: "p-attendance", label: "Attendance", icon: CalendarCheck, module: "portal", target: { tab: "attendance" }, color: C.orange },
          ],
        },
        {
          title: "Finance",
          tiles: [
            { key: "p-fees", label: "Fees & payments", icon: Wallet, module: "portal", target: { tab: "fees" }, color: C.emerald },
            { key: "p-discounts", label: "Scholarships & discounts", icon: BadgePercent, module: "portal", target: { tab: "discounts" }, color: C.pink },
          ],
        },
        {
          title: "School life",
          tiles: [
            { key: "p-library", label: "Library", icon: BookOpen, module: "portal", target: { tab: "library" }, color: C.orange },
            { key: "p-meals", label: "Meals & dining", icon: UtensilsCrossed, module: "portal", target: { tab: "meals" }, color: C.teal },
            { key: "p-transport", label: "Transport", icon: Bus, module: "portal", target: { tab: "transport" }, color: C.cyan },
            { key: "p-shop", label: "School shop", icon: Store, module: "portal", target: { tab: "shop" }, color: C.red },
            { key: "p-messages", label: "Messages", icon: MessageSquareText, module: "portal", target: { tab: "messages" }, color: C.blue },
          ],
        },
      ] : [];
    /* wave 87 — the learner's Start wall mirrors their new sidebar groups
       (Academics / School life): every portal tab is a tile, sized by
       content exactly like the parent wall. */
    const studentDefs: { title: string; tiles: { key: string; label: string; icon: any; module: string; target?: any; color: string }[] }[] =
      open("campus") ? [
        {
          title: "My Learning",
          tiles: [
            { key: "s-overview", label: "Overview", icon: Home, module: "campus", target: { tab: "overview" }, color: C.blue },
            { key: "s-homework", label: "Homework", icon: BookPlus, module: "campus", target: { tab: "homework" }, color: C.green },
            { key: "s-timetable", label: "Timetable", icon: CalendarDays, module: "campus", target: { tab: "timetable" }, color: C.cyan },
            { key: "s-results", label: "My results", icon: GraduationCap, module: "campus", target: { tab: "results" }, color: C.purple },
            { key: "s-attendance", label: "Attendance", icon: CalendarCheck, module: "campus", target: { tab: "attendance" }, color: C.amber },
            { key: "s-exams", label: "Online exams", icon: Laptop, module: "campus", target: { tab: "exams" }, color: C.violet },
          ],
        },
        {
          title: "School life",
          tiles: [
            { key: "s-library", label: "Library", icon: BookOpen, module: "campus", target: { tab: "library" }, color: C.orange },
            { key: "s-messages", label: "Messages", icon: MessageSquareText, module: "campus", target: { tab: "messages" }, color: C.teal },
          ],
        },
      ] : [];
    const tileOut = ({ key, label, icon, module: m, target, color }: { key: string; label: string; icon: any; module: string; target?: any; color: string }) =>
      ({ id: key, label, icon, module: m, target, color });
    /* wave 87 → wave 122 — sections keep whatever the role can reach (the old
       "exactly 6 tiles or the section disappears" rule silently deleted whole
       groups from narrower roles' Start walls: a cashier lost Quick Access, a
       teacher lost Finance), but the wall is capped at 6 tiles per section
       again: a full-permission wall renders nine uniform 2×3 groups with no
       orphan tile and no ragged column bottoms — the CI3 Start screen users
       know. Everything beyond the cap stays reachable via the sidebar, the
       Start search and the A–Z "All pages" catalogue. */
    const staffSections = defs
      .map((d) => ({ title: d.title, tiles: d.tiles.filter((t) => t.when !== false && (!planModules || planModules.includes(t.module))).slice(0, 6).map(tileOut) }))
      .filter((d) => d.tiles.length > 0);
    const parentSections = parentDefs
      .map((d) => ({ title: d.title, tiles: d.tiles.map(tileOut) }))
      .filter((d) => d.tiles.length > 0);
    const studentSections = studentDefs
      .map((d) => ({ title: d.title, tiles: d.tiles.map(tileOut) }))
      .filter((d) => d.tiles.length > 0);
    return [...staffSections, ...parentSections, ...studentSections];
  }, [gatingRole, session?.permissions, planModules]);

  // plain function — the React compiler memoizes it; a manual useCallback here
  // tripped preserve-manual-memoization (navItems is already memoized above)
  const show = (m: string) => navItems.some((i) => i.id === m);

  async function manualSync() {
    if (!queue.length) { toast({ title: "Nothing to sync", description: "Your queue is empty." }); return; }
    const res = await flushQueue();
    if (res.synced) toast({ title: `Synced ${res.synced} action${res.synced > 1 ? "s" : ""}` });
    if (res.conflicts) toast({ title: `${res.conflicts} conflict${res.conflicts > 1 ? "s" : ""} held for review`, description: "The server already had newer data for these records. An administrator can resolve them in the Sync Center." });
    if (res.failed) toast({ title: `${res.failed} failed`, description: res.messages.join(" · "), variant: "destructive" });
  }

  const roleLabel = session ? (session.roleLabel ?? ROLE_LABELS[session.role] ?? session.role) : "Staff";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* print engine — stages dialog print-areas into a body-level portal
          right before printing (receipts, report cards, statements print as
          clean paper instead of clipped dialog fragments) */}
      <PrintPortal />
      {/* accessibility — keyboard users can jump straight to the module content */}
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:top-2 focus:left-2 focus:rounded-md focus:bg-primary focus:text-primary-foreground focus:px-3 focus:py-2 focus:text-sm focus:shadow-lg">
        Skip to main content
      </a>
      {/* ── top bar ── */}
      <header className="theme-topbar sticky top-0 z-40 bg-card border-b border-border">
        <div className="h-14 px-3 sm:px-5 flex items-center gap-3">
          {/* mobile nav */}
          <Sheet open={navOpen} onOpenChange={setNavOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="lg" className="size-10 p-0 lg:hidden"><Menu className="size-5" /></Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-72 bg-sidebar text-sidebar-foreground flex flex-col border-r-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <div className="p-4 flex items-center gap-2.5 border-b border-sidebar-border">
                <LogoMark size={30} />
                <div>
                  <div className="font-bold leading-none">Nyansapo</div>
                  <div className="text-[10px] uppercase tracking-widest text-sidebar-foreground/60 mt-1">{roleLabel}</div>
                </div>
              </div>
              <NavList items={navItems} current={module} target={navTarget} onSelect={(m, t) => { setModule(m, t); setNavOpen(false); }} />
              <div className="p-3 border-t border-sidebar-border text-xs text-sidebar-foreground/60">
                {online ? <span className="flex items-center gap-1.5"><Cloud className="size-3.5 text-emerald-400" /> Online</span> : <span className="flex items-center gap-1.5"><CloudOff className="size-3.5 text-amber-400" /> Offline — {queue.length} queued{packAt ? ` · data ${fmtAgo(new Date(packAt))}` : ""}</span>}
              </div>
            </SheetContent>
          </Sheet>

          {/* school / scope switcher */}
          <div className="flex items-center gap-2 min-w-0">
            <School className="size-4.5 text-muted-foreground hidden sm:block shrink-0" />
            {schools.length > 1 ? (
              (() => {
                // fully-controlled value: fall back when the stored id isn't in the list
                const activeId = schools.some((s) => s.id === currentSchoolId) ? (currentSchoolId as string) : (schools[0]?.id ?? "");
                return (
                  <Select value={activeId} onValueChange={setCurrentSchool}>
                    <SelectTrigger className="h-9 w-auto max-w-[260px] gap-1.5 font-medium">
                      <SelectValue placeholder="Select school" />
                    </SelectTrigger>
                    <SelectContent>
                      {schools.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          <span className="flex items-center gap-2">
                            <span className="size-2 rounded-full shrink-0" style={{ background: s.logoColor }} />
                            <span className="truncate">{s.name}</span>
                            {s.isBranchMain && <Badge variant="secondary" className="text-[9px] px-1">MAIN</Badge>}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                );
              })()
            ) : assocScope ? (
              <div className="hidden sm:block text-sm font-medium truncate">{session?.title ?? "Association Portal"}</div>
            ) : (
              currentSchool && (
                <div className="hidden sm:flex items-center gap-2 min-w-0">
                  <span className="size-2.5 rounded-full shrink-0" style={{ background: currentSchool.logoColor }} />
                  <span className="text-sm font-medium truncate">{currentSchool.name}</span>
                  <Badge variant="outline" className="hidden md:inline-flex shrink-0">{currentSchool.curriculum}</Badge>
                </div>
              )
            )}
          </div>

          <div className="ml-auto flex items-center gap-1.5">
            {/* admin level chip */}
            {roleLevel !== undefined && (
              <Badge variant="secondary" className="hidden md:inline-flex gap-1 text-[11px]">
                <ShieldCheck className="size-3" /> {ROLE_LEVEL_LABELS[roleLevel]}
              </Badge>
            )}

            {/* offline / sync */}
            {online ? (
              queue.length > 0 ? (
                <Button size="lg" variant="outline" className="gap-1.5" onClick={manualSync} disabled={syncing}>
                  <RefreshCcw className={cn("size-3.5", syncing && "animate-spin")} /> Sync {queue.length}
                </Button>
              ) : (
                <Badge variant="secondary" className="hidden sm:inline-flex gap-1.5 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-800">
                  <span className="size-1.5 rounded-full bg-emerald-500 pulse-dot" /> Online
                </Badge>
              )
            ) : (
              <Badge className="gap-1.5 bg-amber-500 hover:bg-amber-500 text-white">
                <CloudOff className="size-3.5" /> Offline{queue.length ? ` · ${queue.length} queued` : ""}{packAt ? ` · data ${fmtAgo(new Date(packAt))}` : ""}
              </Badge>
            )}

            {/* install PWA */}
            {installEvent && (
              <Button size="lg" variant="outline" className="gap-1.5 text-xs w-10 p-0 sm:w-auto sm:px-3" onClick={promptInstall}>
                <Download className="size-3.5" /> <span className="hidden sm:inline">Install app</span>
              </Button>
            )}

            {/* notification centre */}
            <NotificationBell />

            {/* command palette trigger (also Ctrl+K / ⌘K anywhere) */}
            <Button
              size="lg" variant="outline"
              className="gap-1.5 text-muted-foreground w-10 sm:w-auto sm:px-3"
              title="Search (Ctrl+K)"
              onClick={() => setPaletteOpen(true)}
            >
              <Search className="size-3.5" />
              <span className="hidden sm:inline text-xs">Search</span>
              <kbd className="hidden md:inline-flex items-center gap-0.5 rounded border bg-muted px-1 font-sans text-[10px] font-medium text-muted-foreground">⌘K</kbd>
            </Button>

            {/* Metro Start screen (iEduPro metro_menu parity) — hidden during
                onboarding so the module wall can't bypass the setup lock */}
            {!onboarding && (
              <Button
                size="lg" variant="outline"
                className="gap-1.5 w-10 p-0 sm:w-auto sm:px-3"
                title="Start menu — all modules (Esc to close)"
                onClick={() => setMetroOpen(true)}
              >
                <LayoutGrid className="size-4" />
                <span className="hidden sm:inline text-xs font-medium">Start</span>
              </Button>
            )}

            {/* AI quick open — wave 112: AI is a Growth-tier module; the
                package scope gates the launcher alongside the permission;
                hidden while onboarding (the wizard owns the screen) */}
            {!onboarding && canAny(session?.permissions, ["ai.use"]) && (!planModules || planModules.includes("ai")) && (
              <Button size="lg" variant="ghost" className="size-10 p-0 hidden sm:inline-flex" title="AI Assistant" onClick={() => setModule("ai")}>
                <MessageSquareText className="size-4.5" />
              </Button>
            )}

            {/* wave 63 — Ask Nyansapo copilot (summons the floating panel);
                hidden below sm — the AI Assistant button beside it already
                opens the same brain, and at 360px the top bar overflows */}
            {!onboarding && canAny(session?.permissions, ["ai.use"]) && (!planModules || planModules.includes("ai")) && (
              <Button size="lg" variant="ghost" className="size-10 p-0 hidden sm:inline-flex" title="Ask Nyansapo — AI copilot" onClick={() => setAiOpen(true)}>
                <Sparkles className="size-4.5 text-primary" />
              </Button>
            )}

            {/* theme */}
            <Button size="lg" variant="ghost" className="size-10 p-0" onClick={toggleTheme} title="Toggle theme">
              {theme === "light" ? <Moon className="size-4.5" /> : <Sun className="size-4.5" />}
            </Button>

            {/* wave 145 — the platform operator's way back: the workspace is a
                support/demo surface they can open from their portal; this sends
                them home to the Operator Portal */}
            {session?.role === "SYSTEM_ADMIN" && (
              <Button
                size="lg" variant="outline"
                className="gap-1.5 hidden sm:inline-flex text-xs font-medium"
                title="Back to the Operator Portal"
                onClick={() => useStore.getState().setOperatorView("portal")}
              >
                <Landmark className="size-4" />
                Operator portal
              </Button>
            )}

            {/* wave 123 — Help Center: searchable task guides, role-aware,
                deep-links into the module a guide describes (also F1 anywhere) */}
            <Button
              size="lg" variant="ghost" className="size-10 p-0"
              title="Help & guides (F1)"
              aria-label="Open the help center"
              onClick={() => setHelpOpen(true)}
            >
              <CircleHelp className="size-4.5" />
            </Button>

            {/* user */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 rounded-full pl-1 pr-2 py-1 hover:bg-secondary/70 transition-colors">
                  <Avatar className="size-9">
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">{initials(session?.fullName ?? "?")}</AvatarFallback>
                  </Avatar>
                  <ChevronDown className="size-3.5 text-muted-foreground hidden sm:block" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>
                  <div className="font-semibold">{session?.fullName}</div>
                  <div className="text-xs text-muted-foreground font-normal">{roleLabel}{roleLevel !== undefined ? ` · ${ROLE_LEVEL_LABELS[roleLevel]}` : ""}</div>
                  <div className="text-xs text-muted-foreground font-normal">{session?.email}</div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {/* installable app: native install when the browser offers it,
                    iOS Safari manual Add to Home Screen hint otherwise */}
                {installEvent && (
                  <DropdownMenuItem onClick={promptInstall}>
                    <Download className="size-4" /> Install Nyansapo app
                  </DropdownMenuItem>
                )}
                {iosSafari && !installEvent && (
                  <DropdownMenuItem onClick={hintIOSInstall}>
                    <Smartphone className="size-4" /> Add to Home Screen
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => { packPurge(); logout(); toast({ title: "Signed out", description: "Medaase — see you soon." }); }}>
                  <LogOut className="size-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <KenteStrip />
      </header>

      {/* ── body ── */}
      <div className="flex-1 flex min-h-0">
        {/* desktop sidebar — collapses to an icon rail only on the fee collection
            portal (Cashier › Collection portal) or when the user pins it closed;
            the pin button lives in the rail header */}
        <aside className={cn(
          "theme-sidebar hidden lg:flex flex-col bg-sidebar text-sidebar-foreground sticky top-[61px] self-start h-[calc(100vh-61px)] transition-all duration-200",
          railCollapsed ? "w-14" : "w-64",
        )}>
          <div className={cn("p-3 flex items-center gap-2.5 border-b border-sidebar-border", railCollapsed && "flex-col px-2")}>
            <LogoMark size={30} />
            {!railCollapsed && (
              <div className="min-w-0">
                <div className="font-bold leading-none text-sidebar-foreground">Nyansapo</div>
                <div className="text-[10px] uppercase tracking-widest text-sidebar-foreground/60 mt-1">{roleLabel}</div>
              </div>
            )}
            <button
              type="button"
              title={railCollapsed ? "Expand sidebar" : "Collapse sidebar (auto-collapses on the collection portal)"}
              onClick={() => setRail(railCollapsed ? "open" : "closed")}
              className={cn("grid place-items-center rounded-md p-1.5 text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors", !railCollapsed && "ml-auto")}
            >
              {railCollapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
            </button>
          </div>
          {railCollapsed ? (
            <nav className="flex-1 flex flex-col items-center gap-0.5 py-3 overflow-y-auto nice-scroll">
              {navItems.map((item) => {
                const Icon = item.icon;
                const railActive = module === item.id && (!item.target?.tab || (navTarget?.tab ?? "overview") === item.target.tab);
                return (
                  <button key={`${item.id}-${item.target?.tab ?? ""}`} type="button" title={item.label}
                    onClick={() => setModule(item.id, item.target)}
                    className={cn(
                      "grid place-items-center size-10 rounded-lg transition-colors",
                      railActive ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm" : "text-sidebar-foreground/60 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                    )}>
                    {Icon && <Icon className="size-6" />}
                  </button>
                );
              })}
            </nav>
          ) : (
            <>
              <NavList items={navItems} current={module} target={navTarget} onSelect={setModule} />
              <div className="p-3 border-t border-sidebar-border text-[11px] text-sidebar-foreground/60 leading-relaxed">
                {currentSchool ? (
                  <div>
                    <div className="font-medium text-sidebar-foreground/80">{currentSchool.town}, {currentSchool.region}</div>
                    <div>{currentSchool.studentsOnRoll} learners · {currentSchool.curriculum} pathway</div>
                  </div>
                ) : assocScope ? (
                  <div>{session?.title}</div>
                ) : null}
              </div>
            </>
          )}
        </aside>

        {/* module content — permission-guarded (wave 61: fades/rises in on every switch) */}
        {/* wave 92 fix — the saas banner used to sit as a flex sibling of <main>,
            squeezing module content to a sliver between 768–1024px. It now renders
            inside main, above the module content, as a full-width horizontal bar. */}
        <main id="main-content" className="flex-1 min-w-0 p-4 sm:p-6">
          {saasBanner && (
            <div role="status" className={`mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-4 py-2.5 pr-14 text-sm ${
              saasBanner.enforcement === "expired" ? "border-destructive/40 bg-destructive/10 text-destructive"
                : "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200"}`}>
              <CreditCard className="size-4 shrink-0" />
              <span className="font-medium">{saasBanner.title}</span>
              <span className="text-xs opacity-90">{saasBanner.detail}</span>
              {(isGroupOwner || session?.role === "SYSTEM_ADMIN") && (
                <button onClick={() => setModule("billing")} className="ml-auto text-xs font-semibold underline underline-offset-2 min-h-9">
                  Open billing →
                </button>
              )}
            </div>
          )}
          <div className="mx-auto max-w-7xl">
            <PageTransition moduleKey={module}>
            {module === "command" && show("command") ? <CommandCenter /> :
             module === "appraisal" && show("appraisal") ? <StaffAppraisals /> :
             module === "association" && assocScope ? <AssociationPortal /> :
             module === "students" && show("students") ? <Students /> :
             module === "admissions" && show("admissions") ? <Admissions /> :
             module === "fees" && show("fees") ? <Fees /> :
             module === "momo" && show("momo") ? <MomoPayments /> :
             module === "daily" && show("daily") ? <DailyServices /> :
             module === "transport" && show("transport") ? <Transportation /> :
             module === "sms" && show("sms") ? <SmsCenter /> :
             module === "accounts" && show("accounts") ? <Accounts /> :
             module === "budget" && show("budget") ? <Budgets /> :
             module === "messages" && show("messages") ? <Messages /> :
             module === "payroll" && show("payroll") ? <Payroll /> :
             module === "inventory" && show("inventory") ? <Inventory /> :
             module === "finance" && show("finance") ? <Finance /> :
             module === "attendance" && show("attendance") ? <Attendance /> :
             module === "discipline" && show("discipline") ? <Discipline /> :
             module === "health" && show("health") ? <Health /> :
             module === "counsel" && show("counsel") ? <Counsel /> :
             module === "clubs" && show("clubs") ? <Clubs /> :
             module === "staffduty" && show("staffduty") ? <StaffDaily /> :
             module === "biometric" && show("biometric") ? <BiometricDevices /> :
             module === "cctv" && show("cctv") ? <CampusCameras /> :
             module === "frontoffice" && show("frontoffice") ? <FrontOffice /> :
             module === "certificates" && show("certificates") ? <Certificates /> :
             module === "alumni" && show("alumni") ? <Alumni /> :
             module === "audit" && show("audit") ? <AuditTrail /> :
             module === "sync" && show("sync") ? <SyncCenter /> :
             module === "website" && show("website") ? <Website /> :
             module === "siren" && show("siren") ? <Siren /> :
             module === "office" && show("office") ? <Office /> :
             module === "classes" && show("classes") ? <Classes /> :
             module === "timetable" && show("timetable") ? <TimetableIntel /> :
             module === "gradebook" && show("gradebook") ? <Gradebook /> :
             module === "homework" && show("homework") ? <Homework /> :
             module === "results" && show("results") ? <Results /> :
             module === "radar" && show("radar") ? <EarlyWarning /> :
             module === "curriculum" && show("curriculum") ? <Curriculum /> :
             module === "reports" && show("reports") ? <Reports /> :
             module === "exams" && show("exams") ? <OnlineExams /> :
             module === "waec" && show("waec") ? <Waec /> :
             module === "staffcpd" && show("staffcpd") ? <StaffCpd /> :
             module === "emis" && show("emis") ? <Emis /> :
             module === "library" && show("library") ? <LibraryPortal /> :
             module === "shop" && show("shop") ? <ShopPortal /> :
             module === "boarding" && show("boarding") ? <Boarding /> :
             module === "rbac" && show("rbac") ? <RbacConsole /> :
             module === "cashier" && show("cashier") ? <CashierConsole /> :
             module === "conductor" && show("conductor") ? <ConductorPortal /> :
             module === "staffhub" && show("staffhub") ? <StaffPortal /> :
             module === "portal" && show("portal") ? <ParentPortal target={navTarget} /> :
             module === "campus" && show("campus") ? <StudentPortal target={navTarget} /> :
             module === "branches" && show("branches") ? <BranchConsole /> :
             module === "billing" && show("billing") ? <SaasBilling /> :
             module === "providers" && show("providers") ? <ProviderSettings /> :
             module === "setup" && show("setup") ? <SetupWizard /> :
             module === "ai" && show("ai") ? <AiCenter /> :
             module === "settings" && show("settings") ? <Settings /> :
             show("dashboard") ? <Dashboard /> :
             navItems.length ? (
               (() => {
                 const First = navItems[0];
                 return First.id === "portal" ? <ParentPortal target={navTarget} /> :
                   First.id === "campus" ? <StudentPortal target={navTarget} /> :
                   First.id === "staffhub" ? <StaffPortal /> :
                   First.id === "conductor" ? <ConductorPortal /> :
                   First.id === "cashier" ? <CashierConsole /> :
                   First.id === "library" ? <LibraryPortal /> : <Dashboard />;
               })()
             ) : <Dashboard />}
            </PageTransition>
          </div>
        </main>
      </div>

      {/* ⌘K command palette (modules, classes, quick actions) */}
      <CommandPalette
        items={navItems}
        open={paletteOpen}
        setOpen={setPaletteOpen}
        onToggleTheme={toggleTheme}
        theme={theme}
        onOpenHelp={() => setHelpOpen(true)}
      />

      {/* wave 123 — the Help Center: the in-app knowledge base (F1) */}
      <HelpCenter
        open={helpOpen}
        onOpenChange={setHelpOpen}
        currentModule={module}
        onNavigate={(m, t) => { setModule(m, t ? { tab: t } : undefined); setHelpOpen(false); }}
      />

      {/* wave 55 — the machine is the school bell: fire timetabled siren rings
          from any page while a siren-enabled user is signed in. wave 113 —
          plan-aware: the ticker polls /ops/siren, which the package contract
          now gates server-side, so schools without the siren module don't
          mount a poller that can only ever 403 (planModules null = main-DB
          sessions, everything unlocked). */}
      <SirenTicker
        schoolId={
          canAny(session?.permissions, ["siren.manage"]) && (!planModules || planModules.includes("siren"))
            ? currentSchoolId
            : null
        }
      />

      {/* wave 63 — Ask Nyansapo: the school-wide AI copilot on every page
          (open state lives in the store so any surface can summon it).
          Not rendered while the AI Center module is on screen — the module
          IS the copilot's full-page form; the floating panel only covered
          it (wave 105). */}
      {/* wave 112 — the floating copilot is part of the AI module: hidden on
          packages that do not include it (Starter), and while onboarding */}
      {module !== "ai" && !onboarding && (!planModules || planModules.includes("ai")) && <AiCopilot />}

      {/* Metro Start screen (iEduPro metro_menu parity) — colorful tile grid of
          every module the session may open, with live search. Conditionally
          mounted so each open starts fresh. */}
      {metroOpen && (
        <MetroMenu
          sections={metroSections}
          pages={metroPages}
          current={module}
          currentTarget={navTarget}
          onSelect={(id, t) => setModule(id as ModuleId, t)}
          open={metroOpen}
          onOpenChange={setMetroOpen}
        />
      )}
      {/* floating edge launcher (CI3's pinned Start trigger) */}
      {!metroOpen && !onboarding && navItems.length > 1 && <MetroEdgeTrigger onClick={() => setMetroOpen(true)} />}
    </div>
  );
}
