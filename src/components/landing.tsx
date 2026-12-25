"use client";
import { useEffect, useMemo, useState } from "react";
import { motion, MotionConfig, useReducedMotion, type Variants } from "framer-motion";
import { SignupWizard } from "@/components/signup";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Slider } from "@/components/ui/slider";
import { BrandWord, KenteStrip, LogoMark } from "@/components/brand";
import { useStore } from "@/lib/store";
import { apiGet } from "@/lib/api";
import { MODULE_LABELS } from "@/lib/page-index";
import {
  ArrowRight, Banknote, BrainCircuit, Bus, CheckCircle2, ChevronDown,
  Database, Handshake, Hourglass, MapPin, Monitor, MonitorSmartphone, Network,
  RefreshCcw, ShieldCheck, Smartphone, Smartphone as PhoneIcon, Sparkles, Users, WifiOff,
} from "lucide-react";

const DEMO = [
  { email: "head@nyansapo.gh", label: "Headteacher — Golden Excellence Academy", desc: "Full operations: fees, tuck, transport, payroll, attendance, gradebook" },
  { email: "proprietor@nyansapo.gh", label: "Proprietor — Great Kings & Queens (3 branches)", desc: "Centralised multi-branch control & comparison" },
  { email: "zone.adenta@nyansapo.gh", label: "Zonal Rep — Adenta Zone", desc: "Association oversight, flagged students, verification" },
  { email: "district.gaeast@nyansapo.gh", label: "District Coordinator — Ga East", desc: "District-wide dashboards & compliance" },
  { email: "regional.gar@nyansapo.gh", label: "Regional Chair — Greater Accra", desc: "Regional roll-up across districts and zones" },
  { email: "national@nyansapo.gh", label: "National Executive — GNACOPS", desc: "Everything, everywhere: the national picture" },
];

const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "1";

/* ── Wave 113 · public packages — “the packages and their allowed modules” ──
 * The control plane's plan catalogue (₵/student/term + module allowlist) is
 * public marketing data: the landing renders it as pricing cards so a
 * proprietor sees exactly what each package unlocks BEFORE signing up.
 * Wave 145 — the smartscholix play: show the PRODUCT itself (live-feeling
 * mock panels), follow one learner through a term, and let the school
 * compute their own bill before they ever talk to us. */
type PublicPlan = {
  id: string; code: string; name: string; description: string;
  pricePerStudentPerTermCents: number; trialDays: number; maxStudents: number | null;
  features: string[]; moduleCodes: string[]; moduleCount: number;
};

const moduleLabel = (id: string) =>
  MODULE_LABELS[id] ?? id.replace(/(^|\s)\w/g, (c) => c.toUpperCase());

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

