"use client";
import { useEffect, useState } from "react";
import { motion, MotionConfig, useReducedMotion, type Variants } from "framer-motion";
import { SignupWizard } from "@/components/signup";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { BrandWord, KenteStrip, LogoMark } from "@/components/brand";
import { useStore } from "@/lib/store";
import { apiGet } from "@/lib/api";
import { MODULE_LABELS } from "@/lib/page-index";
import {
  ArrowRight, Banknote, BookOpenCheck, BrainCircuit, CloudOff, GraduationCap, Handshake,
  MonitorSmartphone, Monitor, Smartphone, Network, RefreshCcw, ShieldCheck, Sparkles, Users, WifiOff, CheckCircle2,
  UtensilsCrossed, Bus, Calculator, Package, Ticket, ChevronDown, Database, Hourglass,
} from "lucide-react";

const DEMO = [
  { email: "head@nyansapo.gh", label: "Headteacher — Golden Excellence Academy", desc: "Full operations: fees, tuck, transport, payroll, attendance, gradebook" },
  { email: "proprietor@nyansapo.gh", label: "Proprietor — Great Kings & Queens (3 branches)", desc: "Centralised multi-branch control & comparison" },
  { email: "zone.adenta@nyansapo.gh", label: "Zonal Rep — Adenta Zone", desc: "Association oversight, flagged students, verification" },
  { email: "district.gaeast@nyansapo.gh", label: "District Coordinator — Ga East", desc: "District-wide dashboards & compliance" },
  { email: "regional.gar@nyansapo.gh", label: "Regional Chair — Greater Accra", desc: "Regional roll-up across districts and zones" },
  { email: "national@nyansapo.gh", label: "National Executive — GNACOPS", desc: "Everything, everywhere: the national picture" },
];

// Demo marketing (one-click credentials, seeded-data callouts) ships only when
// the deployment opts in via NEXT_PUBLIC_DEMO_MODE=1 — a production VPS with
// real schools never advertises working logins on its landing page.
const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "1";

/* ── Wave 113 · public packages — “the packages and their allowed modules” ──
 * The control plane's plan catalogue (₵/student/term + module allowlist) is
 * public marketing data: the landing renders it as pricing cards so a
 * proprietor sees exactly what each package unlocks BEFORE signing up. */
type PublicPlan = {
  id: string; code: string; name: string; description: string;
  pricePerStudentPerTermCents: number; trialDays: number; maxStudents: number | null;
  features: string[]; moduleCodes: string[]; moduleCount: number;
};

const moduleLabel = (id: string) =>
  MODULE_LABELS[id] ?? id.replace(/(^|\s)\w/g, (c) => c.toUpperCase());

const FEATURES = [
  { icon: Banknote, title: "Fees, Invoicing & Discounts", text: "Term billing in ₵ — tuition, exam, books, ICT, meals & transport items. MoMo receipts, payment plans, sibling & scholarship discounts, arrears chase-lists and defaulter flagging." },
  { icon: UtensilsCrossed, title: "Daily Services & Tuck", text: "Lunch, breakfast, sachet water, remedial classes — billed by the school day with a fast POS counter, weekly water days, subsidised rates and automatic SMS receipts." },
  { icon: Bus, title: "Transportation", text: "Bus routes, vehicles and drivers. Assign learners to pickup stops, log daily trips and bill the termly fare straight onto invoices." },
  { icon: Calculator, title: "Payroll & HR", text: "Ghana-compliant payroll: SSNIT Tier 1 (5%/13%) and Tier 2 (5%), progressive PAYE, allowances and deductions — with payslips and MoMo payout lists." },
  { icon: Package, title: "Inventory & Stores", text: "Uniforms, exercise books, textbooks and kitchen supplies — stock levels, reorder alerts, suppliers, and issues charged straight to learners' invoices." },
  { icon: Smartphone, title: "SMS Alerts", text: "Fee reminders, absence alerts, payment receipts and announcements to guardians — broadcast by class or arrears list, with templates and auto-alerts." },
  { icon: Network, title: "Cross-School Transfer Tracker", text: "The Nyansapo Index follows every learner. A school admits → the registry instantly pulls records, contacts and flags from every prior school." },
  { icon: BookOpenCheck, title: "Attendance & Gradebook", text: "Daily class registers, continuous assessment, exercises, quizzes, projects and mid-term marks — all offline-capable." },
  { icon: GraduationCap, title: "Exams & Terminal Reports", text: "GES SBC/CCP proficiency grades, BECE & WASSCE scales, Cambridge and IB pathways. Positioned report cards with AI-drafted remarks." },
  { icon: ShieldCheck, title: "Association Oversight", text: "National → Regional → District → Zone. Live school directories, NaSIA licensing status, GNACOPS verification and a national flagged-students registry." },
  { icon: BrainCircuit, title: "AI Suite", text: "Ask the assistant anything about your school, predict fee-default risk per learner, auto-draft report remarks and catch anomalies early." },
  { icon: CloudOff, title: "Offline-First", text: "Dumsa or no data? Mark attendance, take payments, sell tuck and enrol learners offline — everything syncs the moment network returns." },
];

