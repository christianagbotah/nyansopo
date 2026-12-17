import { NextRequest, NextResponse } from "next/server";
import { getRequestTenant } from "@/lib/tenant-als";
import { control } from "@/lib/control";

/* ── Wave 113 · Server-side module gating — the package contract at the API ──
 *
 * The package → module matrix (control plane Plan.moduleCodes) was, until now,
 * enforced ONLY in the UI: the shell hid modules outside the school's plan
 * (wave 112b), but the APIs behind them still answered — a Starter tenant who
 * knew (or guessed) a URL could read and write payroll, inventory, the siren
 * system, EMIS returns, everything. opsAuth checked identity, RBAC and
 * subscription EXPIRY (402), never module MEMBERSHIP.
 *
 * This gate closes that hole without touching a single route body: opsAuth
 * (which every ops route already calls) invokes it after auth + RBAC pass,
 * and the general AI runner (/api/ai/[task], which has its own auth) invokes
 * it directly. The resource→module map below mirrors the sidebar exactly:
 * one ops resource per line, mapped to the ModuleId its UI lives under
 * (discounts/drivelist/receivables/payments → the Fees tabs they are; the
 * early-warning radar → "radar"; graduation → the Graduation Center's
 * "alumni"; academic year/term management → "settings").
 *
 * Posture, deliberately identical to opsAuth's subscription check:
 *   · platform staff (SYSTEM_ADMIN) pass — they administer every tenant
 *   · main-database sessions (platform demo users, association officers,
 *     pre-SaaS schools) pass — plan=null means everything, as /api/context
 *     already declares
 *   · an unmapped resource fails OPEN (a future route must never brick on
 *     a stale map) and a control-plane lookup failure fails open too —
 *     availability first; the matrix is the contract, not the availability
 *     of the contract's store
 * ──────────────────────────────────────────────────────────────────── */

/** ops resource (the segment after /api/school/:id/ops/) → ModuleId. */
const OPS_MODULE: Record<string, string> = {
  overview: "dashboard",
  sessions: "settings", // academic years & terms management
  "academic-control": "settings",
  "term-close": "settings",
  theme: "settings",
  subdomain: "settings",
  backup: "settings",
  import: "setup",
  academics: "gradebook", // portfolio / raw grades / marks-sms
  scanner: "attendance", // shared QR/attendance scanner gate
  "ai-remark": "ai",
  "ai-collections": "ai",
  assistant: "ai",
  "early-warning": "radar",
  graduation: "alumni", // Graduation Center
  statement: "fees",
  payments: "fees",
  "payment-plans": "fees",
  discounts: "fees",
  drivelist: "fees",
  receivables: "fees",
  email: "messages",
  "exam-hall": "exams",
  "exam-studio": "exams",
  "exam-timetable": "exams",
  "curriculum-framework": "curriculum",
  accounts: "accounts",
  admissions: "admissions",
  alumni: "alumni",
  attendance: "attendance",
  audit: "audit",
  boarding: "boarding",
  budget: "budget",
  cashier: "cashier",
  certificates: "certificates",
  classes: "classes",
  clubs: "clubs",
  counsel: "counsel",
  curriculum: "curriculum",
  daily: "daily",
  discipline: "discipline",
  emis: "emis",
  exams: "exams",
  finance: "finance",
  frontoffice: "frontoffice",
  health: "health",
  homework: "homework",
  inventory: "inventory",
  library: "library",
  messages: "messages",
  office: "office",
  payroll: "payroll",
  portal: "portal",
  rbac: "rbac",
  reports: "reports",
  shop: "shop",
  siren: "siren",
  sms: "sms",
  staffcpd: "staffcpd",
  staffduty: "staffduty",
  sync: "sync",
  timetable: "timetable",
  transport: "transport",
  waec: "waec",
  website: "website",
  // wave 136/137/138
  biometric: "biometric",
  cctv: "cctv",
  command: "command",
  // wave 140
  appraisal: "appraisal",
};

/** Human labels for denial messages — only the modules a plan can LACK
 *  (everything in the Starter core is never denied, so core ids need no
 *  entry; unknown ids fall back to the raw code). */