/* ═══════════ the twelve parts — each card carries a live-feeling replica ═══════════ */
const TWELVE = [
  {
    title: "Online fee payments",
    text: "Parents pay from their phone by MoMo, card or bank transfer. The balance and the receipt update by themselves.",
    replica: (
      <div className="space-y-1.5 font-mono text-[10px]">
        <div className="flex justify-between"><span className="text-muted-foreground">Term 1 fees · Ama Serwaa</span><span className="font-bold">GH₵450.00</span></div>
        <div className="flex gap-1.5"><span className="rounded bg-emerald-600/10 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5">Mobile money</span><span className="rounded bg-primary/10 text-primary px-1.5 py-0.5">Bank card</span></div>
        <div className="rounded border bg-card px-2 py-1 text-emerald-700 dark:text-emerald-300">Paid — receipt ready</div>
      </div>
    ),
  },
  {
    title: "The fees desk",
    text: "Bill a class in seconds, take part payments, print receipts and see exactly who still owes — arrears chase-lists included.",
    replica: (
      <div className="font-mono text-[10px] space-y-1">
        <div className="grid grid-cols-3 gap-2 text-muted-foreground"><span>Learner</span><span className="text-right">Paid</span><span className="text-right">Owing</span></div>
        <div className="grid grid-cols-3 gap-2"><span>Ama S. O.</span><span className="text-right text-emerald-600">850</span><span className="text-right">—</span></div>
        <div className="grid grid-cols-3 gap-2"><span>Kofi A.</span><span className="text-right">400</span><span className="text-right text-amber-600">450</span></div>
        <div className="grid grid-cols-3 gap-2"><span>Esi B.</span><span className="text-right text-emerald-600">850</span><span className="text-right">—</span></div>
      </div>
    ),
  },
  {
    title: "Attendance & ID cards",
    text: "Scan a card at the gate or tap a name. The daily, weekly and monthly registers fill themselves.",
    replica: (
      <div className="font-mono text-[10px] space-y-1">
        <div className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-emerald-500" /><span>Present · 7:42 am</span><span className="ml-auto text-muted-foreground">card scan</span></div>
        <div className="flex gap-1">{["P", "P", "A", "P", "P"].map((x, i) => <span key={i} className={`size-4 grid place-items-center rounded ${x === "P" ? "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/15 text-amber-600"}`}>{x}</span>)}</div>
        <div className="text-muted-foreground">Week 6 · 24 of 26 present</div>
      </div>
    ),
  },
  {
    title: "Scores & report cards",
    text: "Totals, grades and positions are worked out for you — GES, Cambridge and IB pathways, three report designs, print or publish.",
    replica: (
      <div className="font-mono text-[10px] space-y-1">
        <div className="flex justify-between"><span>Mathematics</span><span className="font-bold">87 · A</span></div>
        <div className="flex justify-between"><span>English Language</span><span className="font-bold">85 · A</span></div>
        <div className="flex justify-between text-muted-foreground"><span>Average · position</span><span className="font-bold text-foreground">86% · 3rd</span></div>
      </div>
    ),
  },
  {
    title: "Messages & notices",
    text: "SMS, WhatsApp and announcements sent in your school's name — auto absence alerts, fee reminders, PTA broadcasts.",
    replica: (
      <div className="space-y-1 text-[10px]">
        <div className="rounded-lg rounded-tl-none bg-primary px-2.5 py-1.5 text-primary-foreground">Ridgeview: Kojo marked ABSENT on Friday. Contact the office if unexpected.</div>
        <div className="rounded-lg rounded-tl-none bg-primary/80 px-2.5 py-1.5 text-primary-foreground">PTA meeting Saturday 9am, assembly hall.</div>
      </div>
    ),
  },
  {
    title: "Parent & learner portals",
    text: "Results, attendance, timetables and fee balances — on any phone, no app to install.",
    replica: (
      <div className="rounded-lg border bg-card p-2 space-y-1 text-[10px]">
        <div className="flex items-center gap-1.5 font-semibold"><PhoneIcon className="size-3 text-primary" /> Ama Serwaa Osei · Basic 6 A</div>
        <div className="grid grid-cols-3 gap-1 text-center">
          <div className="rounded bg-muted px-1 py-0.5"><div className="font-bold">86%</div><div className="text-muted-foreground text-[9px]">average</div></div>
          <div className="rounded bg-muted px-1 py-0.5"><div className="font-bold">61/64</div><div className="text-muted-foreground text-[9px]">present</div></div>
          <div className="rounded bg-muted px-1 py-0.5"><div className="font-bold">₵0</div><div className="text-muted-foreground text-[9px]">owing</div></div>
        </div>
      </div>
    ),
  },
  {
    title: "Admissions & records",
    text: "One record per learner from first enquiry to graduation — with the Nyansapo Index that follows them school to school.",
    replica: (
      <div className="flex items-center gap-2 text-[10px]">
        <span className="grid place-items-center size-7 rounded-full bg-primary/10 text-primary font-bold">AS</span>
        <div className="font-mono space-y-0.5"><div className="font-semibold text-foreground">Ama Serwaa Osei</div><div className="text-muted-foreground">NY-2026-000014 · Basic 6 A</div></div>
      </div>
    ),
  },
  {
    title: "Payroll & HR",
    text: "Ghana-compliant payroll — SSNIT Tier 1 & 2, PAYE, allowances — payslips and MoMo payout lists included.",
    replica: (
      <div className="font-mono text-[10px] space-y-1">
        <div className="flex justify-between"><span>Gross</span><span>GH₵2,400.00</span></div>
        <div className="flex justify-between text-muted-foreground"><span>SSNIT + PAYE</span><span>-GH₵402.50</span></div>
        <div className="flex justify-between font-bold text-emerald-700 dark:text-emerald-300"><span>Net payslip</span><span>GH₵1,997.50</span></div>
      </div>
    ),
  },
  {
    title: "Transport & boarding",
    text: "Bus routes, pickup stops, daily trip logs and termly fares billed straight onto invoices. Dormitory rosters too.",
    replica: (
      <div className="text-[10px] space-y-1 font-mono">
        <div className="flex items-center gap-1.5"><Bus className="size-3 text-primary" /> Route 2 — Madina circuit</div>
        <div className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-emerald-500" /> 6:58 am · picked up</div>
        <div className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-primary" /> 7:12 am · at school</div>
      </div>
    ),
  },
  {
    title: "Library & the tuck shop",
    text: "Circulation, overdue lists and fines — and a fast POS for lunch, water and books charged to the learner's invoice.",
    replica: (
      <div className="font-mono text-[10px] space-y-1">
        <div className="flex justify-between"><span>Lunch · today</span><span>GH₵12.00</span></div>
        <div className="flex justify-between"><span>Science workbook</span><span>GH₵25.00</span></div>
        <div className="text-right text-muted-foreground">→ charged to invoice</div>
      </div>
    ),
  },
  {
    title: "Your school's website",
    text: "Build and change it yourself — admissions page, news, gallery — live on your own web address.",
    replica: (
      <div className="rounded-lg border overflow-hidden">
        <div className="flex items-center gap-1 bg-muted px-2 py-1 font-mono text-[9px] text-muted-foreground"><span className="size-1.5 rounded-full bg-red-400" /><span className="size-1.5 rounded-full bg-amber-400" /><span className="size-1.5 rounded-full bg-emerald-400" />yourschool.edu.gh</div>
        <div className="px-2 py-1.5 text-[10px] font-semibold text-primary">Admissions are open →</div>
      </div>
    ),
  },
  {
    title: "Offline classroom mode",
    text: "Dumsor or no data? Keep marking attendance, taking payments and entering scores — everything syncs when the network returns.",
    replica: (
      <div className="flex items-center gap-2 text-[10px]">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/50 bg-amber-500/10 px-2 py-1 text-amber-700 dark:text-amber-300"><WifiOff className="size-3" /> No internet</span>
        <span className="text-muted-foreground font-mono">38 marks kept on this device</span>
      </div>
    ),
  },
];

