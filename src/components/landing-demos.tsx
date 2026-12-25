"use client";
/* ── SmartScholix-inspired landing appetizers ─────────────────────────────
 * Marketing research (smartscholix.com) showed the conversion pattern that
 * works for Ghanaian school software: don't TELL the proprietor the system
 * does attendance, fees, receipts, report cards and AI — SHOW the product
 * itself as interactive mock panels ("appetizers") right on the marketing
 * page, then walk one learner through a whole term so the promise ("written
 * down once, flows everywhere") becomes a story. These components are pure
 * client-side theatre: seeded mock data, no API calls, reduced-motion safe.
 * ──────────────────────────────────────────────────────────────────────── */
import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence, MotionConfig, useReducedMotion, type Variants } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles, CheckCircle2, Smartphone, BrainCircuit, GraduationCap, QrCode,
  MessageSquareText, ReceiptText, TrendingUp,
} from "lucide-react";

const fadeRise: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: "easeOut" } },
};

/* ══ 1 · Hero promise rotator ═════════════════════════════════════════════
 * "Run your whole school — with parents informed / with fees paid online /
 * with reports on time / with AI by your side." One line, rotating promise,
 * the smartscholix hero pattern translated into the Nyansapo brand. */
const PROMISES = [
  { word: "with parents informed", icon: MessageSquareText },
  { word: "with fees paid online", icon: Smartphone },
  { word: "with reports on time", icon: GraduationCap },
  { word: "with AI by your side", icon: BrainCircuit },
];