const MODULE_LABELS: Record<string, string> = {
  finance: "Finance & accounting",
  budget: "Budgets",
  payroll: "Payroll",
  inventory: "Inventory",
  library: "Library",
  transport: "Transport",
  boarding: "Boarding",
  discipline: "Discipline",
  health: "Health",
  clubs: "Clubs",
  staffduty: "Staff duties",
  biometric: "Biometric devices",
  cctv: "Campus cameras",
  appraisal: "Staff appraisals",
  frontoffice: "Front office",
  momo: "MoMo live collections",
  accounts: "Accounts ledger",
  cashier: "Cashier console",
  conductor: "Conductor portal",
  staffhub: "Staff hub",
  curriculum: "Curriculum",
  ai: "The AI assistant",
  office: "Office suite",
  website: "Website builder",
  siren: "Siren & P.A. system",
  campus: "Campus results",
  staffcpd: "NTC / CPD",
  counsel: "Counselling",
  shop: "School shop",
  alumni: "Graduation centre",
  audit: "Audit trail",
  sync: "Offline sync",
  waec: "WAEC exports",
  branches: "Branch console",
  association: "Association console",
  radar: "The early-warning radar",
  emis: "EMIS returns",
  providers: "Provider marketplace",
};

const planCache = new Map<string, { modules: string[]; name: string; at: number }>();
const PLAN_TTL = 60_000;

async function planFor(planCode: string): Promise<{ modules: string[]; name: string } | null> {
  const hit = planCache.get(planCode);
  if (hit && Date.now() - hit.at < PLAN_TTL) return hit;
  try {
    const plan = await control.plan.findUnique({ where: { code: planCode } });
    if (!plan) return null;
    let modules: string[] = [];
    try {
      const parsed = JSON.parse(plan.moduleCodes);
      if (Array.isArray(parsed)) modules = parsed.filter((m) => typeof m === "string");
    } catch { /* malformed seed — fail open below */ }
    const entry = { modules, name: plan.name, at: Date.now() };
    planCache.set(planCode, entry);
    return entry;
  } catch {
    return null; // control plane unavailable — fail open (same posture as opsAuth's subscription check)
  }
}

/** Which module id the request path belongs to (null = not module-scoped). */
export function moduleForResource(pathname: string): string | null {
  const ops = pathname.match(/^\/api\/school\/[^/]+\/ops\/([a-z0-9-]+)/);
  if (ops) return OPS_MODULE[ops[1]] ?? null;
  if (/^\/api\/ai\/[a-z0-9-]+$/.test(pathname)) return "ai"; // every AI runner task is a Growth feature
  const plain = pathname.match(/^\/api\/school\/[^/]+\/([a-z0-9-]+)$/);
  if (plain && plain[1] === "import") return "setup"; // bulk import outside /ops/
  return null;
}

/**
 * The gate. Returns a 403 NextResponse when the session's tenant plan does
 * not include the module this route belongs to, null when the request may
 * proceed. `forcedModule` overrides path resolution for routes whose module
 * isn't derivable from the URL (the AI runner).
 */
export async function moduleGate(
  req: NextRequest,
  userRole: string | null | undefined,
  forcedModule?: string,
): Promise<NextResponse | null> {
  if (userRole === "SYSTEM_ADMIN") return null; // platform staff administer every tenant
  const tctx = getRequestTenant();
  if (!tctx || tctx.tenant.kind === "DEMO") return null; // main-database sessions: everything unlocked
  const mod = forcedModule ?? moduleForResource(req.nextUrl.pathname);
  if (!mod) return null; // unmapped resource — fail open
  const plan = await planFor(tctx.tenant.planCode);
  if (!plan || !plan.modules.length) return null;
  if (plan.modules.includes(mod)) return null;
  const label = MODULE_LABELS[mod] ?? mod;
  return NextResponse.json(
    {
      error: `${label} is not part of your ${plan.name} package. Upgrade in Platform Billing to unlock it.`,
      code: "MODULE_NOT_IN_PLAN",
      module: mod,
      plan: plan.name,
    },
    { status: 403 },
  );
}
