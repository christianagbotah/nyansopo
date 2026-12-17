// ─────────────────────────────────────────────────────────────
// PAGE INDEX — every reachable page in the app (metro Start search)
//
// The metro Start screen tiles are a curated 6-per-section snapshot;
// this index is the FULL catalogue: every tab of every module, each
// carrying its deep-link target, permission gate and search keywords.
// The MetroMenu searches it live ("virtually search for whatever
// page he wants to visit") and offers an A–Z browse of all pages.
// ─────────────────────────────────────────────────────────────
import {
  LayoutDashboard, Users, UserPlus, QrCode, ListChecks, ClipboardPen, FileWarning, Printer, Banknote,
  Percent, Wallet, Receipt, HandCoins, BarChart3, SmartphoneNfc, UtensilsCrossed, Coffee, Droplets, Bus,
  BookOpen, CalendarCheck, CalendarDays, ScanLine, ClipboardList, NotebookPen, GraduationCap, Laptop,
  BedDouble, Calculator, Package, PieChart, Settings as SettingsIcon, ShieldCheck, BrainCircuit,
  Landmark, Building2, Route, Smartphone, MessageSquareText, FileSpreadsheet, BadgeCheck, Layers,
  Armchair, BookMarked, Network, UsersRound, HeartPulse, ScrollText, Wrench, Timer, Stethoscope,
  Flag, Trees, Sparkles, Scale, FileSearch, ShoppingBasket, GalleryHorizontal, Rows3, Banknote as Bank, Palette, Store, School, BadgePercent,
  DatabaseBackup, PiggyBank, Award, Gavel, Ruler, Activity, Home as HomeIcon, Hospital, Thermometer,
  Trophy, Medal, BookUser, Footprints, Truck, AlarmClock, Target,
  DoorOpen, CalendarClock, PhoneCall, Mailbox, CalendarRange, BellRing, FileBadge, Stamp, Gauge, GitMerge, History,
  Table2, Database, Globe, Newspaper, Image, Inbox, FileText, IdCard, Megaphone, BookPlus, UserCheck, Grid3x3,
  HandHeart, Radar, CreditCard, KeyRound, Rocket, HeartHandshake, Car, ArrowUpRight, Fingerprint, Cctv,
  ClipboardCheck,
} from "lucide-react";

export type PageEntry = {
  id: string;
  label: string;
  section: string;
  module: string;
  target?: any;
  /** any-of permission gate in addition to the module gate */
  perm?: string[];
  /** hard role gate (portal pages) */
  roles?: string[];
  icon: any;
  keywords?: string[];
};

const S = {
  quick: "Dashboard & Quick Access",
  people: "Students & People",
  billing: "Student Billing",
  cashier: "Collections & Cashier",
  daily: "Daily Services & Transport",
  academic: "Academics & Exams",
  finance: "Finance & Communication",
  system: "System & Administration",
};