export function HeroPromise() {
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const t = setInterval(() => setI((v) => (v + 1) % PROMISES.length), 2600);
    return () => clearInterval(t);
  }, [reduced]);
  const p = PROMISES[i];
  const Icon = p.icon;
  return (
    <span className="inline-flex items-center gap-2 align-baseline">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={p.word}
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? undefined : { opacity: 0, y: -12 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="inline-flex items-center gap-1.5 text-[#e5b83b]"
        >
          <Icon className="size-4 shrink-0" aria-hidden />
          {p.word}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/* ══ 2 · "See it work" — the interactive product showcase ═════════════════ */

type Mark = "P" | "A" | "L";
const REGISTER_ROWS = [
  { name: "Kofi Annor", sex: "M" },
  { name: "Kojo Tetteh", sex: "M" },
  { name: "Yaw Darko", sex: "M" },
  { name: "Abena Owusu", sex: "F" },
  { name: "Akosua Mensah", sex: "F" },
  { name: "Esi Boateng", sex: "F" },
];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

/** The class register — tap any box to mark Present / Absent / Late.
 *  Marking a learner absent makes the parent-SMS card appear (the aha:
 *  "no one writes it down again"). */
function DemoRegister() {
  const [grid, setGrid] = useState<Mark[][]>(() =>
    REGISTER_ROWS.map((r, ri) => DAYS.map((_, di) => (r.name === "Kojo Tetteh" && di === 4 ? "A" : "P"))),
  );
  const [smsSent, setSmsSent] = useState<string | null>("Kojo Tetteh"); // the pre-marked absent shows the flow
  const cycle = (m: Mark): Mark => (m === "P" ? "A" : m === "A" ? "L" : "P");
  const toggle = (ri: number, di: number) => {
    setGrid((g) => {
      const next = g.map((row) => [...row]);
      const prev = next[ri][di];
      next[ri][di] = cycle(prev);
      if (next[ri][di] === "A" && di === DAYS.length - 1) setSmsSent(REGISTER_ROWS[ri].name);
      return next;
    });
  };
  const presentPerDay = DAYS.map((_, di) => grid.filter((row) => row[di] === "P").length);
  const male = grid.filter((_, ri) => REGISTER_ROWS[ri].sex === "M").map((r) => r.filter((m) => m === "P").length);
  const female = grid.filter((_, ri) => REGISTER_ROWS[ri].sex === "F").map((r) => r.filter((m) => m === "P").length);
  return (
    <div className="text-foreground">
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <div className="text-sm font-semibold">Basic 6 A — class register</div>
        <div className="text-[11px] text-muted-foreground">Tap a box to mark it</div>
      </div>
      <table className="mt-2 w-full text-[11px]">
        <thead>
          <tr className="text-muted-foreground">
            <th className="text-left font-medium pb-1">Name</th>
            {DAYS.map((d) => <th key={d} className="font-medium pb-1 w-9 text-center">{d}</th>)}
          </tr>
        </thead>
        <tbody>
          {REGISTER_ROWS.map((r, ri) => (
            <tr key={r.name} className="border-t">
              <td className="py-1 pr-2 whitespace-nowrap">{r.name}</td>
              {DAYS.map((_, di) => {
                const m = grid[ri][di];
                return (
                  <td key={di} className="py-1 text-center">
                    <button
                      type="button"
                      onClick={() => toggle(ri, di)}
                      aria-label={`${r.name}, ${DAYS[di]}: ${m === "P" ? "present" : m === "A" ? "absent" : "late"} — tap to change`}
                      className={`size-6 rounded-md text-[10px] font-bold transition-colors ${
                        m === "P" ? "bg-emerald-600/15 text-emerald-700 dark:text-emerald-400"
                          : m === "A" ? "bg-red-600/15 text-red-700 dark:text-red-400"
                            : "bg-amber-500/20 text-amber-700 dark:text-amber-400"
                      } hover:ring-2 hover:ring-primary/40`}
                    >
                      {m}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
          <tr className="border-t text-muted-foreground">
            <td className="pt-1.5 font-medium">Present</td>
            {presentPerDay.map((n, i) => <td key={i} className="pt-1.5 text-center tabular-nums">{n}/{REGISTER_ROWS.length}</td>)}
          </tr>
        </tbody>
      </table>
      <div className="mt-1.5 flex gap-3 text-[10px] text-muted-foreground">
        <span>Male present: {male.join(", ")}</span>
        <span>Female present: {female.join(", ")}</span>
      </div>
      <AnimatePresence>
        {smsSent && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ type: "spring", stiffness: 300, damping: 22 }}
            className="mt-3 rounded-xl border border-emerald-600/30 bg-emerald-600/10 p-3"
            role="status"
          >
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
              <Smartphone className="size-3" /> SMS sent to {smsSent}&rsquo;s guardian — automatically
            </div>
            <div className="mt-1 text-[11px] leading-relaxed text-foreground/80">
              Golden Excellence Academy: <strong>{smsSent}</strong> was marked <strong>ABSENT</strong> on Friday. Contact the office if this is unexpected.
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const FEE_ROWS = [
  { name: "Akosua Mensah", how: "Mobile money", amt: 450 },
  { name: "Kofi Annor", how: "Bank card", amt: 400 },
  { name: "Esi Boateng", how: "Mobile money", amt: 850 },
  { name: "Yaw Darko", how: "Bank transfer", amt: 600 },
  { name: "Abena Owusu", how: "Mobile money", amt: 850 },
];

/** Fees paid online today — the list fills itself, the total climbs. */
function DemoFeesFeed() {
  const reduced = useReducedMotion();
  const [count, setCount] = useState(reduced ? FEE_ROWS.length : 0);
  useEffect(() => {
    if (reduced) return;
    if (count >= FEE_ROWS.length) {
      const t = setTimeout(() => setCount(0), 3400);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setCount((c) => c + 1), 900);
    return () => clearTimeout(t);
  }, [count, reduced]);
  const shown = FEE_ROWS.slice(0, count);
  const total = shown.reduce((a, r) => a + r.amt, 0);
  return (
    <div className="text-foreground">
      <div className="flex items-baseline justify-between">
        <div className="text-sm font-semibold">Fees paid online today</div>
        <span className="text-[11px] text-muted-foreground">the list fills itself</span>
      </div>
      <div className="mt-2 space-y-1.5 min-h-[124px]">
        <AnimatePresence initial={false}>
          {shown.map((r) => (
            <motion.div
              key={r.name}
              initial={reduced ? false : { opacity: 0, x: -14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="flex items-center gap-2 rounded-lg border bg-card px-2.5 py-1.5"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-[9px] font-bold text-primary">
                {r.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
              </span>
              <span className="text-[11px] font-medium truncate">{r.name}</span>
              <span className="ml-auto text-[10px] text-muted-foreground whitespace-nowrap">{r.how}</span>
              <span className="text-[11px] font-bold tabular-nums whitespace-nowrap">₵{r.amt}</span>
            </motion.div>
          ))}
        </AnimatePresence>
        {count === 0 && <div className="py-6 text-center text-[11px] text-muted-foreground">Parents pay from their phones…</div>}
      </div>
      <div className="mt-2 flex items-center justify-between rounded-lg bg-primary/10 px-3 py-1.5">
        <span className="text-[11px] font-medium flex items-center gap-1.5"><TrendingUp className="size-3.5 text-primary" /> Collected today</span>
        <motion.span key={total} initial={{ scale: 1.15 }} animate={{ scale: 1 }} className="text-sm font-bold tabular-nums">
          ₵{total.toLocaleString("en-GH")}
        </motion.span>
      </div>
    </div>
  );
}

/** AI assistant — a question in plain words, the school answers back. */
const AI_QA = [
  {
    q: "Who needs help in Mathematics?",
    a: "Three learners are below 50 this term: Yaw Darko 42 (down from 55), Esi Boateng 46 (missed 6 days), Kofi Annor 48 (down from 60).",
  },
  {
    q: "Which parents still owe fees?",
    a: "4 invoices are open in Basic 6 A — ₵1,230 outstanding. Two guardians answered the SMS reminder; a soft follow-up is drafted for Friday.",
  },
  {
    q: "Draft a lesson note on fractions",
    a: "Done — NaCCA template, Week 6, Strand: Number · Sub-strand: Fractions. Starter, main lesson and reflection are ready for the head's approval.",
  },
];

function DemoAI() {
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const t = setInterval(() => setI((v) => (v + 1) % AI_QA.length), 4600);
    return () => clearInterval(t);
  }, [reduced]);
  const item = AI_QA[i];
  return (
    <div className="text-foreground">
      <div className="text-sm font-semibold flex items-center gap-1.5"><BrainCircuit className="size-4 text-primary" /> Ask Nyansapo AI</div>
      <div className="text-[11px] text-muted-foreground">in your own words</div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={i}
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: 0.4 }}
          className="mt-3 space-y-2"
        >
          <div className="ml-auto w-fit max-w-[92%] rounded-2xl rounded-br-sm bg-primary px-3 py-1.5 text-[11px] font-medium text-primary-foreground">
            {item.q}
          </div>
          <div className="w-fit max-w-[95%] rounded-2xl rounded-bl-sm border bg-card px-3 py-2 text-[11px] leading-relaxed text-foreground/85">
            {item.a}
          </div>
        </motion.div>
      </AnimatePresence>
      <div className="mt-3 flex gap-1.5">
        {AI_QA.map((_, di) => (
          <span key={di} className={`h-1.5 rounded-full transition-all ${di === i ? "w-5 bg-primary" : "w-1.5 bg-muted-foreground/30"}`} />
        ))}
      </div>
    </div>
  );
}

/** Terminal report card — scores, average, AI-drafted remark. */
function DemoReportCard() {
  const rows = [
    { s: "English Language", c: 42, e: 43 },
    { s: "Mathematics", c: 44, e: 43 },
    { s: "Science", c: 41, e: 44 },
    { s: "Social Studies", c: 43, e: 43 },
    { s: "Computing", c: 45, e: 42 },
  ];
  return (
    <div className="text-foreground">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold">End-of-term report</div>
        <Badge variant="secondary" className="text-[10px]">GES SBC</Badge>
      </div>
      <div className="text-[11px] text-muted-foreground">Akosua Mensah, Basic 6 A</div>
      <table className="mt-2 w-full text-[11px]">
        <thead>
          <tr className="text-muted-foreground border-b">
            <th className="text-left font-medium py-1">Subject</th>
            <th className="font-medium py-1 w-12 text-center">Class</th>
            <th className="font-medium py-1 w-12 text-center">Exam</th>
            <th className="font-medium py-1 w-12 text-center">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.s} className="border-b last:border-0">
              <td className="py-[3px]">{r.s}</td>
              <td className="text-center tabular-nums text-muted-foreground">{r.c}</td>
              <td className="text-center tabular-nums text-muted-foreground">{r.e}</td>
              <td className="text-center font-semibold tabular-nums">{r.c + r.e}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 flex items-center justify-between rounded-lg bg-primary/10 px-3 py-1.5">
        <span className="text-[11px] font-medium">Average</span>
        <span className="text-sm font-bold tabular-nums">86% — High</span>
      </div>
      <div className="mt-2 rounded-lg border bg-card p-2.5 text-[11px] leading-relaxed text-foreground/80">
        <span className="font-semibold text-primary flex items-center gap-1 text-[10px] uppercase tracking-wide"><Sparkles className="size-3" /> AI-drafted remark</span>
        An excellent term. Keep practising long division — her word-problem accuracy is already improving.
      </div>
    </div>
  );
}

/** MoMo receipt — what the parent's phone shows seconds after paying. */
function DemoReceipt() {
  return (
    <div className="text-foreground">
      <div className="text-sm font-semibold">Receipt to the parent&rsquo;s phone</div>
      <div className="text-[11px] text-muted-foreground">MoMo, card or bank — seconds later</div>
      <div className="mt-3 rounded-xl border bg-card p-3.5">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-full bg-emerald-600/15"><CheckCircle2 className="size-4.5 text-emerald-600" /></span>
          <div>
            <div className="text-[11px] font-semibold">Payment received — thank you!</div>
            <div className="text-[10px] text-muted-foreground">Golden Excellence Academy</div>
          </div>
        </div>
        <div className="mt-3 space-y-1 text-[11px]">
          <div className="flex justify-between"><span className="text-muted-foreground">Learner</span><span>Akosua Mensah</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Term bill</span><span className="tabular-nums">₵850.00</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Paid today</span><span className="tabular-nums">₵450.00</span></div>
          <div className="flex justify-between border-t pt-1 font-semibold"><span>Balance</span><span className="tabular-nums">₵0.00</span></div>
        </div>
        <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1.5 text-[10px] font-medium text-primary">
          <QrCode className="size-3.5" /> Verifiable receipt — every ledger updates itself
        </div>
      </div>
    </div>
  );
}

/** The bento showcase grid — five appetizers, one wall. */
export function ProductShowcase() {
  const panel = "rounded-2xl border bg-card p-4 shadow-sm h-full";
  const caption = (t: string) => <div className="text-[10px] font-semibold uppercase tracking-widest text-primary/80 mt-3">{t}</div>;
  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <motion.div variants={fadeRise} initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-40px" }} className="md:col-span-2 lg:row-span-2">
          <div className={`${panel} flex flex-col`}>
            <DemoRegister />
            {caption("Attendance — offline-capable, ID-card aware")}
          </div>
        </motion.div>
        <motion.div variants={fadeRise} initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-40px" }} transition={{ delay: 0.05 }}>
          <div className={panel}><DemoFeesFeed />{caption("Online fee payments")}</div>
        </motion.div>
        <motion.div variants={fadeRise} initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-40px" }} transition={{ delay: 0.1 }}>
          <div className={panel}><DemoAI />{caption("AI that knows your school")}</div>
        </motion.div>
        <motion.div variants={fadeRise} initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-40px" }} transition={{ delay: 0.05 }}>
          <div className={panel}><DemoReportCard />{caption("Report cards & GES grading")}</div>
        </motion.div>
        <motion.div variants={fadeRise} initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-40px" }} transition={{ delay: 0.1 }}>
          <div className={panel}><DemoReceipt />{caption("MoMo receipts")}</div>
        </motion.div>
      </div>
    </MotionConfig>
  );
}

/* ══ 3 · "Follow one learner through the term" ═════════════════════════════
 * The story smartscholix tells better than anyone: one name, written down
 * once, flowing through the whole term. Rewritten for the Nyansapo knot —
 * the same learner also carries her Nyansapo Index from school to school. */
const STORY = [
  {
    when: "Monday, 7:42 am",
    title: "Her card is scanned at the gate",
    text: "Akosua is marked present, the class register fills itself, and her mother gets an SMS. No one writes it down again.",
    chip: { icon: QrCode, label: "Present, 7:42 am" },
  },
  {
    when: "Week 6",
    title: "Her teacher enters one score",
    text: "Mathematics, 87 out of 100 — typed on a phone in the staff room. Her total, grade and position are worked out from here on.",
    chip: { icon: GraduationCap, label: "Mathematics 87 / 100" },
  },
  {
    when: "Week 8",
    title: "Her father pays the rest of the fees",
    text: "MoMo from his market stall. The receipt, her balance and the school's income for the term all change together.",
    chip: { icon: ReceiptText, label: "₵450 received — balance ₵0" },
  },
  {
    when: "Week 13",
    title: "Her report card is already written",
    text: "Scores, attendance and fee position were there all along. The class teacher adds remarks (AI drafts them), the head approves, and it prints.",
    chip: { icon: CheckCircle2, label: "Average 86% · 61 of 64 days" },
  },
  {
    when: "That evening",
    title: "Her mother opens it at home",
    text: "The report card, attendance and fee receipts are on her phone — and her Nyansapo Index follows her wherever she enrols next.",
    chip: { icon: MessageSquareText, label: "Parent portal — everything, live" },
  },
];

export function FollowOneLearner() {
  return (
    <MotionConfig reducedMotion="user">
      <ol className="relative mx-auto max-w-3xl space-y-0">
        {STORY.map((s, i) => (
          <motion.li
            key={s.when}
            variants={fadeRise}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-60px" }}
            transition={{ delay: i * 0.04 }}
            className="relative flex gap-4 pb-8 last:pb-0"
          >
            <div className="relative flex flex-col items-center">
              <span className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-[#e5b83b] bg-[#0e5f3f] text-white">
                <s.chip.icon className="size-4.5" aria-hidden />
              </span>
              {i < STORY.length - 1 && <span className="absolute top-10 bottom-0 w-px bg-border" aria-hidden />}
            </div>
            <div className="min-w-0 flex-1 pt-1">
              <div className="text-[11px] font-semibold uppercase tracking-widest text-primary">{s.when}</div>
              <div className="mt-0.5 font-semibold">{s.title}</div>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              <div className="mt-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground/80">
                  <s.chip.icon className="size-3.5 text-primary" aria-hidden /> {s.chip.label}
                </span>
              </div>
            </div>
          </motion.li>
        ))}
      </ol>
    </MotionConfig>
  );
}

/* ══ 4 · "What would your school pay?" — the live pricing calculator ═════ */
export function PricingCalculator({
  pricePerStudentPerTermCents,
  planName,
  onSignup,
}: {
  pricePerStudentPerTermCents: number;
  planName?: string | null;
  onSignup: () => void;
}) {
  const [students, setStudents] = useState(250);
  const perStudent = pricePerStudentPerTermCents / 100;
  const perTerm = Math.round(perStudent * students);
  const perYear = perTerm * 3;
  const slider = useMemo(
    () => (
      <input
        type="range"
        min={20}
        max={2000}
        step={10}
        value={students}
        onChange={(e) => setStudents(Number(e.target.value))}
        aria-label="Number of students"
        className="w-full accent-[#0e5f3f] min-h-6 cursor-pointer"
      />
    ),
    [students],
  );
  return (
    <div className="rounded-2xl border-2 border-dashed border-primary/30 bg-card p-6 sm:p-8">
      <div className="grid gap-8 lg:grid-cols-2 items-center">
        <div>
          <h3 className="text-xl font-bold tracking-tight">What would your school pay?</h3>
          <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
            Slide to your enrolment and watch the bill. Priced per student per term in Ghana cedis — billed at the end of each term, paid by MoMo, card or bank. The free trial runs to the end of the current school term.
          </p>
          <div className="mt-5">
            <div className="flex items-baseline justify-between">
              <label htmlFor="pc-students" className="text-sm font-medium">Students</label>
              <input
                id="pc-students"
                type="number"
                min={20}
                max={2000}
                value={students}
                onChange={(e) => setStudents(Math.max(20, Math.min(2000, Number(e.target.value) || 20)))}
                className="w-24 rounded-lg border bg-background px-2.5 py-1 text-right text-sm font-bold tabular-nums"
              />
            </div>
            <div className="mt-2">{slider}</div>
            <div className="flex justify-between text-[11px] text-muted-foreground"><span>20</span><span>1,000</span><span>2,000</span></div>
          </div>
        </div>
        <div className="rounded-xl adinkra-bg p-6 text-white">
          <div className="text-xs uppercase tracking-widest text-white/60">{planName ?? "Growth package"} — {students.toLocaleString("en-GH")} students</div>
          <div className="mt-3 flex items-baseline gap-2">
            <motion.span key={perTerm} initial={{ opacity: 0.5, y: 4 }} animate={{ opacity: 1, y: 0 }} className="text-4xl font-bold tabular-nums">
              ₵{perTerm.toLocaleString("en-GH")}
            </motion.span>
            <span className="text-sm text-white/70">/ term</span>
          </div>
          <div className="mt-1 text-sm text-white/70">₵{perStudent.toFixed(0)} per student · ₵{perYear.toLocaleString("en-GH")} a year (3 terms)</div>
          <div className="mt-4 grid gap-1.5 text-[13px]">
            {["Free trial to the end of this term", "Your own private database", "Never locked out mid-term"].map((t) => (
              <span key={t} className="flex items-center gap-2"><CheckCircle2 className="size-4 shrink-0 text-[#e5b83b]" /> {t}</span>
            ))}
          </div>
          <button
            type="button"
            onClick={onSignup}
            className="mt-5 w-full min-h-11 rounded-lg bg-[#e5b83b] px-4 py-2.5 text-sm font-bold text-[#20180a] transition-colors hover:bg-[#d9a521]"
          >
            Start your free trial
          </button>
        </div>
      </div>
    </div>
  );
}