// transform/opacity-only motion — composed so every reveal is a soft rise
const fadeRise: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: "easeOut" } },
};

const heroStagger: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};

const revealGrid: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.05 } },
};

const revealCard: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: "easeOut" } },
};

const featureCard: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: "easeOut" } },
  hover: { y: -4, transition: { duration: 0.2, ease: "easeOut" } },
};

const iconNudge: Variants = {
  hidden: {},
  visible: {},
  hover: { y: -2, scale: 1.08, transition: { type: "spring", stiffness: 420, damping: 16 } },
};

const rowsStagger: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.07, delayChildren: 0.4 } },
};

export function Landing() {
  const [signupOpen, setSignupOpen] = useState(false);
  const [signupPlan, setSignupPlan] = useState<string | undefined>(undefined);
  const [packages, setPackages] = useState<{ plans: PublicPlan[]; term: string } | null>(null);
  const [showModules, setShowModules] = useState<string | null>(null);
  const setScreen = useStore((s) => s.setScreen);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    // plans are public — failures just leave the section hidden (a deployment
    // without the control plane must still render a working landing)
    apiGet<{ plans: PublicPlan[]; term: string }>("/api/public/plans")
      .then(setPackages)
      .catch(() => setPackages(null));
  }, []);

  const openSignup = (planCode?: string) => {
    setSignupPlan(planCode);
    setSignupOpen(true);
  };
  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen flex flex-col bg-background">
      <SignupWizard open={signupOpen} onOpenChange={setSignupOpen} initialPlanCode={signupPlan} />
      {/* nav */}
      <header className="sticky top-0 z-40 bg-background/85 backdrop-blur border-b border-border">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <BrandWord />
          <nav className="hidden lg:flex items-center gap-6 text-sm text-muted-foreground whitespace-nowrap">
            <a href="#features" className="hover:text-foreground">Features</a>
            <a href="#packages" className="hover:text-foreground">Packages</a>
            <a href="#how" className="hover:text-foreground">How the knot works</a>
            <a href="#curricula" className="hover:text-foreground">Curricula</a>
            {DEMO_MODE && <a href="#demo" className="hover:text-foreground">Demo accounts</a>}
          </nav>
          <div className="flex items-center gap-2">
            <Button onClick={() => openSignup()} className="gap-1.5 whitespace-nowrap bg-[#0e5f3f] hover:bg-[#0c5236]">Start free trial</Button>
            <Button variant="outline" className="hidden sm:inline-flex" onClick={() => setScreen("login")}>Sign in</Button>
            {DEMO_MODE && <Button onClick={() => setScreen("login")} className="hidden lg:inline-flex gap-1.5 whitespace-nowrap">Launch demo <ArrowRight className="size-4" /></Button>}
          </div>
        </div>
        <KenteStrip />
      </header>

      <main className="flex-1">
        {/* hero */}
        <section className="relative overflow-hidden">
          <div className="adinkra-bg text-white">
            <motion.div variants={heroStagger} initial="hidden" animate="visible" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 md:py-24 grid md:grid-cols-2 gap-10 items-center">
              <div>
                <motion.div variants={fadeRise} className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-3 py-1 text-xs font-medium mb-5">
                  <Sparkles className="size-3.5 text-[#e5b83b]" /> Built for Ghana&apos;s 22,000+ private schools · GNACOPS ecosystem
                </motion.div>
                <motion.h1 variants={fadeRise} className="text-4xl md:text-5xl font-bold leading-tight tracking-tight">
                  The Wisdom Knot that binds <span className="text-[#e5b83b]">Ghana&apos;s schools.</span>
                </motion.h1>
                <motion.p variants={fadeRise} className="mt-5 text-white/85 text-lg leading-relaxed max-w-xl">
                  Nyansapo is the complete school management cloud for Ghanaian private schools — from daily operations in a single
                  branch to association-wide oversight across every region, district and zone. And when a parent moves a ward owing fees,
                  the whole network knows.
                </motion.p>
                <motion.div variants={fadeRise} className="mt-8 flex flex-wrap gap-3">
                  <Button size="lg" onClick={() => openSignup()} className="bg-[#e5b83b] hover:bg-[#d9a521] text-[#20180a] gap-2">
                    Create your school — free <ArrowRight className="size-4" />
                  </Button>
                  <Button size="lg" onClick={() => setScreen("login")} className="bg-[#d9a521]/40 hover:bg-[#d9a521]/60 border border-[#e5b83b]/50 text-white gap-2">
                    {DEMO_MODE ? <>Explore the live demo <ArrowRight className="size-4" /></> : <>Sign in to your school <ArrowRight className="size-4" /></>}
                  </Button>
                  <Button size="lg" variant="outline" className="bg-white/10 border-white/30 text-white hover:bg-white/20 hover:text-white" onClick={() => document.getElementById("how")?.scrollIntoView({ behavior: "smooth" })}>
                    See how the knot works
                  </Button>
                </motion.div>
                <motion.div variants={fadeRise} className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/75">
                  {["Windows", "macOS", "iOS", "Android", "Web portal", "Offline-first"].map((p) => (
                    <span key={p} className="inline-flex items-center gap-1.5"><CheckCircle2 className="size-4 text-[#e5b83b]" /> {p}</span>
                  ))}
                </motion.div>
              </div>
              <motion.div variants={fadeRise} className="hidden md:block">
                {/* association hierarchy visual — set gently adrift */}
                <motion.div
                  animate={prefersReduced ? undefined : { y: [0, -8, 0] }}
                  transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
                >
                <div className="rounded-2xl border border-white/15 bg-[#0a3f2a]/70 p-6 backdrop-blur">
                  <div className="text-sm font-semibold text-white/90 mb-4 flex items-center gap-2"><Network className="size-4 text-[#e5b83b]" /> The knot — one network, every school</div>
                  <motion.div initial="hidden" animate="visible" variants={rowsStagger}>
                  {[
                    { l: "GNACOPS National Secretariat", d: "National picture · compliance · registry" },
                    { l: "Regional Councils", d: "Greater Accra · Ashanti · Eastern …" },
                    { l: "District Coordinators", d: "Ga East · Kumasi Metro · New Juaben …" },
                    { l: "Zones", d: "Adenta · Madina · Asokwa · Koforidua …" },
                    { l: "Schools & Branches", d: "10 demo schools · 430+ learners · 3 curricula" },
                  ].map((row, i) => (
                    <motion.div key={row.l} variants={fadeRise} className="relative pl-5 pb-4 last:pb-0">
                      {i < 4 && <div className="absolute left-[5px] top-4 bottom-0 w-px bg-white/25" />}
                      <div className="absolute left-0 top-1.5 size-[11px] rounded-full border-2 border-[#e5b83b] bg-[#0e5f3f]" />
                      <div className="text-sm font-medium">{row.l}</div>
                      <div className="text-xs text-white/60">{row.d}</div>
                    </motion.div>
                  ))}
                  </motion.div>
                </div>
                </motion.div>
              </motion.div>
            </motion.div>
          </div>
          <KenteStrip />
        </section>

        {/* the problem story */}
        <section id="how" className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
          <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.5, ease: "easeOut" }} className="text-center max-w-2xl mx-auto">
            <Badge variant="secondary" className="mb-3">The problem Nyansapo solves</Badge>
            <h2 className="text-3xl font-bold tracking-tight">A parent owes fees at School A…</h2>
            <p className="mt-3 text-muted-foreground">…then quietly moves the child to School B down the road. School A is left with bad debt; School B has no idea. In a knot of 22,000 schools, this ends today.</p>
          </motion.div>
          <motion.div variants={revealGrid} initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-40px" }} className="mt-10 grid md:grid-cols-4 gap-4">
            {[
              { n: "1", t: "Admission inquiry", d: "A guardian applies at a new school. Nyansapo checks the national registry by name, date of birth or MoMo number." },
              { n: "2", t: "Records pulled", d: "The learner's full history appears — every school attended, with contact details for record requests." },
              { n: "3", t: "Flags surface", d: "Outstanding fees, withdrawals owing, discipline and exam-malpractice flags from prior schools — verified by association officers." },
              { n: "4", t: "Clean resolution", d: "The new school requests records, the old school responds, arrears are settled and the flag resolves — everyone protected." },
            ].map((s) => (
              <motion.div key={s.n} variants={revealCard} className="h-full">
                <Card className="relative overflow-hidden h-full">
                  <KenteStrip className="absolute top-0" />
                  <CardContent className="pt-6">
                    <div className="w-9 h-9 rounded-full bg-primary text-primary-foreground font-bold grid place-items-center mb-3">{s.n}</div>
                    <div className="font-semibold">{s.t}</div>
                    <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">{s.d}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </section>

        {/* features */}
        <section id="features" className="bg-secondary/40 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.5, ease: "easeOut" }} className="text-center max-w-2xl mx-auto mb-10">
              <Badge variant="secondary" className="mb-3">One rich platform</Badge>
              <h2 className="text-3xl font-bold tracking-tight">Everything a modern Ghanaian school runs on</h2>
              <p className="mt-3 text-muted-foreground">Day-to-day school operations, multi-branch proprietorship and association leadership — in one offline-first, AI-powered cloud.</p>
            </motion.div>
            <motion.div variants={revealGrid} initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-40px" }} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {FEATURES.map((f) => (
                <motion.div key={f.title} variants={featureCard} whileHover="hover" className="h-full">
                  <Card className="h-full transition-shadow duration-300 hover:shadow-lg">
                    <CardContent className="pt-6">
                      <motion.span variants={iconNudge} className="mb-3 block">
                        <f.icon className="size-7 text-primary" />
                      </motion.span>
                      <div className="font-semibold">{f.title}</div>
                      <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">{f.text}</p>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </section>

        {/* curricula */}
        <section id="curricula" className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
          <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.5, ease: "easeOut" }} className="text-center max-w-2xl mx-auto mb-10">
            <Badge variant="secondary" className="mb-3">Configure to your pathway</Badge>
            <h2 className="text-3xl font-bold tracking-tight">GES by default. Cambridge & IB ready.</h2>
            <p className="mt-3 text-muted-foreground">Each school configures its curriculum; classes, subjects, grading scales and report cards adapt instantly.</p>
          </motion.div>
          <motion.div variants={revealGrid} initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-40px" }} className="grid md:grid-cols-3 gap-4">
            {[
              { t: "GES (NaCCA)", d: "Standards-Based Curriculum KG–B6, Common Core Programme B7–B9, BECE stanine & WASSCE aggregate grading for JHS/SHS.", tag: "Default" },
              { t: "Cambridge (CAIE)", d: "Cambridge Primary, Lower Secondary, IGCSE and A-Level stages with A*–U grading for international schools.", tag: "Premium" },
              { t: "IB World School", d: "PYP, MYP and Diploma Programme with the 1–7 scale and inquiry-based assessment.", tag: "Premium" },
            ].map((c) => (
              <motion.div key={c.t} variants={revealCard} className="h-full">
                <Card className="h-full">
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div className="font-semibold">{c.t}</div>
                      <Badge variant="outline">{c.tag}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{c.d}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </section>

        {/* packages — the SaaS pricing cards (wave 113): every school gets its
            own database, every package carries its allowed modules, and the
            trial runs to the end of the current GES term */}
        {packages && packages.plans.length > 0 && (
        <section id="packages" className="bg-secondary/40 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.5, ease: "easeOut" }} className="text-center max-w-2xl mx-auto mb-10">
              <Badge variant="secondary" className="mb-3">Simple, honest pricing</Badge>
              <h2 className="text-3xl font-bold tracking-tight">Pick the package that fits your school</h2>
              <p className="mt-3 text-muted-foreground">
                Priced per student per term in Ghana cedis — no big upfront licences. Every school runs in its <strong>own private database</strong>, and your free trial runs to the <strong>end of the current term</strong> ({packages.term}).
              </p>
            </motion.div>
            <motion.div variants={revealGrid} initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-40px" }} className="grid md:grid-cols-3 gap-4 items-stretch">
              {packages.plans.map((p) => {
                const popular = p.code === "growth";
                const expanded = showModules === p.code;
                return (
                  <motion.div key={p.code} variants={revealCard} className="h-full">
                    <Card className={`relative h-full flex flex-col ${popular ? "border-primary shadow-lg" : ""}`}>
                      {popular && <div className="absolute -top-3 left-1/2 -translate-x-1/2"><Badge className="bg-[#0e5f3f] hover:bg-[#0e5f3f]">Most popular</Badge></div>}
                      <CardContent className="pt-6 pb-4 flex flex-col flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-lg font-bold">{p.name}</h3>
                          <Badge variant="outline" className="whitespace-nowrap">{p.moduleCount} modules</Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{p.description}</p>
                        <div className="mt-4">
                          <span className="text-3xl font-bold">₵{(p.pricePerStudentPerTermCents / 100).toFixed(0)}</span>
                          <span className="text-sm text-muted-foreground"> / student / term</span>
                        </div>
                        <ul className="mt-4 space-y-1.5 flex-1">
                          {(p.features ?? []).slice(0, 5).map((f) => (
                            <li key={f} className="flex items-start gap-1.5 text-sm"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />{f}</li>
                          ))}
                        </ul>
                        {/* the allowed-modules matrix — exactly which parts of the
                            app this package unlocks */}
                        <button type="button" onClick={() => setShowModules(expanded ? null : p.code)}
                          aria-expanded={expanded}
                          className="mt-3 inline-flex min-h-9 items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                          <ChevronDown className={`size-3.5 transition-transform ${expanded ? "rotate-180" : ""}`} />
                          {expanded ? "Hide the modules" : `See all ${p.moduleCount} included modules`}
                        </button>
                        {expanded && (
                          <div className="mt-2 flex flex-wrap gap-1.5" role="list" aria-label={`${p.name} included modules`}>
                            {p.moduleCodes.map((m) => (
                              <span key={m} role="listitem" className="rounded-full border bg-card px-2 py-0.5 text-[11px] leading-5 text-muted-foreground">{moduleLabel(m)}</span>
                            ))}
                          </div>
                        )}
                        <div className="mt-5">
                          <Button className="w-full min-h-11 gap-1.5" variant={popular ? "default" : "outline"} onClick={() => openSignup(p.code)}>
                            Start free trial <ArrowRight className="size-4" />
                          </Button>
                          <p className="mt-2 text-center text-xs text-muted-foreground flex items-center justify-center gap-1">
                            <Hourglass className="size-3" /> free until term end{p.maxStudents ? ` · up to ${p.maxStudents} students` : ""}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </motion.div>
            <div className="mt-8 grid gap-3 sm:grid-cols-3 text-sm text-muted-foreground">
              <div className="flex items-start gap-2 rounded-xl border bg-card p-4"><Database className="mt-0.5 size-4 shrink-0 text-primary" /><span><strong className="text-foreground">Your own database.</strong> Every school&apos;s records live isolated in a private database — never shared, exportable anytime.</span></div>
              <div className="flex items-start gap-2 rounded-xl border bg-card p-4"><Hourglass className="mt-0.5 size-4 shrink-0 text-primary" /><span><strong className="text-foreground">Never locked out mid-term.</strong> If a term ends unpaid you keep read access — settle when fee money lands.</span></div>
              <div className="flex items-start gap-2 rounded-xl border bg-card p-4"><Banknote className="mt-0.5 size-4 shrink-0 text-primary" /><span><strong className="text-foreground">Pay like you collect.</strong> MoMo, bank transfer or card — per term, priced per student.</span></div>
            </div>
          </div>
        </section>
        )}

        {/* demo accounts — marketing copy carries working credentials, so it
            only renders when the deployment opts into demo mode */}
        {DEMO_MODE && (
        <section id="demo" className="py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.5, ease: "easeOut" }} className="text-center max-w-2xl mx-auto mb-10">
              <Badge variant="secondary" className="mb-3">Try it now</Badge>
              <h2 className="text-3xl font-bold tracking-tight">Walk the whole ecosystem in one demo</h2>
              <p className="mt-3 text-muted-foreground">One-click sign-in with any role — password <code className="bg-card px-1.5 py-0.5 rounded border">nyansapo</code>.</p>
            </motion.div>
            <motion.div variants={revealGrid} initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-40px" }} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {DEMO.map((d) => (
                <motion.div key={d.email} variants={revealCard} className="h-full">
                  <Card className="h-full hover:shadow-md transition-shadow cursor-pointer" onClick={() => useStore.getState().setScreen("login")}>
                    <CardContent className="pt-6">
                      <div className="font-medium text-sm">{d.label}</div>
                      <div className="text-xs text-muted-foreground mt-1">{d.desc}</div>
                      <div className="mt-3 font-mono text-xs bg-muted rounded px-2 py-1 inline-block">{d.email}</div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </motion.div>
            <div className="text-center mt-8">
              <Button size="lg" onClick={() => setScreen("login")} className="gap-2">Open the sign-in screen <ArrowRight className="size-4" /></Button>
            </div>
          </div>
        </section>
        )}

        {/* PWA note */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
          <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.5, ease: "easeOut" }}>
          <Card className="overflow-hidden">
            <KenteStrip className="no-print" />
            <CardContent className="pt-8 pb-8 grid md:grid-cols-3 gap-8 items-center">
              <div className="md:col-span-2">
                <div className="flex items-center gap-2 font-semibold"><WifiOff className="size-5 text-primary" /> Install Nyansapo on any device</div>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                  Nyansapo is a Progressive Web App: on Windows and macOS use your browser&apos;s <em>Install</em> option; on iOS tap <em>Share → Add to Home Screen</em>; on Android tap <em>Install app</em>. Once installed it works offline — attendance, payments, marks and enrolments queue locally and sync when your data returns. The demo preview here runs the exact same experience.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {["Monitor", "Laptop", "Smartphone", "Tablet", "Globe"].map((t) => {
                    const Icon = { Monitor, Laptop: MonitorSmartphone, Smartphone, Tablet: MonitorSmartphone, Globe: Network }[t]!;
                    return <Badge key={t} variant="secondary" className="gap-1.5"><Icon className="size-3.5" />{t}</Badge>;
                  })}
                </div>
              </div>
              <div className="flex justify-center">
                <div className="rounded-2xl border-2 border-dashed border-border p-8 flex flex-col items-center gap-3 text-center">
                  <motion.div initial={{ opacity: 0, scale: 0.8 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.2 }}>
                    <LogoMark size={64} />
                  </motion.div>
                  <div className="text-sm font-medium">Nyansapo</div>
                  <div className="text-xs text-muted-foreground">Install from your browser menu</div>
                  <div className="flex items-center gap-1 text-xs text-primary font-medium"><RefreshCcw className="size-3.5" /> Syncs automatically</div>
                </div>
              </div>
            </CardContent>
          </Card>
          </motion.div>
        </section>
      </main>

      <footer className="mt-auto bg-foreground text-background">
        <KenteStrip />
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 grid md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2 font-bold text-lg"><Handshake className="size-5" /> Nyansapo</div>
            <p className="text-sm text-background/70 mt-2">The Wisdom Knot — an Adinkra symbol of wisdom, ingenuity and knowledge. Built for Ghana&apos;s private education community.</p>
          </div>
          <div className="text-sm text-background/70">
            <div className="font-semibold text-background mb-2">For schools</div>
            <ul className="space-y-1">
              <li>Golden Excellence Academy · GES</li>
              <li>Sika Gold International · Cambridge</li>
              <li>Star of the East School · IB</li>
              <li>Great Kings & Queens · 3 branches</li>
            </ul>
          </div>
          <div className="text-sm text-background/70">
            <div className="font-semibold text-background mb-2">The knot</div>
            <ul className="space-y-1">
              <li className="flex items-center gap-1.5"><Users className="size-3.5" /> 10 schools · 430+ learners seeded</li>
              <li className="flex items-center gap-1.5"><ShieldCheck className="size-3.5" /> National → Zonal oversight</li>
              <li className="flex items-center gap-1.5"><BrainCircuit className="size-3.5" /> AI advisory & risk engine</li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
    </MotionConfig>
  );
}