export const PAGE_INDEX: PageEntry[] = [
  // ── Dashboard & Quick Access ──
  { id: "pg-dash", label: "Dashboard", section: S.quick, module: "dashboard", icon: LayoutDashboard, keywords: ["home", "overview", "kpi"] },
  /* wave 138 — the head's single-screen view of the whole school */
  { id: "pg-command", label: "Command Center", section: S.quick, module: "command", icon: Gauge, keywords: ["command center", "live activity", "today at a glance", "palm", "phone view", "kpi", "head view", "everything today"] },
  { id: "pg-branches", label: "Branch Console", section: S.quick, module: "branches", roles: ["GROUP_OWNER"], icon: Building2, keywords: ["proprietor", "schools", "group"] },
  { id: "pg-billing", label: "Platform Billing", section: S.quick, module: "billing", roles: ["GROUP_OWNER", "SYSTEM_ADMIN"], icon: CreditCard, keywords: ["saas", "subscription", "plans", "invoices", "billing", "monetization"] },
  /* wave 122 — every billing tab as its own deep-link page (operator tabs are
     SYSTEM_ADMIN only: the tenant console renders them conditionally) */
  { id: "pg-billing-plans", label: "SaaS Plans", section: S.quick, module: "billing", target: { tab: "plans" }, roles: ["GROUP_OWNER", "SYSTEM_ADMIN"], icon: CreditCard, keywords: ["plan editor", "per student rate", "starter", "growth", "association"] },
  { id: "pg-billing-subs", label: "Tenant Subscriptions", section: S.quick, module: "billing", target: { tab: "subscriptions" }, roles: ["GROUP_OWNER", "SYSTEM_ADMIN"], icon: Layers, keywords: ["active plan", "per school", "renewal", "tenant"] },
  { id: "pg-billing-invoices", label: "Tenant Invoices", section: S.quick, module: "billing", target: { tab: "invoices" }, roles: ["GROUP_OWNER", "SYSTEM_ADMIN"], icon: Banknote, keywords: ["saas invoice", "settle", "per term", "money ledger"] },
  { id: "pg-billing-operator", label: "Operator Console", section: S.quick, module: "billing", target: { tab: "operator" }, roles: ["SYSTEM_ADMIN"], icon: Gauge, keywords: ["control plane", "tenants", "provision", "suspend", "trial"] },
  { id: "pg-billing-ledger", label: "Platform Money Ledger", section: S.quick, module: "billing", target: { tab: "ledger" }, roles: ["SYSTEM_ADMIN"], icon: Landmark, keywords: ["platform ledger", "money in", "momo settlements", "revenue"] },
  { id: "pg-setup", label: "Setup & Data Import", section: S.system, module: "setup", roles: ["GROUP_OWNER", "SUPER_ADMIN", "SCHOOL_ADMIN", "SYSTEM_ADMIN"], icon: Rocket, keywords: ["onboarding", "import", "csv", "sqlite", "migrate", "upload", "schema"] },
  { id: "pg-providers", label: "Provider Settings", section: S.system, module: "providers", roles: ["GROUP_OWNER", "SYSTEM_ADMIN"], icon: KeyRound, keywords: ["api keys", "paystack", "flutterwave", "hubtel", "sms", "arkesel", "termii", "otp"] },
  { id: "pg-assoc", label: "Association Portal", section: S.quick, module: "association", roles: ["ASSOCIATION_NATIONAL", "ASSOCIATION_REGIONAL", "ASSOCIATION_DISTRICT", "ASSOCIATION_ZONAL", "SYSTEM_ADMIN"], icon: Landmark, keywords: ["network", "union", "gba"] },
  /* wave 122 — association portal tabs as deep-link pages */
  { id: "pg-assoc-schools", label: "Member Schools", section: S.quick, module: "association", target: { tab: "schools" }, roles: ["ASSOCIATION_NATIONAL", "ASSOCIATION_REGIONAL", "ASSOCIATION_DISTRICT", "ASSOCIATION_ZONAL", "SYSTEM_ADMIN"], icon: School, keywords: ["member schools", "association members", "coverage"] },
  { id: "pg-assoc-flags", label: "Flagged Learner Registry", section: S.quick, module: "association", target: { tab: "flags" }, roles: ["ASSOCIATION_NATIONAL", "ASSOCIATION_REGIONAL", "ASSOCIATION_DISTRICT", "ASSOCIATION_ZONAL", "SYSTEM_ADMIN"], icon: Flag, keywords: ["flagged students", "at risk", "verified", "association registry"] },
  { id: "pg-assoc-transfers", label: "Transfer Verification", section: S.quick, module: "association", target: { tab: "transfers" }, roles: ["ASSOCIATION_NATIONAL", "ASSOCIATION_REGIONAL", "ASSOCIATION_DISTRICT", "ASSOCIATION_ZONAL", "SYSTEM_ADMIN"], icon: Rows3, keywords: ["transfer requests", "verify learner", "cross school moves"] },
  { id: "pg-assoc-announcements", label: "Network Announcements", section: S.quick, module: "association", target: { tab: "announcements" }, roles: ["ASSOCIATION_NATIONAL", "ASSOCIATION_REGIONAL", "ASSOCIATION_DISTRICT", "ASSOCIATION_ZONAL", "SYSTEM_ADMIN"], icon: Megaphone, keywords: ["circular", "association wide", "broadcast"] },

  // ── Students & People ──
  { id: "pg-students", label: "Student Directory", section: S.people, module: "students", target: { tab: "roster" }, perm: ["students.view"], icon: Users, keywords: ["learners", "pupils", "register", "names"] },
  { id: "pg-idcards", label: "ID Cards", section: S.people, module: "students", target: { tab: "idcards" }, perm: ["students.view"], icon: QrCode, keywords: ["identity", "badge", "print", "card"] },
  { id: "pg-parents-dir", label: "Parents Directory", section: S.people, module: "students", target: { tab: "parents" }, perm: ["students.view"], icon: Users, keywords: ["guardians", "parents", "contacts", "directory"] },
  { id: "pg-admit", label: "Admit Student", section: S.people, module: "admissions", target: { tab: "admit" }, perm: ["admissions.manage"], icon: UserPlus, keywords: ["enrol", "enroll", "new", "registration", "form"] },
  { id: "pg-bulk-admit", label: "Bulk Admission", section: S.people, module: "admissions", target: { tab: "bulk" }, perm: ["admissions.manage"], icon: UsersRound, keywords: ["csv", "import", "many"] },
  { id: "pg-inquiries", label: "Admission Enquiries", section: S.people, module: "admissions", target: { tab: "inquiries" }, perm: ["admissions.manage"], icon: MessageSquareText, keywords: ["prospective", "enquiry", "enquiry"] },
  { id: "pg-adm-registry", label: "Admissions Registry", section: S.people, module: "admissions", target: { tab: "registry" }, perm: ["admissions.manage"], icon: ScrollText, keywords: ["history", "leavers", "intake"] },
  { id: "pg-adm-requests", label: "Admission Requests", section: S.people, module: "admissions", target: { tab: "requests" }, perm: ["admissions.manage"], icon: FileSearch, keywords: ["online", "applications"] },
  { id: "pg-adm-transfers", label: "Transfer Requests", section: S.people, module: "admissions", target: { tab: "transfers" }, perm: ["admissions.manage"], icon: Rows3, keywords: ["moving", "incoming", "leaving"] },
  { id: "pg-staffhub", label: "Staff Self-Service", section: S.people, module: "staffhub", perm: ["staffhub.self"], icon: BadgeCheck, keywords: ["my portal", "leave", "payslip"] },
  /* wave 122 — staff self-service tabs as deep-link pages */
  { id: "pg-hub-payslips", label: "My Payslips", section: S.people, module: "staffhub", target: { tab: "payslips" }, perm: ["staffhub.self"], icon: Banknote, keywords: ["salary slip", "earnings", "deductions", "my payslips"] },
  { id: "pg-hub-routine", label: "My Routine", section: S.people, module: "staffhub", target: { tab: "routine" }, perm: ["staffhub.self"], icon: CalendarDays, keywords: ["my timetable", "my periods", "weekly routine"] },
  { id: "pg-hub-attendance", label: "My Attendance", section: S.people, module: "staffhub", target: { tab: "attendance" }, perm: ["staffhub.self"], icon: CalendarCheck, keywords: ["my clock ins", "my punctuality", "my attendance record"] },
  { id: "pg-hub-notices", label: "My Notices", section: S.people, module: "staffhub", target: { tab: "notices" }, perm: ["staffhub.self"], icon: Megaphone, keywords: ["staff announcements", "noticeboard", "my notices"] },
  { id: "pg-staff-att", label: "Staff Attendance", section: S.people, module: "staffduty", target: { tab: "register" }, perm: ["staffduty.view"], icon: CalendarCheck, keywords: ["staff register", "clock in", "clock out", "late", "punctuality", "movement book", "duty", "leave"] },
  { id: "pg-staff-leave", label: "Staff Leave Ledger", section: S.people, module: "staffduty", target: { tab: "leave" }, perm: ["staffduty.view"], icon: CalendarDays, keywords: ["annual leave", "sick leave", "maternity", "paternity", "study leave", "compassionate", "approve"] },
  { id: "pg-staff-duty", label: "Duty Roster", section: S.people, module: "staffduty", target: { tab: "roster" }, perm: ["staffduty.view"], icon: CalendarDays, keywords: ["duty roster", "assembly", "break supervision", "closing", "gate", "noticeboard", "weekly"] },
  { id: "pg-staff-movement", label: "Staff Movement Book", section: S.people, module: "staffduty", target: { tab: "movement" }, perm: ["staffduty.view"], icon: Footprints, keywords: ["sign out", "sign in", "whereabouts", "destination", "movement book", "GES"] },
  { id: "pg-staff-analytics", label: "Staff Ops Analytics", section: S.people, module: "staffduty", target: { tab: "analytics" }, perm: ["staffduty.view"], icon: BarChart3, keywords: ["attendance rate", "punctuality", "late arrivals", "leave usage", "substitutions", "cover"] },
  /* wave 136 — biometric attendance terminals (ZKTeco-style) */
  { id: "pg-bio-devices", label: "Attendance Devices", section: S.people, module: "biometric", perm: ["biometric.view"], icon: Fingerprint, keywords: ["biometric", "zkteco", "fingerprint", "face terminal", "attendance device", "clock in machine", "terminal", "simulator"] },
  { id: "pg-bio-mappings", label: "Device Staff Mapping", section: S.people, module: "biometric", target: { tab: "mappings" }, perm: ["biometric.view"], icon: UserCheck, keywords: ["device user id", "map staff", "biometric mapping", "enroll"] },
  { id: "pg-bio-punches", label: "Biometric Punch Log", section: S.people, module: "biometric", target: { tab: "punches" }, perm: ["biometric.view"], icon: Fingerprint, keywords: ["punches", "clock in log", "live feed", "verify finger face card"] },
  /* wave 137 — the CCTV camera wall */
  { id: "pg-cctv-wall", label: "Campus Cameras", section: S.people, module: "cctv", perm: ["cctv.view"], icon: Cctv, keywords: ["cctv", "cameras", "surveillance", "live view", "security", "nvr", "hls", "mjpeg", "gate camera", "fullscreen"] },
  { id: "pg-staff-cover", label: "Cover & Substitutions", section: S.people, module: "staffduty", target: { tab: "cover" }, perm: ["staffduty.view"], icon: GitMerge, keywords: ["cover lesson", "absent teacher", "substitute", "substitution book"] },
  /* wave 140 — the GES staff appraisal cycle */
  { id: "pg-appraisal", label: "Staff Appraisals", section: S.people, module: "appraisal", perm: ["appraisal.view"], icon: ClipboardCheck, keywords: ["appraisal", "performance review", "staff rating", "ges", "self assessment", "annual review", "headteacher review", "band", "outstanding", "district file"] },
  { id: "pg-hub-appraisal", label: "My Appraisal", section: S.people, module: "staffhub", target: { tab: "appraisal" }, perm: ["staffhub.self"], icon: ClipboardCheck, keywords: ["my appraisal", "my performance", "self assessment", "my rating", "sign off", "acknowledge review"] },
  { id: "pg-front-desk", label: "Front Desk Board", section: S.people, module: "frontoffice", target: { tab: "board" }, perm: ["frontoffice.view"], icon: BellRing, keywords: ["front desk", "reception", "gate", "today", "on site", "concierge"] },
  { id: "pg-visitors", label: "Visitors Book", section: S.people, module: "frontoffice", target: { tab: "visitors" }, perm: ["frontoffice.view"], icon: DoorOpen, keywords: ["visitor", "guest", "pass", "check in", "check out", "gate book", "who is on site"] },
  { id: "pg-appointments", label: "Appointments Book", section: S.people, module: "frontoffice", target: { tab: "appointments" }, perm: ["frontoffice.view"], icon: CalendarClock, keywords: ["meeting", "appointment", "schedule", "parent meeting", "book", "booking", "visitor", "accept", "decline", "reschedule", "headmaster"] },
  { id: "pg-calls", label: "Phone Call Log", section: S.people, module: "frontoffice", target: { tab: "calls" }, perm: ["frontoffice.view"], icon: PhoneCall, keywords: ["call", "phone", "caller", "follow up", "telephone"] },
  { id: "pg-postal", label: "Postal Register", section: S.people, module: "frontoffice", target: { tab: "postal" }, perm: ["frontoffice.view"], icon: Mailbox, keywords: ["mail", "letter", "parcel", "courier", "dispatch", "registered"] },
  { id: "pg-events", label: "School Events", section: S.people, module: "frontoffice", target: { tab: "events" }, perm: ["frontoffice.view"], icon: CalendarRange, keywords: ["pta meeting", "open day", "sports", "prize giving", "calendar", "vacation", "event"] },
  { id: "pg-cert-register", label: "Document Issue Register", section: S.people, module: "certificates", target: { tab: "register" }, perm: ["certificates.view"], icon: FileBadge, keywords: ["certificate", "leaving", "testimonial", "admission letter", "serial", "issued", "revoke", "documents"] },
  { id: "pg-cert-issue", label: "Issue a Document", section: S.people, module: "certificates", target: { tab: "issue" }, perm: ["certificates.manage"], icon: Stamp, keywords: ["issue", "print", "leaving certificate", "testimonial", "introductory letter", "offer"] },
  { id: "pg-cert-formats", label: "Document Formats", section: S.people, module: "certificates", target: { tab: "formats" }, perm: ["certificates.view"], icon: ScrollText, keywords: ["sample", "format", "template", "layout", "a4", "print"] },
  { id: "pg-rbac", label: "Users & Access", section: S.people, module: "rbac", target: { tab: "users" }, perm: ["rbac.manage"], icon: ShieldCheck, keywords: ["accounts", "logins", "passwords", "staff accounts"] },
  { id: "pg-roles", label: "Roles & Permissions", section: S.people, module: "rbac", target: { tab: "roles" }, perm: ["rbac.manage"], icon: ShieldCheck, keywords: ["access control", "custom role", "cashier permissions", "acl", "grant"] },
  { id: "pg-audit", label: "Audit Trail", section: S.system, module: "audit", perm: ["audit.view"], icon: ScrollText, keywords: ["audit", "compliance", "who changed", "before after", "audit log viewer", "audit trail", "activity log", "governance", "forensics"] },

  // ── Website (wave 54 — public school site CMS, CI3 frontend_pages parity) ──
  { id: "pg-website-publish", label: "Website — Publish & Link", section: S.system, module: "website", target: { tab: "publish" }, perm: ["website.manage"], icon: Globe, keywords: ["website", "public site", "publish", "link", "internet", "online presence", "go live", "homepage"] },
  { id: "pg-website-slider", label: "Website — Hero Slider", section: S.system, module: "website", target: { tab: "slider" }, perm: ["website.manage"], icon: GalleryHorizontal, keywords: ["slider", "banner", "hero", "carousel", "slides", "cover image"] },
  { id: "pg-website-events", label: "Website — Events", section: S.system, module: "website", target: { tab: "events" }, perm: ["website.manage"], icon: CalendarRange, keywords: ["events", "upcoming", "open day", "sports", "pta"] },
  { id: "pg-website-news", label: "Website — News", section: S.system, module: "website", target: { tab: "news" }, perm: ["website.manage"], icon: Newspaper, keywords: ["news", "announcements", "stories", "blog", "posts"] },
  { id: "pg-website-gallery", label: "Website — Gallery", section: S.system, module: "website", target: { tab: "gallery" }, perm: ["website.manage"], icon: Image, keywords: ["gallery", "photos", "albums", "pictures", "images"] },
  { id: "pg-website-pages", label: "Website — Pages", section: S.system, module: "website", target: { tab: "pages" }, perm: ["website.manage"], icon: FileText, keywords: ["about us", "terms", "privacy policy", "contact email", "static pages"] },
  { id: "pg-website-staff", label: "Website — Staff Showcase", section: S.system, module: "website", target: { tab: "staff" }, perm: ["website.manage"], icon: UsersRound, keywords: ["staff page", "teachers on website", "show staff", "profiles"] },
  { id: "pg-website-inbox", label: "Website — Contact Inbox", section: S.system, module: "website", target: { tab: "inbox" }, perm: ["website.manage"], icon: Inbox, keywords: ["contact form", "messages", "enquiries", "inbox", "admission enquiry"] },
  // wave 55 — siren & bells · wave 61 Siren Pro
  { id: "pg-siren-live", label: "Siren — Live Console", section: S.system, module: "siren", target: { tab: "live" }, perm: ["siren.manage"], icon: AlarmClock, keywords: ["siren", "bell", "ring", "assembly", "emergency", "alarm", "sound", "gong", "exam timer", "countdown"] },
  { id: "pg-siren-schedule", label: "Siren — Ring Timetable", section: S.system, module: "siren", target: { tab: "schedule" }, perm: ["siren.manage"], icon: CalendarClock, keywords: ["siren schedule", "bell timetable", "periods", "break", "closing time", "rings", "day profile", "exam day", "normal day", "zones", "campus zones", "ai timetable"] },
  { id: "pg-siren-pa", label: "Siren — PA Announcements", section: S.system, module: "siren", target: { tab: "live" }, perm: ["siren.manage"], icon: Megaphone, keywords: ["announcement", "public address", "pa system", "speak", "voice", "intercom", "early closing", "broadcast"] },
  { id: "pg-siren-history", label: "Siren — Firing History", section: S.system, module: "siren", target: { tab: "history" }, perm: ["siren.manage"], icon: History, keywords: ["siren log", "bell history", "firings", "who rang", "reliability", "missed rings"] },
  { id: "pg-siren-tones", label: "Siren — Tones & Wavetable", section: S.system, module: "siren", target: { tab: "tones" }, perm: ["siren.manage"], icon: BellRing, keywords: ["tones", "wail", "chime", "siren sound", "tone editor", "wavetable"] },
  // wave 56 — Nyansapo Office
  { id: "pg-office-files", label: "Office — My Files", section: S.system, module: "office", target: { tab: "all" }, perm: ["office.use"], icon: FileText, keywords: ["office", "documents", "word", "excel", "powerpoint", "type", "editor", "write", "spreadsheet", "slides", "presentation"] },
  { id: "pg-office-docs", label: "Office — Documents", section: S.system, module: "office", target: { tab: "DOC" }, perm: ["office.use"], icon: FileText, keywords: ["word processor", "letter", "report writing", "docs"] },
  { id: "pg-office-sheets", label: "Office — Spreadsheets", section: S.system, module: "office", target: { tab: "SHEET" }, perm: ["office.use"], icon: FileSpreadsheet, keywords: ["excel", "workbook", "marks sheet", "budget", "formula"] },
  { id: "pg-office-slides", label: "Office — Presentations", section: S.system, module: "office", target: { tab: "SLIDE" }, perm: ["office.use"], icon: GalleryHorizontal, keywords: ["powerpoint", "slides", "presentation", "teaching aid"] },

  // ── Sync Center (wave 39 — offline devices, conflicts, journal) ──
  { id: "pg-sync-dash", label: "Sync Dashboard", section: S.system, module: "sync", target: { tab: "dashboard" }, perm: ["sync.view"], icon: Gauge, keywords: ["sync", "offline", "health score", "flush", "timeline", "sync dashboard", "devices at a glance"] },
  { id: "pg-sync-devices", label: "Sync Devices", section: S.system, module: "sync", target: { tab: "devices" }, perm: ["sync.view"], icon: Laptop, keywords: ["pos tablet", "scanner", "register device", "revoke device", "workstation", "device registry", "sync devices"] },
  { id: "pg-sync-conflicts", label: "Sync Conflicts", section: S.system, module: "sync", target: { tab: "conflicts" }, perm: ["sync.view"], icon: GitMerge, keywords: ["conflict", "collision", "local wins", "remote wins", "merge", "replay", "sync conflicts"] },
  { id: "pg-sync-journal", label: "Sync Journal", section: S.system, module: "sync", target: { tab: "journal" }, perm: ["sync.view"], icon: History, keywords: ["journal", "sync log", "audit", "flush history", "duration"] },
  { id: "pg-sync-policy", label: "Sync Policy", section: S.system, module: "sync", target: { tab: "policy" }, perm: ["sync.view"], icon: ShieldCheck, keywords: ["policy", "disable sync", "table management", "queueable", "offline kinds"] },
  { id: "pg-sync-pack", label: "Sync Data Pack", section: S.system, module: "sync", target: { tab: "pack" }, perm: ["sync.view"], icon: Database, keywords: ["offline data", "data pack", "cache", "read sync", "warm pack", "pull", "offline screens"] },
  { id: "pg-sync-reserve", label: "Sync Code Reserve", section: S.system, module: "sync", target: { tab: "reserve" }, perm: ["sync.view"], icon: Receipt, keywords: ["receipt numbers", "offline receipts", "reserve", "lease", "rcp", "atomic counter", "code reserve", "offline code block"] },

  // ── Student Billing (invoices / termly) ──
  { id: "pg-bill-items", label: "Bill Items", section: S.billing, module: "fees", target: { tab: "bill-items" }, perm: ["fees.view"], icon: ListChecks, keywords: ["fee items", "catalogue", "tuition"] },
  { id: "pg-create-inv", label: "Create Invoices", section: S.billing, module: "fees", target: { tab: "create" }, perm: ["fees.manage"], icon: ClipboardPen, keywords: ["bill", "invoice", "charge", "termly"] },
  { id: "pg-invoices", label: "Bulk Manage Invoices", section: S.billing, module: "fees", target: { tab: "invoices" }, perm: ["fees.view"], icon: FileWarning, keywords: ["mass", "write off", "overdue", "bulk"] },
  { id: "pg-inv-receipts", label: "Invoice Receipts", section: S.billing, module: "fees", target: { tab: "receipts" }, perm: ["fees.view"], icon: Printer, keywords: ["print", "thermal", "80mm"] },
  { id: "pg-structures", label: "Fee Structures", section: S.billing, module: "fees", target: { tab: "structures" }, perm: ["fees.view"], icon: Banknote, keywords: ["class fees", "template", "amounts"] },
  { id: "pg-discounts", label: "Discounts", section: S.billing, module: "fees", target: { tab: "discounts" }, perm: ["discounts.manage"], icon: Percent, keywords: ["scholarship", "bursary", "subsidy", "waiver"] },
  { id: "pg-arrears", label: "Arrears Chase-List", section: S.billing, module: "fees", target: { tab: "arrears" }, perm: ["fees.view"], icon: FileWarning, keywords: ["owing", "debtors", "balance", "chase"] },
  { id: "pg-drive", label: "Drive List", section: S.billing, module: "fees", target: { tab: "drive-list" }, perm: ["fees.view", "cashier.reports", "daily.collect"], icon: Truck, keywords: ["drive", "debtors", "board", "streams", "collections walk"] },
  { id: "pg-aging", label: "Receivables Aging", section: S.billing, module: "fees", target: { tab: "aging" }, perm: ["fees.view", "cashier.reports", "daily.collect"], icon: AlarmClock, keywords: ["aging", "buckets", "30 60 90", "overdue", "receivables", "reminder letters", "payment reminders"] },
  { id: "pg-plans", label: "Payment Plans", section: S.billing, module: "fees", target: { tab: "plans" }, perm: ["fees.view"], icon: CalendarClock, keywords: ["installments", "split payment", "pay in parts", "payment schedule", "plan", "terms"] },
  { id: "pg-credits", label: "Student Credits", section: S.billing, module: "fees", target: { tab: "credits" }, perm: ["fees.view"], icon: Wallet, keywords: ["prepaid", "advance", "topup", "wallet"] },
  { id: "pg-mod-approvals", label: "Modification Approvals", section: S.billing, module: "fees", target: { tab: "approvals" }, perm: ["fees.view"], icon: Scale, keywords: ["edit receipt", "amend", "level 1"] },
  { id: "pg-beneficiaries", label: "Fee Beneficiaries", section: S.billing, module: "fees", target: { tab: "beneficiaries" }, perm: ["fees.view"], icon: HeartHandshake, keywords: ["beneficiary", "sponsor", "third party", "who pays", "insurance"] },

  // ── Collections & Cashier ──
  { id: "pg-collect", label: "Fee Collection Portal", section: S.cashier, module: "cashier", target: { tab: "collect" }, perm: ["fees.collect", "daily.collect"], icon: Receipt, keywords: ["pos", "take payment", "counter", "collect fees", "cashier portal"] },
  { id: "pg-cashier-dash", label: "Collections Overview", section: S.cashier, module: "cashier", target: { tab: "portal" }, perm: ["cashier.reports"], icon: BarChart3, keywords: ["takings", "kpi", "today"] },
  { id: "pg-my-collections", label: "My Collections", section: S.cashier, module: "cashier", target: { tab: "collections" }, perm: ["cashier.reports"], icon: HandCoins, keywords: ["my receipts", "report", "csv"] },
  { id: "pg-efficiency", label: "Collection Efficiency", section: S.cashier, module: "cashier", target: { tab: "efficiency" }, perm: ["cashier.reports"], icon: Gauge, keywords: ["collector rankings", "leaderboard", "hourly pattern", "efficiency", "cashier performance", "top collector"] },
  { id: "pg-daily-summary", label: "Daily Summary", section: S.cashier, module: "cashier", target: { tab: "summary" }, perm: ["cashier.reports"], icon: ClipboardList, keywords: ["handover", "close of day", "sign off"] },
  { id: "pg-cashier-receipts", label: "Print Receipts", section: S.cashier, module: "cashier", target: { tab: "receipts" }, perm: ["cashier.reports"], icon: Printer, keywords: ["reprint", "80mm", "thermal"] },
  { id: "pg-student-ledger", label: "Student Ledger", section: S.cashier, module: "cashier", target: { tab: "ledger" }, perm: ["cashier.reports"], icon: ListChecks, keywords: ["statement", "history", "transactions"] },
  { id: "pg-momo", label: "MoMo & Payment Links", section: S.cashier, module: "momo", perm: ["payments.momo"], icon: SmartphoneNfc, keywords: ["hubtel", "paystack", "request", "link", "mtn", "telecel"] },
  { id: "pg-momo-setup", label: "Hubtel Setup", section: S.cashier, module: "momo", target: { tab: "setup" }, perm: ["payments.momo"], icon: Wrench, keywords: ["hubtel setup", "api keys", "callback url", "configure momo", "payment channel setup"] },
  { id: "pg-conductor", label: "Conductor Portal", section: S.cashier, module: "conductor", perm: ["transport.conduct"], icon: Route, keywords: ["bus", "boarding", "morning"] },

  // ── Daily Services & Transport ──
  { id: "pg-pos", label: "Daily Fees Counter", section: S.daily, module: "daily", target: { tab: "pos" }, perm: ["daily.collect"], icon: UtensilsCrossed, keywords: ["pos", "collect daily", "lunch money", "feeding", "cashier"] },
  { id: "pg-wallets", label: "Wallets & Top-Ups", section: S.daily, module: "daily", target: { tab: "wallets" }, perm: ["daily.view"], icon: Wallet, keywords: ["prepaid", "credit", "advance", "transport wallet"] },
  { id: "pg-daily-ledger", label: "Ledger & Arrears", section: S.daily, module: "daily", target: { tab: "ledger" }, perm: ["daily.view"], icon: ListChecks, keywords: ["owing", "outstanding", "debtors"] },
  { id: "pg-services", label: "Services & Enrolment", section: S.daily, module: "daily", target: { tab: "services" }, perm: ["daily.manage"], icon: UtensilsCrossed, keywords: ["lunch", "breakfast", "water", "extra classes", "configure"] },
  { id: "pg-meals", label: "Meals & Opt-Ins", section: S.daily, module: "daily", target: { tab: "meals" }, perm: ["daily.manage"], icon: Coffee, keywords: ["non-eater", "opt out", "skip", "dining", "approve"] },
  { id: "pg-rates", label: "Daily Fee Rates", section: S.daily, module: "daily", target: { tab: "rates" }, perm: ["daily.manage"], icon: HandCoins, keywords: ["price", "class rate", "per class"] },
  { id: "pg-recon", label: "Reconciliation", section: S.daily, module: "daily", target: { tab: "recon" }, perm: ["daily.manage"], icon: BarChart3, keywords: ["collections vs charges", "audit"] },
  { id: "pg-trend", label: "14-Day Trend", section: S.daily, module: "daily", target: { tab: "trend" }, perm: ["daily.view"], icon: BarChart3, keywords: ["chart", "statistics"] },
  { id: "pg-payreport", label: "Daily Payment Report", section: S.daily, module: "daily", target: { tab: "payreport" }, perm: ["daily.view"], icon: ScrollText, keywords: ["daily payment report", "per class payments", "feeding report", "what was collected", "period report"] },
  { id: "pg-transport", label: "Transport", section: S.daily, module: "transport", perm: ["transport.view"], icon: Bus, keywords: ["routes", "bus", "fleet", "vehicles", "assignment"] },
  { id: "pg-transport-fleet", label: "Fleet & Compliance", section: S.daily, module: "transport", target: { tab: "fleet" }, perm: ["transport.view"], icon: Car, keywords: ["vehicles", "roadworthy", "insurance", "dvla", "driver licence", "fleet compliance"] },
  { id: "pg-transport-fares", label: "Fare Report", section: S.daily, module: "transport", target: { tab: "fares" }, perm: ["transport.view"], icon: FileSpreadsheet, keywords: ["fares", "route income", "fare report", "per route"] },
  { id: "pg-boarding", label: "Boarding", section: S.daily, module: "boarding", target: { tab: "houses" }, perm: ["boarding.view"], icon: BedDouble, keywords: ["dormitory", "hostel", "beds"] },
  { id: "pg-boarding-dorms", label: "Dormitories", section: S.daily, module: "boarding", target: { tab: "dorms" }, perm: ["boarding.view"], icon: BedDouble, keywords: ["dorm", "dormitory", "house master", "boarding house"] },
  { id: "pg-boarding-beds", label: "Bed Allocation", section: S.daily, module: "boarding", target: { tab: "beds" }, perm: ["boarding.view"], icon: Rows3, keywords: ["beds", "bed space", "occupancy", "allocate bed"] },
  { id: "pg-boarding-assign", label: "Room Assignment", section: S.daily, module: "boarding", target: { tab: "assign" }, perm: ["boarding.view"], icon: UserCheck, keywords: ["assign boarder", "room", "move learner into dorm"] },
  { id: "pg-boarding-reports", label: "Boarding Reports", section: S.daily, module: "boarding", target: { tab: "reports" }, perm: ["boarding.view"], icon: ScrollText, keywords: ["boarding report", "occupancy report", "house list"] },

  // ── Academics & Exams ──
  { id: "pg-mark", label: "Mark Attendance", section: S.academic, module: "attendance", target: { tab: "register" }, perm: ["attendance.take"], icon: CalendarCheck, keywords: ["register", "roll call", "present", "absent"] },
  { id: "pg-att-analytics", label: "Attendance Analytics", section: S.academic, module: "attendance", target: { tab: "analytics" }, perm: ["attendance.view"], icon: BarChart3, keywords: ["trends", "dashboard", "sick"] },
  { id: "pg-att-monthly", label: "Monthly Register", section: S.academic, module: "attendance", target: { tab: "monthly" }, perm: ["attendance.view"], icon: CalendarDays, keywords: ["grid", "month", "report"] },
  { id: "pg-att-scanner", label: "Barcode Scanner", section: S.academic, module: "attendance", target: { tab: "scanner" }, perm: ["attendance.view"], icon: ScanLine, keywords: ["camera", "qr", "id card"] },
  { id: "pg-classes", label: "Classes & Timetable", section: S.academic, module: "classes", perm: ["classes.view"], icon: BookOpen, keywords: ["streams", "sections", "periods"] },
  { id: "pg-tt-teachers", label: "Teacher Timetables", section: S.academic, module: "timetable", target: { tab: "teachers" }, perm: ["classes.view"], icon: CalendarClock, keywords: ["weekly routine", "teacher grid", "clash", "double booked", "load", "free periods"] },
  { id: "pg-tt-cover", label: "Cover Planner", section: S.academic, module: "timetable", target: { tab: "cover" }, perm: ["classes.view"], icon: UserCheck, keywords: ["absent teacher", "substitute", "substitution", "cover lesson", "who takes my class"] },
  { id: "pg-marks", label: "Enter Marks", section: S.academic, module: "gradebook", target: { tab: "assessments" }, perm: ["gradebook.enter"], icon: ClipboardList, keywords: ["gradebook", "scores", "assessment"] },
  { id: "pg-portfolio", label: "Portfolio Assessment", section: S.academic, module: "gradebook", target: { tab: "portfolio" }, perm: ["gradebook.enter"], icon: GalleryHorizontal, keywords: ["project", "rubric"] },
  { id: "pg-sba", label: "SBA & Basal", section: S.academic, module: "gradebook", target: { tab: "sba" }, perm: ["gradebook.enter"], icon: Layers, keywords: ["basal", "creche", "continous"] },
  { id: "pg-creche", label: "Early Years Marks", section: S.academic, module: "gradebook", target: { tab: "creche" }, perm: ["gradebook.enter"], icon: HeartPulse, keywords: ["kindergarten", "kg", "nursery", "montessori"] },
  { id: "pg-gb-analytics", label: "Gradebook Analytics", section: S.academic, module: "gradebook", target: { tab: "analytics" }, perm: ["gradebook.view"], icon: BarChart3, keywords: ["subject performance", "class average"] },
  { id: "pg-homework", label: "Homework Board", section: S.academic, module: "homework", perm: ["homework.view"], icon: BookPlus, keywords: ["assignment", "due", "marks", "exercise"] },
  { id: "pg-homework-new", label: "Post an Assignment", section: S.academic, module: "homework", target: { tab: "new" }, perm: ["homework.manage"], icon: BookPlus, keywords: ["new homework", "ai draft", "notify parents", "sms"] },
  { id: "pg-results", label: "Results Broadsheet", section: S.academic, module: "results", target: { tab: "grid" }, perm: ["reports.view"], icon: Award, keywords: ["term results", "report cards", "bece grades", "positions", "aggregate", "publish"] },
  { id: "pg-results-tabulation", label: "Exam Tabulation Sheet", section: S.academic, module: "results", target: { tab: "tabulation" }, perm: ["reports.view"], icon: Table2, keywords: ["tabulation", "master sheet", "exams officer", "raw scores", "class exam total", "ca 30 exam 70", "cummulative pack", "print tabulation"] },
  { id: "pg-results-analytics", label: "Term Analytics", section: S.academic, module: "results", target: { tab: "analytics" }, perm: ["reports.view"], icon: BarChart3, keywords: ["waec distribution", "pass rate", "weak subjects", "distinctions", "a1 f9", "term analytics"] },
  { id: "pg-marksheet", label: "Marksheet", section: S.academic, module: "results", target: { tab: "marksheet" }, perm: ["reports.view"], icon: Table2, keywords: ["marksheet", "per subject scores", "class marksheet", "entry sheet"] },
  { id: "pg-promotion", label: "Promotion List", section: S.academic, module: "results", target: { tab: "promotion" }, perm: ["reports.view"], icon: ArrowUpRight, keywords: ["promotion list", "who moves up", "repeat", "graduating class"] },
  { id: "pg-radar", label: "Early-Warning Radar", section: S.academic, module: "radar", perm: ["ai.use"], icon: Radar, keywords: ["at risk", "arrears", "attendance", "early warning", "intervention", "guardian sms", "risk score", "flagged learners"] },
  { id: "pg-discipline", label: "Conduct Register", section: S.academic, module: "discipline", target: { tab: "register" }, perm: ["discipline.view"], icon: Gavel, keywords: ["discipline", "incident", "offence", "suspension", "warning", "conduct register"] },
  { id: "pg-commendations", label: "Commendations", section: S.academic, module: "discipline", target: { tab: "commendations" }, perm: ["discipline.view"], icon: Award, keywords: ["awards", "good deed", "merit", "praise", "positive conduct"] },
  { id: "pg-discipline-profiles", label: "Learner Conduct Profiles", section: S.academic, module: "discipline", target: { tab: "profiles" }, perm: ["discipline.view"], icon: ScrollText, keywords: ["conduct history", "behaviour record", "repeat offender", "case timeline"] },
  { id: "pg-discipline-analytics", label: "Conduct Analytics", section: S.academic, module: "discipline", target: { tab: "analytics" }, perm: ["discipline.view"], icon: BarChart3, keywords: ["offence trends", "class conduct ranking", "behaviour analytics"] },
  { id: "pg-sickbay", label: "Sick Bay Register", section: S.academic, module: "health", target: { tab: "sickbay" }, perm: ["health.view"], icon: Stethoscope, keywords: ["clinic", "sick bay", "infirmary", "nurse", "health", "fever", "malaria", "sickbay register", "first aid"] },
  { id: "pg-screenings", label: "Health Screenings", section: S.academic, module: "health", target: { tab: "screenings" }, perm: ["health.view"], icon: Ruler, keywords: ["shep", "screening", "height", "weight", "bmi", "vision", "hearing", "growth check"] },
  { id: "pg-health-profiles", label: "Learner Health Profiles", section: S.academic, module: "health", target: { tab: "profiles" }, perm: ["health.view"], icon: HeartPulse, keywords: ["medical history", "blood group", "allergies", "medical conditions", "health record", "emergency contact"] },
  { id: "pg-health-analytics", label: "Wellness Analytics", section: S.academic, module: "health", target: { tab: "analytics" }, perm: ["health.view"], icon: Activity, keywords: ["visit trends", "top complaints", "frequent visitors", "sick bay load", "wellness analytics"] },
  { id: "pg-counsel", label: "G&C Case Board", section: S.academic, module: "counsel", perm: ["counsel.view"], icon: HandHeart, keywords: ["guidance", "counselling", "counselor", "confidential", "case file", "referral", "dovvsu", "social welfare", "abuse report", "g&c"] },
  { id: "pg-counsel-followups", label: "Counselling Follow-ups", section: S.academic, module: "counsel", target: { tab: "followups" }, perm: ["counsel.view"], icon: CalendarClock, keywords: ["follow up", "promise", "check on learner", "remind counsellor", "overdue"] },
  { id: "pg-counsel-analytics", label: "G&C Analytics", section: S.academic, module: "counsel", target: { tab: "analytics" }, perm: ["counsel.view"], icon: Activity, keywords: ["counselling report", "cases by category", "referrals out", "resolution rate", "termly g&c"] },
  { id: "pg-clubs", label: "Club Register", section: S.academic, module: "clubs", target: { tab: "register" }, perm: ["clubs.view"], icon: Trophy, keywords: ["clubs", "societies", "co-curricular", "club register", "patron", "membership", "cadet", "scripture union", "science club"] },
  { id: "pg-club-meetings", label: "Club Meetings", section: S.academic, module: "clubs", target: { tab: "meetings" }, perm: ["clubs.view"], icon: ClipboardList, keywords: ["meeting register", "club attendance", "minutes", "present absent excused"] },
  { id: "pg-club-events", label: "Competitions & Events", section: S.academic, module: "clubs", target: { tab: "events" }, perm: ["clubs.view"], icon: Medal, keywords: ["inter-schools", "quiz", "competition", "festival", "debate", "cultural", "placement", "zonal", "regional"] },
  { id: "pg-club-profiles", label: "Co-curricular Profiles", section: S.academic, module: "clubs", target: { tab: "profiles" }, perm: ["clubs.view"], icon: BookUser, keywords: ["club membership history", "offices held", "represented school", "participation"] },
  { id: "pg-club-analytics", label: "Participation Analytics", section: S.academic, module: "clubs", target: { tab: "analytics" }, perm: ["clubs.view"], icon: BarChart3, keywords: ["class participation", "club sizes", "attendance rate trend", "category mix"] },
  { id: "pg-notes", label: "Lesson Notes", section: S.academic, module: "curriculum", target: { tab: "notes" }, perm: ["curriculum.manage"], icon: NotebookPen, keywords: ["ges", "strand", "indicator", "scheme of learning", "weekly notes"] },
  { id: "pg-note-review", label: "Review Lesson Notes", section: S.academic, module: "curriculum", target: { tab: "review" }, perm: ["curriculum.review"], icon: BadgeCheck, keywords: ["endorse", "hod", "return"] },
  { id: "pg-templates", label: "Note Templates", section: S.academic, module: "curriculum", target: { tab: "templates" }, perm: ["curriculum.manage"], icon: FileSpreadsheet, keywords: ["reusable", "format"] },
  { id: "pg-syllabus", label: "Scheme of Learning", section: S.academic, module: "curriculum", target: { tab: "syllabus" }, perm: ["curriculum.view"], icon: BookMarked, keywords: ["syllabus", "topics", "week"] },
  { id: "pg-materials", label: "Study Materials", section: S.academic, module: "curriculum", target: { tab: "materials" }, perm: ["curriculum.view"], icon: BookOpen, keywords: ["uploads", "documents", "resources"] },
  { id: "pg-completion", label: "Completion Dashboard", section: S.academic, module: "curriculum", target: { tab: "completion" }, perm: ["curriculum.view"], icon: Timer, keywords: ["coverage", " pace", "progress"] },
  { id: "pg-framework", label: "Curriculum Framework", section: S.academic, module: "curriculum", target: { tab: "framework" }, perm: ["curriculum.view"], icon: Network, keywords: ["strands", "sub strands", "content standards", "indicators", "nacca", "cambridge", "ib"] },
  { id: "pg-reports", label: "Terminal Reports", section: S.academic, module: "reports", target: { tab: "cards" }, perm: ["reports.view"], icon: GraduationCap, keywords: ["report card", "terminal", "bece"] },
  { id: "pg-cumulative", label: "Cumulative Records", section: S.academic, module: "reports", target: { tab: "cumulative" }, perm: ["reports.view"], icon: ScrollText, keywords: ["cum record", "history"] },
  { id: "pg-papers", label: "BECE Papers", section: S.academic, module: "reports", target: { tab: "papers" }, perm: ["reports.view"], icon: Flag, keywords: ["bece", "mock", "questions"] },
  { id: "pg-reports-control", label: "Results Control", section: S.academic, module: "reports", target: { tab: "control" }, perm: ["reports.view"], icon: ShieldCheck, keywords: ["results control", "score control", "approve marks", "lock results", "control sheet"] },
  { id: "pg-reports-finance", label: "Financial Statements", section: S.academic, module: "reports", target: { tab: "finance" }, perm: ["reports.view"], icon: Scale, keywords: ["financial statements", "income statement", "balance sheet", "school finance report"] },
  { id: "pg-exams", label: "Online Exams", section: S.academic, module: "exams", perm: ["exams.online"], icon: Laptop, keywords: ["quiz", "test", "cbt"] },
  { id: "pg-exam-studio", label: "AI Exam Paper Studio", section: S.academic, module: "exams", target: { tab: "studio" }, perm: ["exams.online"], icon: Sparkles, keywords: ["generate exam", "question paper", "mock bece", "marking scheme", "objectives", "theory", "ai paper"] },
  { id: "pg-exam-hall", label: "Exam Hall Seating", section: S.academic, module: "exams", target: { tab: "hall" }, perm: ["exams.online"], icon: Grid3x3, keywords: ["seating plan", "seat candidates", "invigilator", "hall", "anti-copy", "interleave"] },
  { id: "pg-exam-timetable", label: "Exam Timetable & Invigilation", section: S.academic, module: "exams", target: { tab: "schedule" }, perm: ["exams.online"], icon: CalendarClock, keywords: ["exam timetable", "docket", "exam schedule", "invigilation", "invigilator duty", "papers per day", "print docket", "auto draft exams"] },
  { id: "pg-waec", label: "WAEC Candidacy", section: S.academic, module: "waec", target: { tab: "candidates" }, perm: ["exams.waec"], icon: IdCard, keywords: ["bece", "wassce", "index number", "centre", "candidate", "registration"] },
  { id: "pg-waec-mocks", label: "WAEC Mock Results", section: S.academic, module: "waec", target: { tab: "mocks" }, perm: ["exams.waec"], icon: IdCard, keywords: ["mock", "trial exam", "objective", "theory"] },
  { id: "pg-waec-analysis", label: "WAEC Mock Analysis", section: S.academic, module: "waec", target: { tab: "analysis" }, perm: ["exams.waec"], icon: IdCard, keywords: ["aggregate", "best six", "subject pass rate", "progression"] },
  // NTC CPD & licensure (wave 58 — Ghana National Teaching Council)
  { id: "pg-ntc-licences", label: "NTC Licences", section: S.people, module: "staffcpd", target: { tab: "licences" }, perm: ["staffcpd.view"], icon: BadgeCheck, keywords: ["ntc", "national teaching council", "teacher licence", "license", "renewal", "expiry", "professional", "provisional"] },
  { id: "pg-cpd-log", label: "CPD Log", section: S.people, module: "staffcpd", target: { tab: "log" }, perm: ["staffcpd.view"], icon: NotebookPen, keywords: ["cpd", "continuous professional development", "in-service training", "workshop", "points", "verify", "certificate"] },
  { id: "pg-cpd-board", label: "CPD Points Board", section: S.people, module: "staffcpd", target: { tab: "board" }, perm: ["staffcpd.view"], icon: Target, keywords: ["cpd points", "target", "cycle", "mandatory", "rank based", "recommended", "on track"] },
  // GES EMIS annual return (wave 58 — the school census)
  { id: "pg-emis-preview", label: "EMIS Census Preview", section: S.system, module: "emis", target: { tab: "preview" }, perm: ["emis.manage"], icon: FileSpreadsheet, keywords: ["emis", "census", "annual return", "ges", "enrolment statistics", "school data", "filing"] },
  { id: "pg-emis-archive", label: "EMIS Archive", section: S.system, module: "emis", target: { tab: "archive" }, perm: ["emis.manage"], icon: FileSpreadsheet, keywords: ["filed returns", "census history", "emis archive", "snapshot"] },
  { id: "pg-library", label: "Library", section: S.academic, module: "library", perm: ["library.view"], icon: BookOpen, keywords: ["books", "catalogue", "borrow", "return"] },
  /* wave 122 — library circulation tabs as deep-link pages */
  { id: "pg-lib-circulation", label: "Circulation Desk", section: S.academic, module: "library", target: { tab: "circulation" }, perm: ["library.view"], icon: BookUser, keywords: ["on loan", "issue book", "return book", "circulation"] },
  { id: "pg-lib-overdue", label: "Overdue & Fines", section: S.academic, module: "library", target: { tab: "overdue" }, perm: ["library.view"], icon: AlarmClock, keywords: ["overdue books", "fines", "late returns", "damaged"] },
  { id: "pg-lib-requests", label: "Book Requests", section: S.academic, module: "library", target: { tab: "requests" }, perm: ["library.view"], icon: FileSearch, keywords: ["request a book", "reservation", "hold"] },
  { id: "pg-lib-history", label: "Loan History", section: S.academic, module: "library", target: { tab: "history" }, perm: ["library.view"], icon: History, keywords: ["loan history", "borrowing history", "past loans"] },
  /* wave 122 — the Graduation Center (two-door wave 92/93): every door & the
     register as deep-link pages */
  { id: "pg-alumni", label: "Graduation Center", section: S.academic, module: "alumni", target: { tab: "overview" }, perm: ["alumni.view"], icon: GraduationCap, keywords: ["graduation", "alumni", "off roll", "two doors", "leavers"] },
  { id: "pg-alumni-stage", label: "Stage Ceremonies", section: S.academic, module: "alumni", target: { tab: "stage" }, perm: ["alumni.view"], icon: Trophy, keywords: ["stage ceremony", "graduation ceremony", "speech day", "stays enrolled"] },
  { id: "pg-alumni-terminal", label: "Terminal Graduation", section: S.academic, module: "alumni", target: { tab: "terminal" }, perm: ["alumni.view"], icon: DoorOpen, keywords: ["terminal graduation", "bece", "wassce", "graduate finalists", "off roll"] },
  { id: "pg-alumni-register", label: "Alumni Register", section: S.academic, module: "alumni", target: { tab: "register" }, perm: ["alumni.view"], icon: UsersRound, keywords: ["alumni register", "former students", "old boys", "leavers list"] },
  { id: "pg-alumni-certs", label: "Alumni Certificates", section: S.academic, module: "alumni", target: { tab: "certs" }, perm: ["alumni.view"], icon: FileBadge, keywords: ["alumni certificate", "testimonial", "reprint", "leaving cert"] },

  // ── Finance & Communication ──
  { id: "pg-finance", label: "Finance Analytics", section: S.finance, module: "finance", target: { tab: "income" }, perm: ["finance.view"], icon: PieChart, keywords: ["income", "expenditure", "charts"] },
  { id: "pg-income", label: "Income Statements", section: S.finance, module: "finance", target: { tab: "income" }, perm: ["finance.view"], icon: Bank, keywords: ["revenue", "streams"] },
  { id: "pg-cashier-recon", label: "Cashier Reconciliation", section: S.finance, module: "finance", target: { tab: "cashier" }, perm: ["finance.view"], icon: Scale, keywords: ["variance", "cash vs momo"] },
  { id: "pg-gl", label: "General Ledger", section: S.finance, module: "finance", target: { tab: "ledger" }, perm: ["finance.view"], icon: ListChecks, keywords: ["journal", "entries"] },
  { id: "pg-finance-aging", label: "Receivables Aging", section: S.finance, module: "finance", target: { tab: "aging" }, perm: ["finance.view"], icon: Timer, keywords: ["debt", "buckets", "30 60 90"] },
  { id: "pg-bills", label: "Bills & Utilities", section: S.finance, module: "finance", target: { tab: "bills" }, perm: ["finance.view"], icon: ShoppingBasket, keywords: ["utilities", "invoices to pay"] },
  { id: "pg-expenditure", label: "Expenditure", section: S.finance, module: "finance", target: { tab: "expenditure" }, perm: ["finance.manage"], icon: Banknote, keywords: ["expenses", "spending", "petty"] },
  { id: "pg-finance-alerts", label: "Financial Alerts", section: S.finance, module: "finance", target: { tab: "alerts" }, perm: ["finance.view"], icon: BellRing, keywords: ["alerts", "budget overrun", "cash low", "watchlist", "financial alerts center"] },
  { id: "pg-finance-advanced", label: "Advanced Analytics", section: S.finance, module: "finance", target: { tab: "advanced" }, perm: ["finance.view"], icon: BarChart3, keywords: ["advanced analytics", "cohort trends", "deep finance charts"] },
  { id: "pg-finance-statements", label: "Bank Statements", section: S.finance, module: "finance", target: { tab: "statements" }, perm: ["finance.view"], icon: ScrollText, keywords: ["statements", "receivables", "payables", "item monthly", "ap aging"] },
  { id: "pg-payroll", label: "Payroll Runs", section: S.finance, module: "payroll", target: { tab: "runs" }, perm: ["payroll.view"], icon: Calculator, keywords: ["salaries", "wages", "payslip"] },
  { id: "pg-payroll-staff", label: "Staff Payroll", section: S.finance, module: "payroll", target: { tab: "staff" }, perm: ["payroll.view"], icon: Users, keywords: ["per staff", "history"] },
  { id: "pg-ssnit", label: "SSNIT", section: S.finance, module: "payroll", target: { tab: "ssnit" }, perm: ["payroll.view"], icon: ShieldCheck, keywords: ["tier 1", "tier 2", "pension", "social security"] },
  { id: "pg-statutory", label: "Statutory Returns", section: S.finance, module: "payroll", target: { tab: "statutory" }, perm: ["payroll.view"], icon: FileSpreadsheet, keywords: ["gra", "paye", "returns"] },
  { id: "pg-payroll-ghana", label: "Ghana Payroll Maths", section: S.finance, module: "payroll", target: { tab: "ghana" }, perm: ["payroll.view"], icon: Calculator, keywords: ["ghana payroll", "paye bands", "tier 1 tier 2", "ssnit rates", "payroll formula"] },
  { id: "pg-inventory", label: "Store & Inventory", section: S.finance, module: "inventory", target: { tab: "items" }, perm: ["inventory.view"], icon: Package, keywords: ["stock", "items", "tuck"] },
  { id: "pg-shop", label: "School Shop", section: S.finance, module: "shop", perm: ["shop.view"], icon: Store, keywords: ["shop", "stationery", "uniform", "orders", "deliver", "attendant", "parent shop", "wave 77"] },
  { id: "pg-shop-catalog", label: "Shop Catalog", section: S.finance, module: "shop", target: { tab: "catalog" }, perm: ["shop.view"], icon: ShoppingBasket, keywords: ["catalog", "shop items", "uniform prices", "stock for sale"] },
  { id: "pg-store-pos", label: "Store POS", section: S.finance, module: "inventory", target: { tab: "pos" }, perm: ["inventory.pos"], icon: ShoppingBasket, keywords: ["sell", "tuck shop", "sales"] },
  { id: "pg-sales-log", label: "POS Sales Log", section: S.finance, module: "inventory", target: { tab: "sales" }, perm: ["inventory.view"], icon: Receipt, keywords: ["sales log", "sold items", "pos history", "till sales"] },
  { id: "pg-low-stock", label: "Low Stock", section: S.finance, module: "inventory", target: { tab: "low" }, perm: ["inventory.view"], icon: Wrench, keywords: ["reorder", "minimum"] },
  { id: "pg-movements", label: "Stock Movements", section: S.finance, module: "inventory", target: { tab: "movements" }, perm: ["inventory.view"], icon: Rows3, keywords: ["in", "out", "adjust"] },
  { id: "pg-returns", label: "Store Returns", section: S.finance, module: "inventory", target: { tab: "returns" }, perm: ["inventory.view"], icon: Sparkles, keywords: ["refund", "damage"] },
  { id: "pg-orders", label: "Purchase Orders", section: S.finance, module: "inventory", target: { tab: "orders" }, perm: ["inventory.manage"], icon: FileSpreadsheet, keywords: ["procurement", "po"] },
  { id: "pg-suppliers", label: "Suppliers", section: S.finance, module: "inventory", target: { tab: "suppliers" }, perm: ["inventory.manage"], icon: Trees, keywords: ["vendors", "wholesale"] },
  { id: "pg-sms", label: "SMS Centre", section: S.finance, module: "sms", perm: ["sms.view"], icon: Smartphone, keywords: ["text", "message", "compose", "bulk"] },
  { id: "pg-sms-auto", label: "SMS Automation", section: S.finance, module: "sms", target: { tab: "automations" }, perm: ["sms.send"], icon: MessageSquareText, keywords: ["triggers", "birthday", "arrears reminder"] },
  { id: "pg-email", label: "Email Channel", section: S.finance, module: "sms", target: { tab: "email" }, perm: ["email.send"], icon: MessageSquareText, keywords: ["smtp", "invoice email", "bulk email", "mail"] },
  /* wave 122 — the rest of the SMS centre tabs as deep-link pages */
  { id: "pg-sms-marks", label: "Send by Marks", section: S.finance, module: "sms", target: { tab: "marks" }, perm: ["sms.send"], icon: ClipboardList, keywords: ["send by marks", "results sms", "below average text"] },
  { id: "pg-sms-templates", label: "SMS Templates", section: S.finance, module: "sms", target: { tab: "templates" }, perm: ["sms.view"], icon: FileText, keywords: ["template", "saved message", "reusable sms"] },
  { id: "pg-sms-history", label: "SMS History", section: S.finance, module: "sms", target: { tab: "history" }, perm: ["sms.view"], icon: History, keywords: ["history", "delivered", "sent log", "failed sms"] },
  { id: "pg-sms-noticeboard", label: "Noticeboard Broadcasts", section: S.finance, module: "sms", target: { tab: "noticeboard" }, perm: ["sms.send"], icon: Megaphone, keywords: ["noticeboard", "broadcast", "announce to all parents"] },
  { id: "pg-sms-settings", label: "SMS Settings", section: S.finance, module: "sms", target: { tab: "settings" }, perm: ["sms.view"], icon: SettingsIcon, keywords: ["sender id", "sms settings", "gateway", "credit"] },
  { id: "pg-messages", label: "Messages", section: S.finance, module: "messages", perm: ["messages.use"], icon: MessageSquareText, keywords: ["internal", "inbox", "thread", "staff messaging", "compose", "attachment"] },
  { id: "pg-accounts", label: "Accounts & Ledger", section: S.finance, module: "accounts", perm: ["accounts.view"], icon: Landmark, keywords: ["double entry", "chart of accounts", "accounting", "books"] },
  { id: "pg-coa", label: "Chart of Accounts", section: S.finance, module: "accounts", target: { tab: "chart" }, perm: ["accounts.view"], icon: Landmark, keywords: ["account codes", "asset", "liability", "equity", "revenue", "expense"] },
  { id: "pg-journal", label: "Journal Entries", section: S.finance, module: "accounts", target: { tab: "journal" }, perm: ["accounts.view"], icon: ClipboardList, keywords: ["debit", "credit", "posting", "double entry"] },
  { id: "pg-bank", label: "Bank Accounts", section: S.finance, module: "accounts", target: { tab: "bank" }, perm: ["accounts.view"], icon: Landmark, keywords: ["momo wallet", "bank", "transactions", "deposits"] },
  { id: "pg-reconcile", label: "Bank Reconciliation", section: S.finance, module: "accounts", target: { tab: "reconcile" }, perm: ["accounts.view"], icon: Scale, keywords: ["statement", "matching", "auto match", "unmatched"] },
  { id: "pg-acc-reports", label: "Accounting Reports", section: S.finance, module: "accounts", target: { tab: "reports" }, perm: ["accounts.view"], icon: FileSpreadsheet, keywords: ["trial balance", "balance sheet", "income statement", "general ledger"] },
  { id: "pg-budgets", label: "Budgets & Fiscal Years", section: S.finance, module: "budget", perm: ["budget.view"], icon: PiggyBank, keywords: ["budget planning", "fiscal year", "variance", "allocation", "bgt"] },
  { id: "pg-ai", label: "AI Assistant", section: S.finance, module: "ai", perm: ["ai.use"], icon: BrainCircuit, keywords: ["chat", "help", "glm"] },
  { id: "pg-ai-insights", label: "AI Insights & Risk", section: S.finance, module: "ai", target: { tab: "insights" }, perm: ["ai.use"], icon: Sparkles, keywords: ["insights", "risk", "ai report", "predictions"] },

  // ── System & Administration ──
  { id: "pg-set-profile", label: "School Profile", section: S.system, module: "settings", target: { tab: "profile" }, perm: ["settings.manage"], icon: SettingsIcon, keywords: ["name", "logo", "curricula", "ges cambridge ib"] },
  { id: "pg-set-system", label: "System Settings", section: S.system, module: "settings", target: { tab: "system" }, perm: ["settings.manage"], icon: SettingsIcon, keywords: ["currency", "receipts", "defaults"] },
  { id: "pg-set-branding", label: "Branding & Logos", section: S.system, module: "settings", target: { tab: "branding" }, perm: ["settings.manage"], icon: Sparkles, keywords: ["logo", "signature", "ssnit logo", "kente"] },
  { id: "pg-set-theme", label: "Theme & Colours", section: S.system, module: "settings", target: { tab: "theme" }, perm: ["settings.theme"], icon: Palette, keywords: ["theme", "colour scheme", "primary color", "secondary", "accent", "skin", "branding colors", "app_theme", "school colors"] },
  { id: "pg-set-classes", label: "Classrooms", section: S.system, module: "settings", target: { tab: "classes" }, perm: ["settings.manage"], icon: BookOpen, keywords: ["streams", "sections", "levels"] },
  { id: "pg-set-subjects", label: "Subjects", section: S.system, module: "settings", target: { tab: "subjects" }, perm: ["settings.manage"], icon: BookMarked, keywords: ["courses", "maths", "english"] },
  { id: "pg-set-calendar", label: "Calendar & Terms", section: S.system, module: "settings", target: { tab: "calendar" }, perm: ["settings.manage"], icon: CalendarDays, keywords: ["terms", "sessions", "vacation"] },
  { id: "pg-set-grading", label: "Grading Scale", section: S.system, module: "settings", target: { tab: "grading" }, perm: ["settings.manage"], icon: Scale, keywords: ["grades", "1-9", "wassce"] },
  { id: "pg-set-statutory", label: "Statutory Rates", section: S.system, module: "settings", target: { tab: "statutory" }, perm: ["settings.manage"], icon: ShieldCheck, keywords: ["ssnit", "paye", "tax"] },
  { id: "pg-set-staff", label: "Staff & Users Setup", section: S.system, module: "settings", target: { tab: "staff" }, perm: ["settings.manage"], icon: Users, keywords: ["teachers", "employees"] },
  { id: "pg-set-earlyyears", label: "Early Years Setup", section: S.system, module: "settings", target: { tab: "earlyyears" }, perm: ["settings.manage"], icon: HeartPulse, keywords: ["creche", "montessori", "baseline"] },
  { id: "pg-set-sba", label: "SBA Weights", section: S.system, module: "settings", target: { tab: "sba" }, perm: ["settings.manage"], icon: Layers, keywords: ["assessment weights", "breakdown"] },
  { id: "pg-set-waec", label: "WAEC & BECE Setup", section: S.system, module: "settings", target: { tab: "waec" }, perm: ["settings.manage"], icon: Flag, keywords: ["bece", "external exam"] },
  { id: "pg-set-backup", label: "Database Backups", section: S.system, module: "settings", target: { tab: "backup" }, perm: ["backup.manage"], icon: DatabaseBackup, keywords: ["backup", "restore", "dump", "download sql", "snapshot"] },
  { id: "pg-set-reportlib", label: "Report Library", section: S.system, module: "settings", target: { tab: "reportlib" }, perm: ["settings.manage"], icon: BookOpen, keywords: ["report library", "report formats", "report templates", "custom reports"] },

  // ── Self-service portals ──
  { id: "pg-portal", label: "Parent Portal", section: "Self-Service", module: "portal", roles: ["PARENT"], icon: Users, keywords: ["my children", "fees", "guardian"] },
  /* wave 86 — every parent portal section as its own deep-link page: the
     Start search + A–Z browse find each item directly, mirroring the
     sidebar groups (Family / Academics / Finance / School life). */
  { id: "pg-portal-children", label: "My children", section: "Self-Service", module: "portal", target: { tab: "children" }, roles: ["PARENT"], icon: Users, keywords: ["wards", "kids", "family", "guardian"] },
  { id: "pg-portal-teachers", label: "Teachers", section: "Self-Service", module: "portal", target: { tab: "teachers" }, roles: ["PARENT"], icon: School, keywords: ["class teacher", "subject teachers", "contact"] },
  { id: "pg-portal-homework", label: "Homework", section: "Self-Service", module: "portal", target: { tab: "homework" }, roles: ["PARENT"], icon: BookPlus, keywords: ["assignments", "due", "marks"] },
  { id: "pg-portal-exams", label: "Exams", section: "Self-Service", module: "portal", target: { tab: "exams" }, roles: ["PARENT"], icon: CalendarDays, keywords: ["exam timetable", "venues", "dates"] },
  { id: "pg-portal-assessment", label: "Assessment reports", section: "Self-Service", module: "portal", target: { tab: "assessment" }, roles: ["PARENT"], icon: BarChart3, keywords: ["CA", "exam marks", "30%", "70%", "report card", "terminal report", "cumulative"] },
  { id: "pg-portal-attendance", label: "Attendance", section: "Self-Service", module: "portal", target: { tab: "attendance" }, roles: ["PARENT"], icon: CalendarCheck, keywords: ["absent", "present", "late", "register"] },
  { id: "pg-portal-fees", label: "Fees & payments", section: "Self-Service", module: "portal", target: { tab: "fees" }, roles: ["PARENT"], icon: Wallet, keywords: ["bills", "invoices", "balances", "receipts", "momo", "pay online"] },
  { id: "pg-portal-discounts", label: "Scholarships & discounts", section: "Self-Service", module: "portal", target: { tab: "discounts" }, roles: ["PARENT"], icon: BadgePercent, keywords: ["bursary", "waiver", "scholarship", "fee waiver"] },
  { id: "pg-portal-library", label: "Library", section: "Self-Service", module: "portal", target: { tab: "library" }, roles: ["PARENT"], icon: BookOpen, keywords: ["books", "loans", "borrowing history", "fines", "request a book"] },
  { id: "pg-portal-meals", label: "Meals & dining", section: "Self-Service", module: "portal", target: { tab: "meals" }, roles: ["PARENT"], icon: UtensilsCrossed, keywords: ["lunch", "dining", "opt out", "feeding", "tuck shop"] },
  { id: "pg-portal-transport", label: "Transport", section: "Self-Service", module: "portal", target: { tab: "transport" }, roles: ["PARENT"], icon: Bus, keywords: ["bus", "route", "driver", "pickup", "boarding"] },
  { id: "pg-portal-shop", label: "School shop", section: "Self-Service", module: "portal", target: { tab: "shop" }, roles: ["PARENT"], icon: Store, keywords: ["uniform", "stationery", "orders", "buy", "basket"] },
  { id: "pg-portal-messages", label: "Messages", section: "Self-Service", module: "portal", target: { tab: "messages" }, roles: ["PARENT"], icon: MessageSquareText, keywords: ["SMS", "school office", "inbox", "chat"] },
  { id: "pg-campus", label: "Learner Portal", section: "Self-Service", module: "campus", roles: ["STUDENT"], icon: Armchair, keywords: ["my results", "homework"] },
  /* wave 87 — every learner portal section as its own deep-link page,
     mirroring the new grouped learner sidebar (Academics / School life):
     the Start search + A–Z browse find each item directly. */
  { id: "pg-campus-overview", label: "My overview", section: "Self-Service", module: "campus", target: { tab: "overview" }, roles: ["STUDENT"], icon: HomeIcon, keywords: ["dashboard", "today", "notices", "timetable today", "event calendar", "birthdays"] },
  { id: "pg-campus-homework", label: "My homework", section: "Self-Service", module: "campus", target: { tab: "homework" }, roles: ["STUDENT"], icon: BookPlus, keywords: ["assignments", "due", "submit"] },
  { id: "pg-campus-timetable", label: "My timetable", section: "Self-Service", module: "campus", target: { tab: "timetable" }, roles: ["STUDENT"], icon: CalendarDays, keywords: ["class routine", "periods", "subjects", "exam timetable"] },
  { id: "pg-campus-subjects", label: "My subjects", section: "Self-Service", module: "campus", target: { tab: "subjects" }, roles: ["STUDENT"], icon: BookOpen, keywords: ["subjects", "courses", "core"] },
  { id: "pg-campus-teachers", label: "My teachers", section: "Self-Service", module: "campus", target: { tab: "teachers" }, roles: ["STUDENT"], icon: Users, keywords: ["teacher list", "subject teachers", "class teacher"] },
  { id: "pg-campus-results", label: "My results", section: "Self-Service", module: "campus", target: { tab: "results" }, roles: ["STUDENT"], icon: GraduationCap, keywords: ["report card", "terminal report", "marks", "positions"] },
  { id: "pg-campus-attendance", label: "My attendance", section: "Self-Service", module: "campus", target: { tab: "attendance" }, roles: ["STUDENT"], icon: CalendarCheck, keywords: ["present", "absent", "late", "register", "monthly report"] },
  { id: "pg-campus-exams", label: "Online exams", section: "Self-Service", module: "campus", target: { tab: "exams" }, roles: ["STUDENT"], icon: Laptop, keywords: ["sit exam", "paper", "cbt", "mock"] },
  { id: "pg-campus-fees", label: "Fees & receipts", section: "Self-Service", module: "campus", target: { tab: "fees" }, roles: ["STUDENT"], icon: Wallet, keywords: ["invoice", "payment", "receipts", "pay online", "momo", "wallet top up"] },
  { id: "pg-campus-studymaterial", label: "Study material", section: "Self-Service", module: "campus", target: { tab: "studymaterial" }, roles: ["STUDENT"], icon: FileText, keywords: ["notes", "revision", "past questions", "resources"] },
  { id: "pg-campus-syllabus", label: "Syllabus", section: "Self-Service", module: "campus", target: { tab: "syllabus" }, roles: ["STUDENT"], icon: ScrollText, keywords: ["scheme of learning", "ges", "strands", "topics"] },
  { id: "pg-campus-transport", label: "Transport", section: "Self-Service", module: "campus", target: { tab: "transport" }, roles: ["STUDENT"], icon: Bus, keywords: ["bus", "route", "pickup", "boarding"] },
  { id: "pg-campus-library", label: "Library", section: "Self-Service", module: "campus", target: { tab: "library" }, roles: ["STUDENT"], icon: BookOpen, keywords: ["borrow", "catalogue", "due", "overdue"] },
  { id: "pg-campus-noticeboard", label: "Noticeboard", section: "Self-Service", module: "campus", target: { tab: "noticeboard" }, roles: ["STUDENT"], icon: Megaphone, keywords: ["notices", "announcements", "news"] },
  { id: "pg-campus-messages", label: "Messages", section: "Self-Service", module: "campus", target: { tab: "messages" }, roles: ["STUDENT"], icon: MessageSquareText, keywords: ["inbox", "school office", "chat"] },
  { id: "pg-campus-account", label: "My account", section: "Self-Service", module: "campus", target: { tab: "account" }, roles: ["STUDENT"], icon: UsersRound, keywords: ["profile", "password", "my details"] },
];