/* ═══════════ follow one learner through the term ═══════════ */
const STORY = [
  {
    when: "Monday, 7:42 am",
    title: "Her card is scanned at the gate",
    text: "Ama Serwaa Osei is marked present in the register, and her mother gets a message. No one writes it down again.",
    replica: (
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 text-xs font-medium"><CheckCircle2 className="size-4 text-emerald-600" /> Present · Basic 6 A</div>
        <div className="rounded-lg rounded-tl-none bg-primary px-3 py-2 text-[11px] text-primary-foreground">Good morning, Akosua — Ama arrived at 7:42 am. Class has started.</div>
      </div>
    ),
  },
  {
    when: "Week 6",
    title: "Her teacher enters one score",
    text: "Mathematics, 87 out of 100, typed on a phone. Her total, grade and position are worked out from here on.",
    replica: (
      <div className="font-mono text-[11px] space-y-1">
        <div className="flex justify-between"><span className="text-muted-foreground">Mathematics score sheet</span><span>87 / 100 · A</span></div>
        <div className="flex justify-between"><span className="text-muted-foreground">Class position</span><span className="font-semibold">3rd of 26</span></div>
      </div>
    ),
  },
  {
    when: "Week 8",
    title: "Her father pays the rest of the fees",
    text: "The bursar records it once. The receipt, her balance and the school's income for the term all change together.",
    replica: (
      <div className="font-mono text-[11px] space-y-1">
        <div className="flex justify-between"><span className="text-muted-foreground">Term 1 bill</span><span>GH₵850</span></div>
        <div className="flex justify-between"><span className="text-muted-foreground">Paid today · MoMo</span><span className="text-emerald-600 font-semibold">GH₵450</span></div>
        <div className="flex justify-between border-t pt-1"><span className="text-muted-foreground">Balance</span><span className="font-bold">GH₵0</span></div>
      </div>
    ),
  },
  {
    when: "Week 13",
    title: "Her report card is already written",
    text: "The scores and the attendance were there all along. The class teacher and head teacher add their remarks — ready to print.",
    replica: (
      <div className="font-mono text-[11px] space-y-1">
        <div className="font-semibold text-foreground">End of term report · Basic 6 A</div>
        <div className="text-muted-foreground">Attendance 61 of 64 days</div>
        <div className="text-primary italic">“An excellent term. Keep practising long division.”</div>
      </div>
    ),
  },
  {
    when: "That evening",
    title: "Her mother opens it at home",
    text: "The report card, the attendance and the fee balance are on her phone. She saw each of them coming.",
    replica: (
      <div className="rounded-xl border bg-card p-3 space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold"><PhoneIcon className="size-3.5 text-primary" /> Ridgeview Basic School</div>
        <div className="text-[11px] text-muted-foreground">Good evening, Akosua. The report card for Ama Serwaa Osei is ready.</div>
        <div className="flex gap-2 text-[10px]">
          <span className="rounded bg-muted px-2 py-1">Avg 86%</span>
          <span className="rounded bg-muted px-2 py-1">61/64 days</span>
          <span className="rounded bg-emerald-600/10 text-emerald-700 dark:text-emerald-300 px-2 py-1">Fees ₵0 owed</span>
        </div>
      </div>
    ),
  },
];

