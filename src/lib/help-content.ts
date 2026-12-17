// ─────────────────────────────────────────────────────────────────────────
// HELP CONTENT — the in-app knowledge base (wave 123 · the Help Center)
//
// Every guide is task-based and names the exact buttons, tabs and dialogs a
// staff member will actually see — the same vocabulary the modules use —
// because "How do I bill a class?" is how a bursar asks, not "fee structure
// CRUD". Articles carry a deep-link (module + tab) so a guide can jump the
// user straight to the screen it describes, and an audience tag so the
// Help Center can lead with "For your role".
// ─────────────────────────────────────────────────────────────────────────
import type { ModuleId } from "@/lib/store";

export type HelpAudience =
  | "Everyone"
  | "Head"          // SCHOOL_ADMIN / SUPER_ADMIN / GROUP_OWNER / SYSTEM_ADMIN
  | "Accounts"      // ACCOUNTANT
  | "Cashier"       // CASHIER
  | "Teacher"       // TEACHER / NON_TEACHING
  | "Library"       // LIBRARIAN
  | "Transport";    // BUS_CONDUCTOR

export type HelpArticle = {
  id: string;
  title: string;
  summary: string;
  section: string;
  /** deep-link — opens the module (and tab) this guide describes */
  module?: ModuleId;
  tab?: string;
  audience: HelpAudience[];
  minutes: number;
  steps: string[];
  tips?: string[];
};

/**
 * Wave 124 — every guide ships with a real screenshot of the exact screen it
 * walks through. The capture convention is deterministic: a full-page shot of
 * the module (and tab, when the guide targets one) at /help/<module>[-<tab>].png,
 * taken on the live app at 1440×900. Deriving the path from module+tab keeps
 * the 34 guides and their 33 shots in lockstep with zero per-article upkeep.
 */
export function helpShotPath(m: ModuleId, t?: string): string {
  return `/help/${m}${t ? `-${t}` : ""}.png`;
}

export const HELP_SECTIONS = [
  { id: "start", label: "Getting started" },
  { id: "learners", label: "Learners & admissions" },
  { id: "money", label: "Fees & money" },
  { id: "daily", label: "Daily services & cash" },
  { id: "attendance", label: "Attendance" },
  { id: "exams", label: "Exams & results" },
  { id: "term", label: "End of term" },
  { id: "staff", label: "Staff" },
  { id: "comms", label: "Communication" },
  { id: "campus", label: "Campus & assets" },
  { id: "data", label: "Data & safety" },
] as const;

export const HELP_AUDIENCE_LABELS: Record<HelpAudience, string> = {
  Everyone: "All staff",
  Head: "Head / Admin",
  Accounts: "Accounts",
  Cashier: "Cashier",
  Teacher: "Teacher",
  Library: "Librarian",
  Transport: "Transport",
};