/** Section order for the A–Z browse + search-result grouping. */
export const PAGE_SECTIONS = [S.quick, S.people, S.billing, S.cashier, S.daily, S.academic, S.finance, S.system, "Self-Service"];

/** Human label for a module id (used in page rows: "Fees · Bill Items"). */
export const MODULE_LABELS: Record<string, string> = {
  dashboard: "Dashboard", students: "Students", admissions: "Admissions", fees: "Fees", momo: "MoMo",
  daily: "Daily Services", cashier: "Cashier", conductor: "Conductor", transport: "Transport",
  attendance: "Attendance", classes: "Classes", gradebook: "Gradebook", curriculum: "Curriculum", homework: "Homework",
  reports: "Reports", exams: "Exams", library: "Library", boarding: "Boarding", payroll: "Payroll",
  inventory: "Store", finance: "Finance", sms: "SMS", ai: "AI", settings: "Settings", rbac: "Access",
  staffhub: "Staff Hub", portal: "Parent Portal", campus: "Learner Portal", branches: "Branches",
  association: "Association", accounts: "Accounts", messages: "Messages", budget: "Budgets",
  discipline: "Discipline", health: "Health", clubs: "Clubs", staffduty: "Staff Ops",
  frontoffice: "Front Office", certificates: "Certificates", audit: "Audit", results: "Results",
  /* wave 122 — labels for the newer modules so page rows never show raw ids */
  waec: "WAEC", emis: "EMIS", sync: "Sync Center", siren: "Siren", office: "Office",
  website: "Website", staffcpd: "NTC & CPD", counsel: "Guidance", alumni: "Graduation",
  radar: "Early-Warning", timetable: "Timetable", shop: "School Shop", setup: "Setup",
  billing: "Platform Billing", providers: "Providers", conduct: "Conduct",
  appraisal: "Appraisals",
};
