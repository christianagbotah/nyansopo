/* ── The package → module matrix (single source of truth) ─────────────────
 * A package's moduleCodes list is the CONTRACT for which parts of the app
 * a school's staff can open: the shell filters the sidebar through it and
 * module-gate enforces it at every ops API (wave 112b/113).
 *
 * Until wave 146 this matrix lived only inside prisma/seed-control.ts — the
 * operator portal's package editor needs the very same lists client-side
 * (and the seed imports them back), so the matrix now lives here:
 *
 *   core       — run the school: enrolment → attendance → marks → reports
 *                → fees with receipts, parent portal, homework, timetable.
 *                The lean package a 80-student school can actually use.
 *   campus     — the whole campus on top of core: finance & payroll, MoMo
 *                live collections, transport, boarding, library, health,
 *                discipline, AI, the siren/P.A. system, office suite,
 *                website builder, WAEC, biometric terminals, cameras.
 *   multi      — the multi-school layer on top of campus: association
 *                console, branch roll-ups, compliance radar, EMIS
 *                reporting and the provider marketplace.
 *
 * GROWTH = core + campus · ASSOCIATION = growth + multi — the composed
 * constants keep the seed's historical shapes byte-identical.
 * Module ids mirror src/lib/store.ts ModuleId (biometric/cctv included).
 * No imports here on purpose: this file is shared by the seed script (bun),
 * the platform API and the operator portal chunk — it stays pure strings.
 * ──────────────────────────────────────────────────────────────────────── */

export const CORE_MODULES = [
  "dashboard", "students", "admissions", "classes", "attendance", "gradebook",
  "reports", "results", "exams", "fees", "homework", "timetable", "portal",
  "messages", "sms", "certificates", "daily", "rbac", "settings", "billing", "setup",
  // wave 138 — the head's single-screen view ships for every package
  "command",
] as const;

/** Growth-only add-ons (campus infrastructure and the staff suite). */
export const CAMPUS_MODULES = [
  "finance", "budget", "payroll", "inventory", "library", "transport", "boarding",
  "discipline", "health", "clubs", "staffduty", "frontoffice", "momo", "accounts",
  "cashier", "conductor", "staffhub", "curriculum", "ai", "office", "website",
  "siren", "campus", "staffcpd", "counsel", "shop", "alumni", "audit", "sync", "waec",
  "branches",
  // wave 136/137 — biometric terminals & the camera wall are campus
  // infrastructure: Growth-tier (multi-terminal schools, boarding sites)
  "biometric", "cctv",
  // wave 140 — the GES staff appraisal cycle rides the staff suite
  "appraisal",
] as const;

/** The multi-school layer (association tier only). */
export const MULTI_SCHOOL_MODULES = ["association", "radar", "emis", "providers"] as const;

/** Modules outside the three tiers — selectable, off every seed preset. */
export const EXTRA_MODULES = ["conduct"] as const;

export const GROWTH_MODULES = [...CORE_MODULES, ...CAMPUS_MODULES] as string[];
export const ASSOCIATION_MODULES = [...GROWTH_MODULES, ...MULTI_SCHOOL_MODULES];

/** Every module id a package may carry — the picker's universe. */
export const PLAN_MODULE_UNIVERSE: string[] = [...ASSOCIATION_MODULES, ...EXTRA_MODULES];

/** The seed presets, keyed by the historical plan codes. */
export const PLAN_PRESETS: Record<string, string[]> = {
  starter: [...CORE_MODULES],
  growth: GROWTH_MODULES,
  association: ASSOCIATION_MODULES,
};

/** Human labels for the picker (self-contained — see header note). */
export const PLAN_MODULE_LABELS: Record<string, string> = {
  dashboard: "Dashboard", command: "Command Center", students: "Students", admissions: "Admissions",
  classes: "Classes & Streams", attendance: "Attendance", gradebook: "Gradebook", curriculum: "Curriculum",
  homework: "Homework", reports: "Reports", exams: "Exams & Timetabling", results: "Results & Promotion",
  fees: "Fees & Billing", momo: "MoMo Collections", daily: "Daily Services", cashier: "Cashier Console",
  conductor: "Conductor Portal", transport: "Transport", timetable: "Timetable Intel", library: "Library",
  boarding: "Boarding", payroll: "Payroll", inventory: "School Store", finance: "Finance",
  budget: "Budgets", accounts: "Accounts Ledger", sms: "SMS Center", ai: "AI Center",
  settings: "Settings", rbac: "Access & Roles", staffhub: "Staff Hub", portal: "Parent Portal",
  campus: "Learner Portal", branches: "Branch Console", association: "Association Console",
  messages: "Messages", discipline: "Discipline", health: "Clinic & Health", clubs: "Clubs",
  staffduty: "Staff Ops", frontoffice: "Front Office", certificates: "Certificates", audit: "Audit Trail",
  waec: "WAEC", emis: "EMIS", sync: "Sync Center", siren: "Siren / P.A.", office: "Office Suite",
  website: "Website Builder", staffcpd: "NTC & CPD", counsel: "Guidance", alumni: "Graduation",
  radar: "Early-Warning Radar", shop: "School Shop", setup: "Setup Wizard", billing: "Platform Billing",
  providers: "Provider Marketplace", appraisal: "Appraisals", biometric: "Attendance Devices",
  cctv: "Campus Cameras", conduct: "Conduct",
};

/** The picker's groups — tier order matches the marketing ladder. */
export const PLAN_MODULE_GROUPS: { id: string; label: string; hint: string; modules: string[] }[] = [
  { id: "core", label: "Run the school", hint: "The lean package a 80-student school can actually use", modules: [...CORE_MODULES] },
  { id: "campus", label: "The whole campus", hint: "Finance, payroll, transport, boarding, AI, devices", modules: [...CAMPUS_MODULES] },
  { id: "multi", label: "Multi-school & platform", hint: "The association layer — multi-school roll-ups", modules: [...MULTI_SCHOOL_MODULES] },
  { id: "extra", label: "Extras", hint: "Off every preset — compose your own", modules: [...EXTRA_MODULES] },
];

/** Is this id a valid package module? (unknown ids are dropped at the API) */
export function isPlanModule(id: string): boolean {
  return PLAN_MODULE_UNIVERSE.includes(id);
}