export const HELP_ARTICLES: HelpArticle[] = [
  // ── Getting started ────────────────────────────────────────────────────
  {
    id: "first-hour",
    title: "Your first hour in Nyansapo",
    summary: "Find your way around the Start menu, search, and install the app on your phone.",
    section: "start",
    module: "dashboard",
    audience: ["Everyone"],
    minutes: 2,
    steps: [
      "Sign in — you land on the Dashboard, the morning screen with today's numbers for your school.",
      "Press Start (top bar) for the Metro menu — every module you have permission for, grouped as tiles. Everything beyond the tiles is also in the left sidebar.",
      "Press Search (or Ctrl+K) and type what you want — 'receipt', 'attendance', a learner's name. Search jumps straight to the page.",
      "On your phone: open the ⋮ browser menu and choose Install app / Add to Home Screen so Nyansapo opens like WhatsApp — full screen and offline-ready.",
      "The bell at the top shows what needs you — approvals, low stock, overdue invoices. It deep-links to the exact page.",
    ],
    tips: [
      "The AI Assistant (top bar) answers questions about your school's own data.",
      "Dark mode follows you — the moon button remembers your choice on every device.",
    ],
  },
  {
    id: "setup-school",
    title: "Set up a brand-new school",
    summary: "The Setup & Import wizard: school profile, academic calendar, then bring in your existing data.",
    section: "start",
    module: "setup",
    audience: ["Head"],
    minutes: 4,
    steps: [
      "Open Setup & Data Import (Settings → Setup, or search 'setup') after the first sign-in.",
      "Step 1 — School profile: name, town, contact, motto. This prints on receipts and report cards.",
      "Step 2 — Academic calendar: create the year (e.g. 2026/2027) and its three terms with start/end dates. One term must be current — dashboards and registers follow that flag.",
      "Step 3 — Classes & subjects: add classrooms (KG1 … JHS3/SHS3) and the subjects each level offers.",
      "Step 4 — Import: bring learners in from CSV (there is a downloadable template), or admit them one by one through Admissions.",
      "Finish — the wizard stamps the school as onboarded and the full workspace unlocks.",
    ],
    tips: ["Nothing is lost if you stop midway — the wizard remembers where you were."],
  },
  {
    id: "command-center",
    title: "The Command Center — your school in your palm",
    summary: "One screen for the whole day: learners present, staff on post, money in, devices, buses, visitors and live activity.",
    section: "start",
    module: "command",
    audience: ["Head", "Accounts"],
    minutes: 2,
    steps: [
      "Command Center is the first item under Overview — it is built for the phone first, so the head can carry the school in his pocket and open it anywhere.",
      "The four headline cards: learners present today (from the class registers), staff on post (with how many clocked in by the biometric terminals), fees collected today, and devices online (terminals + cameras).",
      "Below them, the campus counters — buses, library books out, visitors on site, pending leave — each one tap away from its register.",
      "The amber panel is what needs your decision today: unmapped biometric IDs, a terminal offline, overdue books, leave requests. Tap an alert to jump straight to where it's fixed.",
      "The live activity feed streams punches, payments, visitors, buses and security events as they happen, refreshing every minute by itself.",
    ],
    tips: ["Leave it open on your desk phone: the feed refreshes itself every 60 seconds — no need to pull-to-refresh."],
  },
  {
    id: "access-control",
    title: "Who sees what — roles & permissions",
    summary: "Give the bursar the fee books, the teacher the register — the RBAC console controls every page.",
    section: "start",
    module: "rbac",
    audience: ["Head"],
    minutes: 3,
    steps: [
      "Open Access Control (search 'RBAC') to see every staff login and the modules each can reach.",
      "Roles set the baseline: Administrator, Accountant, Cashier, Teacher, and so on — the level ladder in the top bar shows where a user sits.",
      "Permissions refine it: a teacher with fees.view can see a learner's balance but cannot take a payment (that needs fees.collect).",
      "To add staff: Settings → Staff creates the person; assign their role there. Logins follow the role.",
      "Every sensitive action is written to the Audit log (who, what, when) — search 'audit' to read it.",
    ],
    tips: [
      "When a staff member leaves, revoke their login from Staff rather than deleting their history.",
      "Don't see Access Control? It needs the roles permission — that sits with the Super Admin / Proprietor (Level 1) account, not the day-to-day Head login.",
    ],
  },

  // ── Learners & admissions ──────────────────────────────────────────────
  {
    id: "admit-learner",
    title: "Admit a new learner",
    summary: "The 6-step admission wizard — guardian details, medical notes, class placement and boarding bed.",
    section: "learners",
    module: "admissions",
    tab: "admit",
    audience: ["Head"],
    minutes: 3,
    steps: [
      "Open Admissions → New learner. The wizard walks the whole intake in six steps.",
      "Learner step: name, date of birth, gender — plus nationality, religion and a portrait photo if you have one.",
      "Medical & welfare (optional but wise): allergies, conditions, blood group, emergency contact. These print for the nurse and show on the learner's profile.",
      "Guardian step: primary guardian's phone (this is the number SMS and WhatsApp receipts go to), with father and mother columns for the records.",
      "Placement step: choose the class — available boarding beds appear too, pick house → dorm → bed if the learner boards.",
      "Review step shows everything, then Admit. The learner gets a sequential roll number and a Nyansapo index (NY-YYYY-NNNNNN) for life.",
    ],
    tips: [
      "No photo yet? Add one later from the learner's profile — it flows to ID cards automatically.",
      "A busy term? Admissions → Bulk import takes a whole class list from CSV at once.",
    ],
  },
  {
    id: "bulk-import",
    title: "Import a class list from CSV",
    summary: "Template → validate → import: bring 200 learners in from a spreadsheet without typing.",
    section: "learners",
    module: "admissions",
    tab: "bulk",
    audience: ["Head"],
    minutes: 3,
    steps: [
      "Open Admissions → Bulk import and download the CSV template.",
      "Fill one row per learner: names, date of birth, gender, class, guardian name and phone. Keep the header row exactly as provided.",
      "Upload the file — Nyansapo validates every row first: errors are shown row-by-row (bad dates, missing names), duplicates and existing guardians are flagged before anything is saved.",
      "Confirm the import. Roll numbers and Nyansapo indexes are assigned automatically, and guardians already in the system are reused, not duplicated.",
    ],
    tips: ["Fix the rows the validator lists, re-upload the same file — already-imported rows are skipped."],
  },
  {
    id: "off-roll",
    title: "Take a learner off the roll (mute)",
    summary: "Mute stops registers and bills — for a learner who has travelled, transferred or left.",
    section: "learners",
    module: "students",
    audience: ["Head"],
    minutes: 2,
    steps: [
      "Open Students and find the learner (search the name or the NY index).",
      "Open their profile and use the status control to set Mute (off roll). The amber Mute chip on their card is always visible — no hunting.",
      "Off-roll learners drop out of attendance registers, new term billing and 'active' counts on the dashboard — but every record, receipt and result stays intact.",
      "Bring them back any time by setting the status to Active; they return to the register from that day.",
    ],
    tips: ["For a clean exit, use Graduation Center for terminal classes — it writes the alumni record too."],
  },
  {
    id: "record-requests",
    title: "Handle a record request from another school",
    summary: "When a learner transfers in, request their records — the other school answers inside Nyansapo.",
    section: "learners",
    module: "admissions",
    tab: "requests",
    audience: ["Head"],
    minutes: 2,
    steps: [
      "Open Admissions → Record requests.",
      "New request: pick the incoming learner and the sending school (any Nyansapo school in the group, or a manual entry for schools outside).",
      "The sending school sees the request on their bell and answers from the same page — results, attendance and discipline history come across attached to the learner.",
      "Both sides keep the paper trail: requested, answered, with dates and who handled it.",
    ],
  },

  // ── Fees & money ───────────────────────────────────────────────────────
  {
    id: "bill-class",
    title: "Bill a class for the term",
    summary: "Fee structures turn into invoices: one structure, one click, every learner in the class billed.",
    section: "money",
    module: "fees",
    tab: "structures",
    audience: ["Head", "Accounts"],
    minutes: 3,
    steps: [
      "Open Fees → Structures. A structure is the price list for one class in one term (tuition, PTA, exams…).",
      "Create structure: pick the term and the class, then add items with their amounts and flags (billable once per term, optional, etc.).",
      "Save, then use Generate invoices — every ACTIVE learner in that class gets an invoice for the term, itemised exactly as the structure says.",
      "Check coverage under Fees → Invoices; the term-close board also warns if any enrolled learner has no bill yet.",
      "Adjustments: discounts and part-payments live on the invoice itself — see the related guides.",
    ],
    tips: [
      "New term? 'Clone previous term' copies last term's structures wholesale into the current one in one step.",
      "Fee beneficiaries tab splits collected money to the right accounts (the posting spine accountants expect).",
    ],
  },
  {
    id: "take-payment",
    title: "Take a payment and print a receipt",
    summary: "MoMo or cash, cheque or bank — one dialog, receipt printed, guardian notified instantly.",
    section: "money",
    module: "fees",
    tab: "invoices",
    audience: ["Head", "Accounts", "Cashier"],
    minutes: 2,
    steps: [
      "Open Fees → Invoices (or a learner's Fees tab on their profile) and press Pay on the invoice.",
      "Enter the amount — part-payments are fine; overpayment automatically becomes credit on the learner's account.",
      "Choose the method: cash, MTN/Vodafone/AT MoMo (enter the reference), cheque or bank. MoMo references print on the receipt.",
      "Save — the receipt renders immediately (thermal or A5, per the school's saved preference) with the school logo and bursar signature line.",
      "The guardian gets the receipt by WhatsApp or SMS automatically if the school has messaging on. Every payment lands in the day book and finance ledger.",
    ],
    tips: ["No network? Payments queue offline and sync — the receipt is held and sent when connection returns."],
  },
  {
    id: "arrears",
    title: "Chase arrears — who owes what",
    summary: "The arrears chase-list, bulk CSV import and reminder messages for the fees that lag.",
    section: "money",
    module: "fees",
    tab: "arrears",
    audience: ["Head", "Accounts"],
    minutes: 2,
    steps: [
      "Open Fees → Arrears — the chase-list ranks every learner with an outstanding balance, oldest first.",
      "Filter by class or amount to work a level at a time; totals show at the top for the PTA meeting.",
      "Send reminders straight from the list (WhatsApp preferred, SMS fallback) — the message quotes the exact amount.",
      "Bringing old debt forward? 'Import arrears' takes a CSV of student-index + amount and books them as OVERDUE invoices.",
    ],
    tips: ["The dashboard's fee card and the finance alerts watch these numbers too."],
  },
  {
    id: "credits",
    title: "Credits — when a parent overpays",
    summary: "Overpayment becomes wallet credit: keep it, transfer it between siblings, or convert to daily-fee wallet.",
    section: "money",
    module: "fees",
    audience: ["Head", "Accounts"],
    minutes: 2,
    steps: [
      "An overpaid invoice automatically creates a credit entry on the learner's account — no manual booking.",
      "Open the learner's Fees tab to see the credit ledger: amount, source, date.",
      "Credit applies itself to the next invoice automatically at billing time — the bill prints 'LESS: Credit Applied'.",
      "From the credit widget you can transfer to a sibling, or convert to a prepaid daily-services wallet (food, transport).",
    ],
  },
  {
    id: "discounts",
    title: "Discounts & scholarships",
    summary: "Apply a discount to an invoice, route it for approval, and keep the audit trail.",
    section: "money",
    module: "fees",
    tab: "discounts",
    audience: ["Head", "Accounts"],
    minutes: 2,
    steps: [
      "Open Fees → Discounts. Discounts are defined with a type (percent or amount) and reason (scholarship, staff child, PTA waiver…).",
      "Apply one to a learner's invoice from the invoice's discount action.",
      "Discounts above the school's threshold route for approval — the bell notifies the head, the request shows the full before/after.",
      "Approved discounts re-print the invoice with the per-item breakdown; the approval history stays on the record.",
    ],
    tips: ["Staff-child discounts can be flagged to skip approval if the school's policy allows."],
  },
  {
    id: "momo",
    title: "Hubtel MoMo — the school's merchant till",
    summary: "Connect the school's Hubtel merchant account so payments land in the bank, not a personal wallet.",
    section: "money",
    module: "momo",
    audience: ["Head", "Accounts"],
    minutes: 3,
    steps: [
      "Open MoMo Payments (search 'Hubtel') → Setup with the school's Hubtel merchant credentials.",
      "Once connected, invoices show a payment code/link a parent can pay from their own phone — money hits the school's settlement account.",
      "The reconciliation view matches settled MoMo payments against invoices automatically.",
      "Parents without smartphones pay at the till with the same code — the Cashier quotes it in the Pay dialog.",
    ],
    tips: ["Test mode is safe: the sandbox credentials deliver without touching real money."],
  },

  // ── Daily services & cash ──────────────────────────────────────────────
  {
    id: "collection-portal",
    title: "The collection portal — a cashier's day",
    summary: "Counter food, prepaid wallet, transport fares: search the learner, take the money, mark present.",
    section: "daily",
    module: "cashier",
    audience: ["Cashier"],
    minutes: 3,
    steps: [
      "Open Cashier → Collection portal. The learner search sits at the top — it is your main tool; type a name or NY index.",
      "Pick the learner, then the service: counter (food), prepaid wallet, or transport fare.",
      "Enter the amount, then the tendered cash — the change is calculated for you.",
      "Confirm — the sale prints/receipts, the learner is marked present for that service, and the totals strip updates live.",
      "Handover at close of day: the console's handover view summarises the day's take by service for banking.",
    ],
    tips: [
      "Offline? Sell anyway — the portal queues everything and syncs when the network returns.",
      "Prepaid wallets (loaded from credit or cash) deduct automatically — no cash handling at the counter.",
    ],
  },
  {
    id: "handover",
    title: "End-of-day handover",
    summary: "The daily takings, per service, counted and signed for banking.",
    section: "daily",
    module: "cashier",
    audience: ["Cashier", "Head", "Accounts"],
    minutes: 2,
    steps: [
      "In the Cashier console open the handover view (search 'handover').",
      "Today's takings break down by service — counter, prepaid top-ups, transport — with totals for the day, week and term.",
      "Count the drawer against the system's figure; any variance is recorded with a reason on the handover sheet.",
      "Submit — the handover is stamped with your name and time, and the accountant sees it in Finance.",
    ],
  },
  {
    id: "pos-shop",
    title: "Sell stock — the POS & school shop",
    summary: "Books, uniforms, provisions: the shop catalogue, the POS sale, and stock that counts itself down.",
    section: "daily",
    module: "shop",
    audience: ["Cashier", "Head"],
    minutes: 2,
    steps: [
      "Set up the shop under Inventory → Shop catalogue: items, prices, stock levels.",
      "A sale: Cashier → POS. Scan or pick items; the total sums; tender and change work like the collection portal.",
      "Stock counts down automatically; the low-stock alert rings the bell before you run out.",
      "Sales log and margins are under the shop's reports — reconciliation with the handover is by service line.",
    ],
  },

  // ── Attendance ─────────────────────────────────────────────────────────
  {
    id: "mark-register",
    title: "Mark the morning register",
    summary: "Present, absent, late, sick — with reasons and a mark-all shortcut for quick mornings.",
    section: "attendance",
    module: "attendance",
    tab: "register",
    audience: ["Teacher", "Head"],
    minutes: 2,
    steps: [
      "Open Attendance → Register and pick the class and date.",
      "Tap each learner's status: Present (green), Absent, Late, or the sick statuses (sick @ home / sick @ clinic), plus Busy/Excused with a reason.",
      "Mark-all buttons set the whole class Present first — then you only touch the exceptions. Fastest way through a 45-learner morning.",
      "Absent learners can trigger the automatic guardian SMS once the register is saved (if the school has the automation on).",
      "The register works offline — a field trip or network-down morning still records.",
    ],
    tips: ["The Register scanner tab reads learner QR ID cards for hands-free marking."],
  },
  {
    id: "attendance-reports",
    title: "Attendance reports & the monthly grid",
    summary: "Rates per learner, the term's day-letter grid, and clean prints for the head's file.",
    section: "attendance",
    module: "attendance",
    tab: "analytics",
    audience: ["Teacher", "Head"],
    minutes: 2,
    steps: [
      "Attendance → Analytics: pick a date range — per-learner rates come back with badges (excellent, at-risk…), exportable to CSV.",
      "The Monthly grid tab draws the classic Ghanaian day-letter chart (P/A/L) for the whole month with the legend — print it for the file.",
      "Class rates feed the early-warning radar: a learner whose attendance dips gets flagged before it becomes a dropout.",
    ],
  },

  // ── Exams & results ───────────────────────────────────────────────────
  {
    id: "sba-sheet",
    title: "Enter SBA / class scores",
    summary: "The four SBA columns with your school's maxes, portfolio auto-fill, and the conversion to the 30% class score.",
    section: "exams",
    module: "gradebook",
    tab: "sba",
    audience: ["Teacher", "Head"],
    minutes: 3,
    steps: [
      "Open Gradebook → SBA sheet and pick class and subject.",
      "The four SBA columns (class tests, projects, exercises, homework by default — configurable in Settings → SBA marks config) each carry their max.",
      "Type the raw marks; the sheet converts and sub-totals to the class score (out of 30 for BECE-style weighting) as you go.",
      "Portfolio tab: the weekly SBA observations auto-fill into column 1 if you keep them there.",
      "Submit when done — the head's approval flow takes it from there (see terminal results).",
    ],
    tips: ["Creche/early-years classes use the rating-scale sheet instead — see Early years in Settings."],
  },
  {
    id: "terminal-results",
    title: "Compile & approve terminal results",
    summary: "Class score + exam score → tabulation → report cards; then the head approves and locks each class.",
    section: "exams",
    module: "results",
    tab: "tabulation",
    audience: ["Teacher", "Head"],
    minutes: 4,
    steps: [
      "After the exam, enter the exam score (Gradebook → Assessments, or the tabulation sheet pulls it).",
      "Results → Tabulation: the sheet totals class score + exam score, ranks the class, and computes aggregates — WAEC-style for terminal classes per the school's WAEC grading setup.",
      "Review the marksheet (Results → Marksheet): positions, remarks auto-suggest from the report library, conduct and attendance pulled in.",
      "The head uses Academic Control (or Results → Analytics) to submit, approve and lock each class — locked classes can't be edited behind the head's back.",
      "Print report cards per learner or the whole class; the head's signature line uses the uploaded signature from Settings → Branding.",
    ],
    tips: ["Unlocking a locked class needs head permission — that's deliberate: the audit trail shows who and why."],
  },
  {
    id: "promotion",
    title: "Promotion — who moves up next year",
    summary: "The promotion board: promote, repeat or graduate each learner, then roll the whole class forward.",
    section: "exams",
    module: "results",
    tab: "promotion",
    audience: ["Head"],
    minutes: 3,
    steps: [
      "Open Results → Promotion and pick the class whose year is ending.",
      "The board lists every learner with their aggregate and suggested outcome; mark each as Promote, Stay (repeat) or Graduate.",
      "Decide-remaining button auto-promotes the clear passes so you only judge the borderline cases.",
      "Apply the rollover — enrollments move to the next class (KG2 → Class 1…), graduates flow to the Graduation Center and alumni register.",
      "The board shows counts as you decide: promoted / probation / graduating, so nothing slips through.",
    ],
    tips: ["Do this after third-term results are locked — the board reads the compiled aggregates."],
  },

  // ── End of term ────────────────────────────────────────────────────────
  {
    id: "term-close",
    title: "Close the term & roll over",
    summary: "The readiness board: results locked, bills billed, library books in — then close and flip the calendar.",
    section: "term",
    module: "settings",
    tab: "calendar",
    audience: ["Head"],
    minutes: 3,
    steps: [
      "Open Settings → Calendar → the term-close readiness board (search 'term close' works too).",
      "The checklist shows where the term stands: class results locked (x of y), fee coverage (enrolled vs billed), library loans still out, attendance sessions recorded.",
      "Settle what's open — or choose Force if the school accepts closing with a gap (the audit records the force).",
      "Close the term — the stamp freezes it for the record (it can be reopened by the head).",
      "Roll over: the calendar's next term becomes current — dashboards, registers and fee rails all follow that flag. Create next year's terms first if it's the year boundary.",
    ],
    tips: ["Terminal classes: run the Graduation Center before closing — graduation writes the alumni records."],
  },
  {
    id: "graduation",
    title: "Graduation Center — the two-door exit",
    summary: "JHS3/SHS3 leavers: stage-manage the ceremony, then graduate them to alumni with one record each.",
    section: "term",
    module: "certificates",
    audience: ["Head"],
    minutes: 3,
    steps: [
      "Open Graduation Center — it lists the terminal class and each leaver's readiness (results compiled, fees settled…).",
      "Work the stages: verify each learner's checklist, correct anything outstanding.",
      "Graduate the class — each learner gets an alumni record (membership begins), and their enrollment closes cleanly.",
      "Certificates & the graduation register print from the center — the head's signature and school seal per the branding settings.",
    ],
  },

  // ── Staff ──────────────────────────────────────────────────────────────
  {
    id: "payroll",
    title: "Payroll & SSNIT the Ghana way",
    summary: "Runs, staff scale placement, Tier 1/2 statutory, payslips — the GSS/GES deductions handled.",
    section: "staff",
    module: "payroll",
    tab: "runs",
    audience: ["Head", "Accounts"],
    minutes: 4,
    steps: [
      "Settings → Staff: keep each person's basics right — SSNIT number, Tier-2 scheme, bank details, salary on the scale.",
      "Payroll → Runs: start the month's run; gross-to-net applies income tax (PAYE), SSF Tier 1 (13% employer/5% employee) and Tier 2 (5%) per Ghana's rules.",
      "Review the run's summary (total gross, deductions, net) then Approve — the bank schedule and SSNIT schedules generate for filing.",
      "Payslips are available to each staff member in their Staff portal self-service — no printing rounds.",
      "Statutory tab keeps the remittance history (what was paid to SSNIT/GRA and when) for inspections.",
    ],
    tips: ["Ghana maths tab shows the tax steps transparently — useful when a staff member asks why net differs."],
  },
  {
    id: "staff-portal",
    title: "The staff portal — self-service",
    summary: "Teachers see their payslip, routine, attendance and notices without walking to the office.",
    section: "staff",
    module: "staffhub",
    audience: ["Teacher", "Head"],
    minutes: 2,
    steps: [
      "Staff sign in with their own login and land in the Staff portal.",
      "Payslips: current and past months, with the full breakdown.",
      "Routine: the timetable for the week; attendance summary; notices posted by the head (the office circular, digitised).",
      "Cover assignments appear here when the head assigns them from Staff cover.",
    ],
  },
  {
    id: "biometric-terminals",
    title: "Biometric attendance terminals (ZKTeco & compatible)",
    summary: "Mount the terminal at the staff entrance, map staff to device IDs — clock-ins write the register themselves.",
    section: "staff",
    module: "biometric",
    audience: ["Head", "Accounts"],
    minutes: 4,
    steps: [
      "People → Attendance Devices → Add terminal. Name it (e.g. “Staff Entrance Terminal”), pick the type (fingerprint, face, card) and the mode: ZKTeco terminal (TCP) for real hardware, Simulator to trial the flow before the device is mounted.",
      "For a real terminal, enter its IP address on the school network and leave the port at 4370 (the ZK protocol port every ZKTeco-style device speaks). Press Test — the serial number and enrolled-user count come back from the device itself.",
      "Map staff to device IDs (the Staff mapping tab): each teacher is enrolled on the terminal with an ID (1001, 1002…); pair that ID with their staff record so punches land on the right register row.",
      "The campus bridge polls each terminal every 45 seconds: the first punch of the day becomes the clock-in (after 08:00 it marks LATE, per the GES rule), the last afternoon punch becomes the clock-out. Re-syncs never double-mark — punches are deduped.",
      "The staff register (Staff Attendance & Duty) shows a fingerprint glyph next to biometric clock-ins; the punch log keeps every raw punch for audit, even from unmapped IDs.",
    ],
    tips: [
      "Unmapped device IDs are flagged in the Staff mapping tab and on the Command Center — punches are recorded even before you map them, so nothing is lost while you enrol staff on the device.",
      "Simulator mode generates realistic campus days (stragglers after 08:00 included) — use it to train staff on the flow before the hardware arrives.",
    ],
  },
  {
    id: "biometric-mapping",
    title: "Mapping device users to staff",
    summary: "The enrolment ID on the terminal and the staff record — one row joins them.",
    section: "staff",
    module: "biometric",
    tab: "mappings",
    audience: ["Head", "Accounts"],
    minutes: 2,
    steps: [
      "On the terminal, check the enrolled user ID (its user list shows each ID next to the name).",
      "Staff mapping tab → Map a device user: pick the terminal, type the device ID, search and pick the staff member, save.",
      "Orange chips list device IDs that have punched recently but are not mapped — tap one to prefill the dialog with that exact ID.",
      "From the next punch, that staff member's register row fills in automatically; unmapped history stays in the punch log.",
    ],
    tips: ["A staff member can be enrolled on several terminals (gate + staff room) — map each device's ID separately; the first punch of the day is the clock-in regardless of which terminal read the finger."],
  },
  {
    id: "staff-appraisals",
    title: "The staff appraisal cycle (GES)",
    summary: "Self-assessment, the head's seven-criteria review with live evidence, banded ratings and the printed form for the district file.",
    section: "staff",
    module: "appraisal",
    audience: ["Head"],
    minutes: 3,
    steps: [
      "People → Staff Appraisals → Start cycle: label the period (e.g. “2026/27 — Annual”) — a draft record is created for every active staff member; existing records for that period are left untouched.",
      "Each staff member fills their self-assessment from My Staff Portal → My appraisal: seven criteria scored 1–5 plus achievements, challenges and goals, then Submit for review. (The head can also record it on their behalf — the common paper-form practice.)",
      "Open any record to review: the live evidence strip shows attendance, punctuality (from the staff register — biometric clock-ins included) and verified CPD points for the current term, right beside the scores.",
      "Score all seven criteria, add your remarks and Complete review — the weighted rating and band (Outstanding → Needs improvement) are computed and the evidence is snapshotted onto the record for the printed form.",
      "The staff member acknowledges from their portal (or you record the sign-off) — the cycle row turns to Signed off.",
      "Print form produces the A4 appraisal sheet with particulars, the evidence snapshot, both score columns, the head's remarks and signature rows — ready for the GES district file.",
    ],
    tips: [
      "The Analytics tab shows the band distribution, average rating by unit and who needs punctuality attention — useful when the district director asks for the school-wide picture.",
      "Evidence signals inform the review, they never replace the head's judgement — the print form records the numbers the rating was made on.",
    ],
  },

  // ── Communication ───────────────────────────────────────────────────────
  {
    id: "notify-guardian",
    title: "Reaching parents — WhatsApp first",
    summary: "Why receipts and alerts arrive on WhatsApp when possible — and how SMS stays the record.",
    section: "comms",
    module: "sms",
    tab: "settings",
    audience: ["Head", "Accounts", "Teacher"],
    minutes: 2,
    steps: [
      "Nyansapo sends to the guardian's WhatsApp when the school's WhatsApp line is connected (Settings → SMS → WhatsApp) — the same handset number Ghanaians answer fastest.",
      "If WhatsApp can't deliver, the message falls back to SMS automatically; a receipt never dies because one lane hiccuped.",
      "Credit: WhatsApp bills at the provider and never eats the school's SMS credits; SMS stays the fallback of record.",
      "The learner's WhatsApp number defaults to the guardian phone — set a different one on the profile only if the family uses a separate line.",
    ],
  },
  {
    id: "sms-center",
    title: "The SMS Center — bulk & automated messages",
    summary: "Compose to a class or the whole school; automations fire on receipts, absences, results.",
    section: "comms",
    module: "sms",
    tab: "compose",
    audience: ["Head", "Accounts"],
    minutes: 3,
    steps: [
      "SMS Center → Compose: pick the audience — a class, a level, staff, or all guardians. Credits needed are previewed before sending.",
      "Automations tab switches the automatic gates on/off per event: payment receipts, absence alerts, result publication, bill reminders, fee arrears…",
      "Templates keep the wording standard (with the learner's name and amounts merged in).",
      "History shows every message, its channel and status — disputes end here.",
      "Marks tab messages results to parents per subject; noticeboard posts the school's public board (also on the website).",
    ],
    tips: ["Top up or connect a provider under Settings → Providers — the same key store serves SMS, WhatsApp and email."],
  },
  {
    id: "siren",
    title: "The Siren — emergency broadcast",
    summary: "Flood, closure, security: one siren message reaches every guardian on every lane at once.",
    section: "comms",
    module: "siren",
    audience: ["Head"],
    minutes: 2,
    steps: [
      "Open Siren (search 'siren') — it is deliberately simple for a stressful moment.",
      "Pick a tone/preset (school closure, emergency, general notice) and type the message.",
      "Sound it — the broadcast goes to all guardians via SMS + WhatsApp + the portals simultaneously, with delivery tracked live on the console.",
      "Afterwards the console keeps the record of who was reached — that log matters to GES and insurers after an incident.",
    ],
  },

  // ── Campus & assets ────────────────────────────────────────────────────
  {
    id: "library",
    title: "Run the library desk",
    summary: "Issue, return, overdue — with fines and the catalogue the school actually owns.",
    section: "campus",
    module: "library",
    audience: ["Library", "Head"],
    minutes: 3,
    steps: [
      "Catalogue first: Library → Catalogue with ISBN-lookup where available; copies and shelf locations.",
      "Issue from the Circulation desk: search the book, search the learner — two taps. Due dates follow the school's loan period.",
      "Returns scan back in; the desk shows what's out, overdue, and fines per the school's rates.",
      "Requests tab holds learner reservations; History keeps the full loan ledger.",
    ],
    tips: ["The term-close board counts unreturned books before you close the term."],
  },
  {
    id: "transport",
    title: "Transport — routes, fleet & the conductor",
    summary: "Route fare bills, the bus list, and the conductor's morning pick-up register.",
    section: "campus",
    module: "transport",
    tab: "routes",
    audience: ["Transport", "Head", "Accounts"],
    minutes: 3,
    steps: [
      "Transport → Routes: define the routes and stops with their fares; assign learners to a route from their profile or the route sheet.",
      "Fleet tab keeps the vehicles — roadworthy expiry, insurance, driver — the inspection file.",
      "Route fares bill with the term structure (the transport fee item) and collect at the portal (service: transport).",
      "The bus conductor signs in to the Conductor portal: the morning pick-up register per stop, marking each child on and off — parents of the little ones see it.",
    ],
  },
  {
    id: "cctv-wall",
    title: "The camera wall — CCTV on any device",
    summary: "Gate, corridors, assembly hall — every camera on one wall, live on the head's phone.",
    section: "campus",
    module: "cctv",
    audience: ["Head"],
    minutes: 3,
    steps: [
      "Facilities → Campus Cameras → Add camera: name it, set the zone (Perimeter, Block A…), and choose the stream type.",
      "HLS cameras (.m3u8) and MJPEG IP cameras play directly in the browser — paste the stream URL and the tile goes live.",
      "RTSP-only cameras need one transcode step first (go2rtc or mediamtx turns the RTSP feed into HLS); that keeps the wall playable on any phone without plugins.",
      "Simulated feeds render a live campus scene in the browser — perfect for planning camera placement and training staff before hardware is mounted.",
      "Tap any tile for fullscreen; the security feed below the wall logs motion, camera up/down, tamper and door-access events as they happen.",
    ],
    tips: [
      "Keep the camera on the school's Wi-Fi/LAN and put the stream behind the school's network — the URL never leaves your Nyansapo account.",
      "Camera-offline events appear on the Command Center's alert panel the same day — a dead camera gets noticed, not discovered weeks later.",
    ],
  },
  {
    id: "boarding",
    title: "Boarding — houses, dorms, beds",
    summary: "From house to dorm to bed: who sleeps where, with welfare and incident records.",
    section: "campus",
    module: "boarding",
    tab: "houses",
    audience: ["Head"],
    minutes: 2,
    steps: [
      "Boarding → Houses creates the houses; Dorms the rooms with bed counts.",
      "Beds tab shows the live map — occupied, available, maintenance. Assignment is drag-of-the-moment from the Assign tab (or during admission).",
      "Reports tab summarises occupancy for the heads' returns to GES.",
      "Boarders' welfare (clinic visits, incidents) flows to the Health module against their bed record.",
    ],
  },

  // ── Data & safety ──────────────────────────────────────────────────────
  {
    id: "backups",
    title: "Backups — the school's memory",
    summary: "Create, download and (carefully) restore full database backups — RESTORE is typed on purpose.",
    section: "data",
    module: "settings",
    tab: "backup",
    audience: ["Head"],
    minutes: 2,
    steps: [
      "Settings → Backups: Create backup writes a full snapshot (database, all schools in the group) with an optional note.",
      "Download keeps an off-machine copy — do this before term close and before any big import. Seriously.",
      "Restore requires typing RESTORE — it is destructive by design (the snapshot replaces current data). Only accounts with the backup permission see this page.",
      "The list shows file sizes and who took each backup; old backups can be deleted individually or cleared.",
    ],
    tips: [
      "A backup before results are locked is the cheapest insurance in the building.",
      "Don't see the Backups tab? It needs the backup permission — that sits with the Super Admin / Proprietor (Level 1) account, not the day-to-day Head login.",
    ],
  },
  {
    id: "offline-sync",
    title: "Working offline & the Sync Center",
    summary: "Registers, payments and sales keep working without network — then reconcile in the Sync Center.",
    section: "data",
    module: "sync",
    audience: ["Everyone"],
    minutes: 3,
    steps: [
      "When the network drops, the badge in the top bar shows queued actions — keep working, nothing is lost.",
      "Registers, payments and POS sales queue locally; the system timestamps what really happened when.",
      "When connection returns the queue syncs automatically (or press sync in the top bar) — normally hands-free.",
      "If the same record changed on the server too (rare), the conflict is held for review in the Sync Center → Conflicts — an administrator picks the truth, nothing is silently overwritten.",
      "Sync Center → Journal is the full replay of every device action for the audit file.",
    ],
  },
  {
    id: "print-portal",
    title: "Printing — report cards, receipts, ID cards",
    summary: "The print portal batches what the office prints: A4/A5, thermal receipts and the ID card sheet.",
    section: "data",
    module: "reports",
    audience: ["Head", "Teacher", "Accounts", "Cashier"],
    minutes: 2,
    steps: [
      "Every list and document with a Print button lands in the Print portal (top bar) — batched, not scattered across tabs.",
      "Report cards: Classic, Modern or Compact layout per the school's choice; whole-class print runs one PDF.",
      "Receipts follow the saved style (thermal for the till, A5 formal for the office) with the school logo and signature line.",
      "ID cards print in the CI3 legacy 4-fold layout or modern — bulk for a whole class from Students → ID cards.",
    ],
    tips: ["Wide months and class sheets print landscape automatically."],
  },
];

/** Sections with their articles, in display order. */
export const HELP_BY_SECTION = HELP_SECTIONS.map((s) => ({
  ...s,
  articles: HELP_ARTICLES.filter((a) => a.section === s.id),
})).filter((s) => s.articles.length > 0);