const FAQ = [
  {
    q: "Do teachers need a computer?",
    a: "No. Nyansapo opens in the browser on a phone, tablet or computer, and installs to the home screen like an app. Attendance, scores and lesson notes are all one-thumb work.",
  },
  {
    q: "What happens when the internet goes off?",
    a: "Teachers keep marking attendance, entering scores and taking payments offline — everything queues on the device and syncs the moment the connection returns. Ghana-first, dumsor-proof.",
  },
  {
    q: "Who can see our school's records?",
    a: "Only the people your school invites, and each person sees exactly what their role allows. A parent sees their own children and no one else's — and your data lives in your own private database, never shared.",
  },
  {
    q: "Does it follow the GES / NaCCA curriculum?",
    a: "Yes — Standards-Based (KG–B6) and Common Core (B7–B9) with BECE and WASSCE grading, plus Cambridge and IB pathways for international schools. Report cards, grading scales and subjects adapt to your pathway.",
  },
  {
    q: "Can we sign up by ourselves?",
    a: "Yes — the 30-day trial is self-service, and your school runs in its own dedicated database from day one. Our team is also happy to set it up with you: classes, terms and access right from the first day.",
  },
];

export function Landing() {
  const [signupOpen, setSignupOpen] = useState(false);
  const [signupPlan, setSignupPlan] = useState<string | undefined>(undefined);
  const [packages, setPackages] = useState<{ plans: PublicPlan[]; term: string } | null>(null);
  const [showModules, setShowModules] = useState<string | null>(null);
  const [students, setStudents] = useState(250);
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

  // cheapest per-student rate for the hero anchor (₵/student/term)
  const cheapest = useMemo(() => {
    if (!packages?.plans.length) return null;
    return Math.min(...packages.plans.map((p) => p.pricePerStudentPerTermCents / 100));
  }, [packages]);

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen flex flex-col bg-background">
      <SignupWizard open={signupOpen} onOpenChange={setSignupOpen} initialPlanCode={signupPlan} />

      {/* nav */}
      <header className="sticky top-0 z-40 bg-background/85 backdrop-blur border-b border-border">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <BrandWord />
          <nav className="hidden lg:flex items-center gap-6 text-sm text-muted-foreground whitespace-nowrap" aria-label="Marketing sections">
            <a href="#features" className="hover:text-foreground">Features</a>
            <a href="#story" className="hover:text-foreground">A term, followed</a>
            <a href="#packages" className="hover:text-foreground">Pricing</a>
            <a href="#faq" className="hover:text-foreground">FAQ</a>
            {DEMO_MODE && <a href="#demo" className="hover:text-foreground">Demo accounts</a>}
          </nav>
          <div className="flex items-center gap-2">
            <Button onClick={() => openSignup()} className="gap-1.5 whitespace-nowrap bg-[#0e5f3f] hover:bg-[#0c5236]">Start free trial</Button>
            <Button variant="outline" className="hidden sm:inline-flex" onClick={() => setScreen("login")}>Sign in</Button>
          </div>
        </div>
        <KenteStrip />
      </header>

      <main className="flex-1">
        {/* ── hero: the promise + the product itself ── */}
        <section className="adinkra-bg text-white relative overflow-hidden">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 md:py-20 grid lg:grid-cols-2 gap-12 items-center">
            <motion.div variants={heroStagger} initial="hidden" animate="visible">
              <motion.div variants={fadeRise} className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-3 py-1 text-xs font-medium mb-5">
                <Sparkles className="size-3.5 text-[#e5b83b]" /> School management software built for Ghana — KG to SHS
              </motion.div>
              <motion.h1 variants={fadeRise} className="text-4xl md:text-5xl font-bold leading-tight tracking-tight">
                Run the whole school. <span className="text-[#e5b83b]">Keep every parent informed.</span>
              </motion.h1>
              <motion.p variants={fadeRise} className="mt-5 text-white/85 text-lg leading-relaxed">
                Attendance, scores, report cards, online fee payments and messages to parents — kept in
                one place, so nobody writes the same thing twice.
              </motion.p>
              <motion.div variants={fadeRise} className="mt-7 flex flex-wrap gap-3">
                <Button size="lg" onClick={() => openSignup()} className="bg-[#e5b83b] hover:bg-[#d9a521] text-[#20180a] gap-2">
                  Start your free trial <ArrowRight className="size-4" />
                </Button>
                <Button size="lg" variant="outline" className="bg-white/10 border-white/30 text-white hover:bg-white/20 hover:text-white gap-2" onClick={() => document.getElementById("features")?.scrollIntoView({ behavior: "smooth" })}>
                  See the features
                </Button>
              </motion.div>
              <motion.p variants={fadeRise} className="mt-6 text-sm text-white/75">
                {cheapest ? <>From <strong className="text-white">GH₵{cheapest.toFixed(0)} per student</strong> each term. The first 30 days are free.</> : <>Priced per student, per term — the first 30 days are free.</>}
              </motion.p>
            </motion.div>

            {/* the product, right there in the hero — three live-feeling panels */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: "easeOut", delay: 0.15 }}
              className="relative hidden lg:block"
              aria-label="Preview of the Nyansapo school console"
            >
              <motion.div animate={prefersReduced ? undefined : { y: [0, -6, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }} className="space-y-4">
                {/* class register */}
                <div className="rounded-2xl border border-white/15 bg-[#0a3f2a]/80 backdrop-blur p-4">
                  <div className="text-xs font-semibold text-white/90 mb-2.5">Basic 6 A · Friday register</div>
                  <div className="grid grid-cols-[1fr_repeat(5,1.5rem)] gap-1.5 text-[11px] items-center">
                    <span className="text-white/50 text-[10px] uppercase tracking-wide">Name</span>
                    {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d) => <span key={d} className="text-white/50 text-[9px] text-center">{d}</span>)}
                    {[
                      { n: "Kofi Annor", row: ["P", "P", "P", "P", "P"] },
                      { n: "Ama Serwaa O.", row: ["P", "P", "P", "P", "P"] },
                      { n: "Kojo Tetteh", row: ["P", "A", "P", "A", "P"] },
                    ].map((s) => (
                      <div key={s.n} className="contents">
                        <span className="text-white/85">{s.n}</span>
                        {s.row.map((x, i) => (
                          <span key={i} className={`size-4 rounded grid place-items-center text-[9px] font-bold ${x === "P" ? "bg-emerald-400/20 text-emerald-300" : "bg-amber-400/20 text-amber-300"}`}>{x}</span>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
                {/* fees today */}
                <div className="rounded-2xl border border-white/15 bg-[#0a3f2a]/80 backdrop-blur p-4">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-semibold text-white/90">Fees paid online today</span>
                    <span className="text-[10px] text-emerald-300 bg-emerald-400/10 rounded-full px-2 py-0.5">the list fills itself</span>
                  </div>
                  <div className="space-y-1.5 text-[11px]">
                    {[
                      { n: "Ama Serwaa O.", m: "MoMo", a: "GH₵450" },
                      { n: "Kofi Annor", m: "Card", a: "GH₵400" },
                      { n: "Esi Boateng", m: "Bank", a: "GH₵850" },
                    ].map((r) => (
                      <div key={r.n} className="flex items-center gap-2">
                        <span className="text-white/85 flex-1">{r.n}</span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-white/70">{r.m}</span>
                        <span className="font-semibold tabular-nums w-14 text-right">{r.a}</span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-white/15 pt-1.5 mt-1.5">
                      <span className="text-white/60">Collected today</span>
                      <span className="font-bold text-[#e5b83b] tabular-nums">GH₵3,450</span>
                    </div>
                  </div>
                </div>
                {/* AI assistant */}
                <div className="rounded-2xl border border-white/15 bg-[#0a3f2a]/80 backdrop-blur p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-white/90 mb-2"><BrainCircuit className="size-3.5 text-[#e5b83b]" /> Nyansapo AI — ask in your own words</div>
                  <div className="text-[11px] text-white/70 italic mb-1.5">“Who needs help in Mathematics?”</div>
                  <div className="text-[11px] text-white/85">Three learners are below 50 this term — <span className="text-amber-300">Yaw D. 42</span>, <span className="text-amber-300">Esi B. 46</span>, <span className="text-amber-300">Kofi A. 48</span>. Want a remedial plan?</div>
                </div>
              </motion.div>
            </motion.div>
          </div>
          <KenteStrip />
        </section>

        {/* ── the knot — one short explainer ── */}
        <section id="how" className="mx-auto max-w-6xl px-4 sm:px-6 py-14">
          <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.5, ease: "easeOut" }} className="text-center max-w-2xl mx-auto">
            <Badge variant="secondary" className="mb-3">Why schools switch</Badge>
            <h2 className="text-3xl font-bold tracking-tight">Written down once. Known everywhere.</h2>
            <p className="mt-3 text-muted-foreground">
              From the gate scan to the report card, every record lives once and works everywhere — the bursar, the teacher,
              the proprietor and the parent all see the same truth. And when a parent moves a ward owing fees, the whole network knows.
            </p>
          </motion.div>
          <motion.div variants={revealGrid} initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-40px" }} className="mt-10 grid md:grid-cols-4 gap-4">
            {[
              { n: "1", t: "One record per learner", d: "Admissions, attendance, marks, fees and messages hang off a single Nyansapo Index." },
              { n: "2", t: "Every role in its lane", d: "Five admin levels plus teachers, librarians, conductors, parents and learners — permission-based, nothing more." },
              { n: "3", t: "Branches & associations", d: "Multi-branch proprietorship and National → Zonal oversight with live directories and compliance." },
              { n: "4", t: "Money that reconciles", d: "Online MoMo payments, receipts, arrears lists and payroll — the books close themselves." },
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

        {/* ── follow one name through the term ── */}
        <section id="story" className="bg-secondary/40 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.5, ease: "easeOut" }} className="text-center max-w-2xl mx-auto mb-12">
              <Badge variant="secondary" className="mb-3">A term, followed</Badge>
              <h2 className="text-3xl font-bold tracking-tight">Follow Ama Serwaa Osei through the term</h2>
              <p className="mt-3 text-muted-foreground">
                One learner, written down once. Watch where the same record turns up — from the morning gate scan to the report card her mother opens at home.
              </p>
            </motion.div>
            <ol className="relative space-y-10 before:absolute before:left-[19px] md:before:left-1/2 md:before:-translate-x-px before:top-2 before:bottom-2 before:w-px before:bg-border" aria-label="One learner's term">
              {STORY.map((step, i) => (
                <motion.li
                  key={step.when}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                  className={`relative grid md:grid-cols-2 gap-4 md:gap-12 items-center ${i % 2 ? "md:[&>*:first-child]:order-2" : ""}`}
                >
                  <div className="md:text-right flex md:justify-end">
                    <div className={i % 2 ? "md:pr-4 text-left md:text-left" : "md:pl-4 md:ml-auto text-left"}>
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary uppercase tracking-wide">
                        <MapPin className="size-3.5" /> {step.when}
                      </div>
                      <h3 className="mt-1.5 text-xl font-bold leading-snug">{step.title}</h3>
                      <p className="mt-2 text-sm text-muted-foreground leading-relaxed max-w-sm">{step.text}</p>
                    </div>
                  </div>
                  <div className="flex md:justify-center pl-12 md:pl-0">
                    <Card className="w-full max-w-sm border shadow-sm">
                      <CardContent className="p-4">{step.replica}</CardContent>
                    </Card>
                  </div>
                </motion.li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── features: everything the school runs on ── */}
        <section id="features" className="py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.5, ease: "easeOut" }} className="text-center max-w-2xl mx-auto mb-10">
              <Badge variant="secondary" className="mb-3">One rich platform</Badge>
              <h2 className="text-3xl font-bold tracking-tight">Everything your school runs on</h2>
              <p className="mt-3 text-muted-foreground">Twelve parts that share the same records — offline-first, AI-powered, and configured to your curriculum.</p>
            </motion.div>
            <motion.div variants={revealGrid} initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-40px" }} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {TWELVE.map((f) => (
                <motion.div key={f.title} variants={featureCard} whileHover="hover" className="h-full">
                  <Card className="h-full transition-shadow duration-300 hover:shadow-lg">
                    <CardContent className="pt-6 flex flex-col gap-3">
                      <div className="font-semibold">{f.title}</div>
                      <p className="text-sm text-muted-foreground leading-relaxed">{f.text}</p>
                      <div className="mt-auto rounded-xl border bg-secondary/30 p-3">{f.replica}</div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </motion.div>
            <p className="text-center text-sm text-muted-foreground mt-8">
              …plus the association network, the AI suite, discipline &amp; health records, clubs, CCTV, biometric terminals and more — <a href="#packages" className="text-primary underline underline-offset-2">see what each package unlocks</a>.
            </p>
          </div>
        </section>

        {/* ── curricula ── */}
        <section id="curricula" className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
          <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.5, ease: "easeOut" }} className="text-center max-w-2xl mx-auto mb-10">
            <Badge variant="secondary" className="mb-3">Configure to your pathway</Badge>
            <h2 className="text-3xl font-bold tracking-tight">GES by default. Cambridge &amp; IB ready.</h2>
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

        {/* ── pricing: calculator + the packages ── */}
        {packages && packages.plans.length > 0 && (
        <section id="packages" className="bg-secondary/40 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.5, ease: "easeOut" }} className="text-center max-w-2xl mx-auto mb-10">
              <Badge variant="secondary" className="mb-3">Simple, honest pricing</Badge>
              <h2 className="text-3xl font-bold tracking-tight">What would your school pay?</h2>
              <p className="mt-3 text-muted-foreground">
                Move the slider — every school runs in its <strong>own private database</strong>, priced per student per term in cedis. No big upfront licences, and the trial runs to the <strong>end of the current term</strong> ({packages.term}).
              </p>
            </motion.div>

            {/* the calculator */}
            <Card className="max-w-2xl mx-auto mb-10">
              <CardContent className="p-6 space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <Label htmlFor="calc-students" className="text-sm font-medium">How many students do you have?</Label>
                  <span className="text-2xl font-bold tabular-nums text-primary" aria-live="polite">{students}</span>
                </div>
                <Slider
                  id="calc-students"
                  value={[students]}
                  onValueChange={(v) => setStudents(v[0] ?? students)}
                  min={50}
                  max={2000}
                  step={25}
                  aria-label="Number of students"
                />
                <div className="flex justify-between text-xs text-muted-foreground"><span>50</span><span>1,000</span><span>2,000+</span></div>
                <div className="grid sm:grid-cols-3 gap-3">
                  {packages.plans.map((p) => {
                    const total = Math.round(p.pricePerStudentPerTermCents * students) / 100;
                    return (
                      <div key={p.code} className={`rounded-xl border p-4 text-center ${p.code === "growth" ? "border-primary bg-primary/5" : "bg-card"}`}>
                        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{p.name}</div>
                        <div className="mt-1.5 text-xl font-bold tabular-nums">GH₵{total.toLocaleString("en-GH", { maximumFractionDigits: 0 })}</div>
                        <div className="text-[11px] text-muted-foreground">per term · ≈GH₵{Math.round(total / 3).toLocaleString("en-GH")}/month</div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-center text-xs text-muted-foreground flex items-center justify-center gap-1.5">
                  <Hourglass className="size-3" /> First 30 days free — pay nothing until you have run a full term.
                </p>
                <Button size="lg" className="w-full gap-2" onClick={() => openSignup()}>
                  Start free — <span className="font-normal opacity-90">no card needed</span> <ArrowRight className="size-4" />
                </Button>
              </CardContent>
            </Card>

            {/* the package cards */}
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
                        {/* the allowed-modules matrix */}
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

        {/* ── FAQ ── */}
        <section id="faq" className="mx-auto max-w-3xl px-4 sm:px-6 py-16">
          <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.5, ease: "easeOut" }} className="text-center max-w-2xl mx-auto mb-8">
            <Badge variant="secondary" className="mb-3">Questions schools ask</Badge>
            <h2 className="text-3xl font-bold tracking-tight">Before you ask</h2>
          </motion.div>
          <Accordion type="single" collapsible className="w-full">
            {FAQ.map((f, i) => (
              <AccordionItem key={f.q} value={`faq-${i}`}>
                <AccordionTrigger className="text-left text-base font-medium">{f.q}</AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground leading-relaxed">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        {/* ── demo accounts (deployment-opted marketing credentials) ── */}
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

        {/* ── PWA / offline note ── */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
          <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.5, ease: "easeOut" }}>
          <Card className="overflow-hidden">
            <KenteStrip className="no-print" />
            <CardContent className="pt-8 pb-8 grid md:grid-cols-3 gap-8 items-center">
              <div className="md:col-span-2">
                <div className="flex items-center gap-2 font-semibold"><WifiOff className="size-5 text-primary" /> Install Nyansapo on any device</div>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                  Nyansapo is a Progressive Web App: on Windows and macOS use your browser&apos;s <em>Install</em> option; on iOS tap <em>Share → Add to Home Screen</em>; on Android tap <em>Install app</em>. Once installed it works offline — attendance, payments, marks and enrolments queue locally and sync when your data returns.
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

      {/* ── footer ── */}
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
              <li>Great Kings &amp; Queens · 3 branches</li>
            </ul>
          </div>
          <div className="text-sm text-background/70">
            <div className="font-semibold text-background mb-2">The knot</div>
            <ul className="space-y-1">
              <li className="flex items-center gap-1.5"><Users className="size-3.5" /> 10 schools · 430+ learners seeded</li>
              <li className="flex items-center gap-1.5"><ShieldCheck className="size-3.5" /> National → Zonal oversight</li>
              <li className="flex items-center gap-1.5"><BrainCircuit className="size-3.5" /> AI advisory &amp; risk engine</li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
    </MotionConfig>
  );
}
