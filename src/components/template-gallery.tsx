"use client";
/* Nyansapo — the Template Gallery (wave 147).
   The Settings pickers chose print styles blind: five receipt sheets,
   three terminal report templates and two early-years sheets, described
   only in words. This gallery renders every one of them with the
   school's own letterhead — logo, motto, town — on sample data, so the
   bursar picks a default having SEEN it. Each card scales the real
   print component (no re-implementations), clicking a card zooms to the
   full sheet, and "Make default" wires straight into the caller's
   unsaved preference state. */

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RECEIPT_STYLES, ReceiptDocument, ThermalReceipt, FormalReceipt, ModernReceipt, type ReceiptData } from "@/components/receipts";
import { LegacyReceiptDocument } from "@/components/legacy-prints";
import { MarksheetSheet, type MarksheetPayload, type MarksheetBilling, type CrecheGridData } from "@/components/marksheet-sheets";
import { Check, Maximize2, ReceiptText, BookOpenCheck, Baby, X, GalleryHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

/* ─────────────────── the school, as the sheets print it ─────────────────── */

export type GallerySchool = {
  name: string; motto?: string | null; town?: string | null; region?: string | null;
  phone?: string | null; email?: string | null; logoUrl?: string | null; signatureUrl?: string | null;
};

/* ─────────────────────────── sample data ───────────────────────────
   Realistic Ghana figures — the bursar should recognise their school's
   paperwork, not a lorem-ipsum stub. */

function sampleReceipt(school: GallerySchool): ReceiptData {
  return {
    type: "INVOICE_PAYMENT",
    receiptNo: "R-2027-00418",
    date: new Date().toISOString(),
    method: "MoMo (Hubtel)",
    reference: "MP-2411.1142.88",
    cashier: "Adjoa Mensah",
    student: { name: "Ama Serwaa Boateng", index: "NY-2019-00432", classroom: "JHS 2 — A", guardian: "Mr. Kwabena Boateng" },
    invoice: {
      no: "INV-2027-0151", term: "First Term 2026/27",
      items: [
        { name: "Tuition fee", amount: 850_00 },
        { name: "Examination fee", amount: 60_00 },
        { name: "Sports & culture levy", amount: 40_00 },
      ],
      total: 950_00, discount: 0, paid: 600_00, balance: 350_00,
    },
    amount: 600_00,
    school: {
      name: school.name, motto: school.motto ?? "Knowledge · Service · Integrity",
      town: school.town ?? "Kumasi", region: school.region ?? "Ashanti",
      phone: school.phone ?? "024 400 1122", email: school.email ?? "accounts@school.edu.gh",
      logoUrl: school.logoUrl ?? null, signatureUrl: school.signatureUrl ?? null,
    },
  };
}

const SUBJECTS: { name: string; cls: number; exam: number; pos: number; grade: string; remark: string }[] = [
  { name: "English Language", cls: 24, exam: 56, pos: 3, grade: "2", remark: "Proficient" },
  { name: "Mathematics", cls: 27, exam: 63, pos: 2, grade: "2", remark: "Proficient" },
  { name: "Integrated Science", cls: 22, exam: 51, pos: 5, grade: "3", remark: "Approaching Proficiency" },
  { name: "Social Studies", cls: 26, exam: 58, pos: 4, grade: "2", remark: "Proficient" },
  { name: "Religious & Moral Ed.", cls: 25, exam: 61, pos: 1, grade: "2", remark: "Proficient" },
  { name: "Career Technology", cls: 21, exam: 47, pos: 6, grade: "3", remark: "Approaching Proficiency" },
];

function samplePayload(school: GallerySchool, early = false): MarksheetPayload {
  const rows: MarksheetPayload["rows"] = early
    ? [ /* early-years: one row per developmental domain — dominant rating */
      { subjectId: "d1", subjectName: "Physical Development", subjectCode: null, classScore: null, examScore: null, total: null, grade: "SA", remark: "Strong gross-motor progress this term.", position: null },
      { subjectId: "d2", subjectName: "Cognitive Development", subjectCode: null, classScore: null, examScore: null, total: null, grade: "A", remark: "Counts to 20 and sorts by colour unaided.", position: null },
      { subjectId: "d3", subjectName: "Language & Communication", subjectCode: null, classScore: null, examScore: null, total: null, grade: "SA", remark: null, position: null },
      { subjectId: "d4", subjectName: "Social & Emotional", subjectCode: null, classScore: null, examScore: null, total: null, grade: "A", remark: null, position: null },
      { subjectId: "d5", subjectName: "Creative Arts", subjectCode: null, classScore: null, examScore: null, total: null, grade: "S", remark: null, position: null },
    ]
    : SUBJECTS.map((s, i) => ({ subjectId: `s${i}`, subjectName: s.name, subjectCode: null, classScore: s.cls, examScore: s.exam, total: s.cls + s.exam, grade: s.grade, remark: s.remark, position: s.pos }));
  return {
    school: {
      id: "sample", name: school.name, code: "NY-DEMO", motto: school.motto ?? "Knowledge · Service · Integrity",
      town: school.town ?? "Kumasi", region: school.region ?? "Ashanti", district: "Kumasi Metropolitan",
      gpsAddress: "AK-039-4421", phone: school.phone ?? "024 400 1122", email: school.email ?? "info@school.edu.gh",
      logoColor: "#0F6B47", curriculum: "GES",
    },
    term: { id: "t1", name: "First Term", sequence: 1, yearName: "2026/27" },
    student: early
      ? { id: "st2", firstName: "Kofi", lastName: "Antwi", otherNames: "Nana", nyansapoIndex: "NY-2024-00102", gender: "male", guardianName: "Mrs. Abena Antwi", guardianPhone: "020 111 2233", dateOfBirth: "2021-03-14" }
      : { id: "st1", firstName: "Ama", lastName: "Boateng", otherNames: "Serwaa", nyansapoIndex: "NY-2019-00432", gender: "female", guardianName: "Mr. Kwabena Boateng", guardianPhone: "024 400 1122", dateOfBirth: "2011-06-02" },
    classroom: { id: "c1", name: early ? "Playgroup — Sunflowers" : "JHS 2 — A" },
    classTeacher: early ? "Madam Efua Osei" : "Mr. Daniel Asamoah",
    rows,
    totals: early ? { classScore: 0, examScore: 0, total: 0, subjects: rows.length } : {
      classScore: SUBJECTS.reduce((a, s) => a + s.cls, 0), examScore: SUBJECTS.reduce((a, s) => a + s.exam, 0),
      total: SUBJECTS.reduce((a, s) => a + s.cls + s.exam, 0), subjects: SUBJECTS.length,
    },
    card: {
      id: "card1", totalScore: early ? null : SUBJECTS.reduce((a, s) => a + s.cls + s.exam, 0),
      average: early ? null : Math.round((SUBJECTS.reduce((a, s) => a + s.cls + s.exam, 0) / SUBJECTS.length) * 10) / 10,
      classPosition: early ? null : 4, classSize: early ? null : 28, aggregate: early ? null : 12,
      promoted: true, published: true, conductIds: ["c1", "c4"], interestId: "i1",
      attitude: "Respectful and punctual", conduct: "Disciplined",
      teacherRemark: "A steady term — keep reading at home.", headRemark: "Promoted. Hard work pays.",
      remarkSource: "TEACHER", headSource: "AUTO",
      daysOpened: 62, daysPresent: early ? 60 : 57, attendance: null, attendancePct: null,
    },
    attendance: { daysTaken: 62, daysAttended: early ? 60 : 57 },
    conductItems: [
      { id: "c1", name: "Hardworking", kind: "CONDUCT" }, { id: "c2", name: "Honest", kind: "CONDUCT" },
      { id: "c3", name: "Polite", kind: "CONDUCT" }, { id: "c4", name: "Neat", kind: "CONDUCT" },
      { id: "i1", name: "Football", kind: "INTEREST" }, { id: "i2", name: "Choir", kind: "INTEREST" },
    ],
    teacherTemplates: [], headBands: [], suggestedHead: null,
  };
}

const CRECHE_SCALE = [
  { id: "A", code: "A", label: "Achieving" },
  { id: "SA", code: "SA", label: "Satisfactory" },
  { id: "S", code: "S", label: "Supported" },
  { id: "N", code: "N", label: "Needs Attention" },
];
const CRECHE_DOMAINS: { id: string; name: string; skills: { id: string; name: string }[] }[] = [
  { id: "d1", name: "Physical Development", skills: [{ id: "d1s1", name: "Moves with control and coordination" }, { id: "d1s2", name: "Handles small tools (crayon, spoon)" }] },
  { id: "d2", name: "Cognitive Development", skills: [{ id: "d2s1", name: "Counts and recognises numbers to 20" }, { id: "d2s2", name: "Sorts and matches by colour and shape" }] },
  { id: "d3", name: "Language & Communication", skills: [{ id: "d3s1", name: "Speaks in full sentences" }, { id: "d3s2", name: "Listens to and retells stories" }] },
  { id: "d4", name: "Social & Emotional", skills: [{ id: "d4s1", name: "Plays and shares with others" }, { id: "d4s2", name: "Follows simple routines" }] },
  { id: "d5", name: "Creative Arts", skills: [{ id: "d5s1", name: "Sings, dances and rhymes" }, { id: "d5s2", name: "Draws and colours with intention" }] },
];
function sampleCrecheGrid(): CrecheGridData {
  const codeFor: Record<string, string> = { d1s1: "A", d1s2: "SA", d2s1: "A", d2s2: "A", d3s1: "SA", d3s2: "S", d4s1: "A", d4s2: "A", d5s1: "SA", d5s2: "S" };
  const ratings: Record<string, string> = {};
  for (const d of CRECHE_DOMAINS) for (const s of d.skills) ratings[`st2_${s.id}`] = codeFor[s.id] ?? "SA";
  return { scale: CRECHE_SCALE, domains: CRECHE_DOMAINS.map((d) => ({ ...d, active: true })), students: [{ id: "st2", name: "Kofi Nana Antwi", rollNo: 1 }], ratings };
}

const SAMPLE_BILLING: MarksheetBilling = {
  arrearsCents: 12_000, nextTermCents: 95_000,
  lines: [
    { invoiceNo: "INV-2026-0088", term: "Third Term 2025/26", balanceCents: 12_000, status: "PARTIALLY_PAID" },
    { invoiceNo: "INV-2027-0151", term: "First Term 2026/27", balanceCents: 35_000, status: "PARTIALLY_PAID" },
  ],
};

/* ───────────────────── scaled preview (the real component) ─────────────────────
   transform: scale keeps the element's layout box, so offsetHeight still
   reports the natural sheet height — the ResizeObserver can size the
   frame exactly, and every sheet renders pixel-perfect at card size.
   The frame also self-caps to the card's available width, so on a
   360px phone the A4 sheet scales down instead of being clipped. */

function ScaledSheet({ width, targetW, children }: { width: number; targetW: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ h: number; avail: number }>({ h: 0, avail: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    const f = frame.current;
    if (!el || !f) return;
    const parent = f.parentElement; // the zoom row — always the card's full inner width
    if (!parent) return;
    const update = () => setSize({ h: el.offsetHeight, avail: parent.clientWidth });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    ro.observe(parent);
    return () => ro.disconnect();
  }, []);
  const effW = Math.max(160, Math.min(targetW, size.avail || targetW));
  const scale = effW / width;
  return (
    <div
      ref={frame}
      className="relative mx-auto overflow-hidden rounded-md bg-neutral-100 ring-1 ring-black/5 dark:bg-neutral-900/60"
      style={{ width: effW, height: size.h ? size.h * scale : 340 }}
      aria-hidden
    >
      <div ref={ref} className="origin-top-left" style={{ width, transform: `scale(${scale})` }}>{children}</div>
    </div>
  );
}

/* ───────────────────────── gallery card ───────────────────────── */

type CardSpec = {
  key: string;
  title: string;
  blurb: string;
  width: number; // natural layout width the real print dialog gives the sheet
  render: () => ReactNode;
  isDefault: boolean;
  onPick?: () => void;
};

function GalleryCard({ card, onZoom }: { card: CardSpec; onZoom: () => void }) {
  return (
    <div className="group overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="relative bg-secondary/40 p-3">
        {/* div, not <button>: the legacy CI3 sheet carries its own Print/Close
            buttons — nested interactive elements would be invalid HTML.
            w-full so the preview measures the card's true inner width */}
        <div
          role="button"
          tabIndex={0}
          onClick={onZoom}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onZoom(); } }}
          className="w-full cursor-zoom-in rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label={`Zoom the ${card.title} template`}
        >
          <ScaledSheet width={card.width} targetW={card.width > 700 ? 330 : 268}>
            {card.render()}
          </ScaledSheet>
        </div>
        <span className="pointer-events-none absolute right-2 top-2 rounded-md bg-background/90 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
          Click to enlarge
        </span>
      </div>
      <div className="space-y-2 border-t p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-semibold leading-tight">{card.title}</div>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{card.blurb}</p>
          </div>
          {card.isDefault && <Badge className="shrink-0 gap-1 bg-[#0e5f3f] hover:bg-[#0e5f3f]"><Check className="size-3" /> Default</Badge>}
        </div>
        <div className="flex items-center gap-1.5">
          {card.onPick && !card.isDefault ? (
            <Button size="sm" className="h-7 gap-1 px-2.5 text-xs" onClick={card.onPick}><Check className="size-3.5" /> Make default</Button>
          ) : null}
          <Button size="sm" variant="outline" className="h-7 gap-1 px-2.5 text-xs" onClick={onZoom}><Maximize2 className="size-3.5" /> View full size</Button>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────── gallery section (module-level so a pick
   re-renders cards in place instead of remounting the previews) ───────────────────── */

function GallerySection({ id, icon, title, note, cards, kind, onPick, onZoom }: {
  id: string; icon: ReactNode; title: string; note: string; cards: CardSpec[];
  kind: GalleryPick["kind"];
  onPick?: (pick: GalleryPick) => void;
  onZoom: (c: CardSpec) => void;
}) {
  return (
    <section id={`gallery-${id}`} className="scroll-mt-2 space-y-3">
      <div className="flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-lg bg-[#0e5f3f]/10 text-[#0e5f3f] dark:text-emerald-400">{icon}</span>
        <div>
          <h3 className="text-sm font-semibold leading-none">{title}</h3>
          <p className="mt-1 text-[11px] text-muted-foreground">{note}</p>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <GalleryCard key={c.key} card={{ ...c, onPick: c.isDefault || !onPick ? undefined : () => onPick({ kind, value: c.key }) }} onZoom={() => onZoom(c)} />
        ))}
      </div>
    </section>
  );
}

/* ───────────────────────── the gallery dialog ───────────────────────── */

export type GalleryDefaults = { receipt: string; marksheet: string; creche: string };
export type GalleryPick = { kind: "receipt" | "marksheet" | "creche"; value: string };

const SECTIONS = [
  ["receipts", "Receipts (5)"],
  ["marksheets", "Terminal reports (3)"],
  ["early", "Early years (2)"],
] as const;

export function TemplateGallery({
  open, onOpenChange, school, defaults, onPick,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  school: GallerySchool;
  defaults: GalleryDefaults;
  onPick?: (pick: GalleryPick) => void;
}) {
  const [zoomed, setZoomed] = useState<{ title: string; blurb: string; width: number; render: () => ReactNode } | null>(null);

  const receipt = sampleReceipt(school);
  const payload = samplePayload(school);
  const crechePayload = samplePayload(school, true);
  const grid = sampleCrecheGrid();
  const zoom = (c: CardSpec) => setZoomed({ title: c.title, blurb: c.blurb, width: c.width, render: c.render });

  const receiptCards: CardSpec[] = [
    { key: "LEGACY", title: "Legacy CI3", blurb: "The old system's Courier counter receipt — 80mm stub.", width: 302, isDefault: defaults.receipt === "LEGACY", render: () => <LegacyReceiptDocument data={receipt} /> },
    ...RECEIPT_STYLES.filter((s) => s.value !== "LEGACY").map((s): CardSpec => ({
      key: s.value, title: s.label, blurb: s.hint, width: 560,
      isDefault: defaults.receipt === s.value,
      render: () => s.value === "THERMAL" ? <ThermalReceipt data={receipt} /> : s.value === "FORMAL" ? <FormalReceipt data={receipt} /> : s.value === "MODERN" ? <ModernReceipt data={receipt} /> : <ReceiptDocument data={receipt} />,
    })),
  ];
  const sheets: CardSpec[] = [
    { key: "classic", title: "Classic GES", blurb: "Grading key, boxed 30/70 marks, conducts grid, arrears block.", width: 820, isDefault: defaults.marksheet === "classic", render: () => <MarksheetSheet payload={payload} style="classic" billing={SAMPLE_BILLING} /> },
    { key: "modern", title: "Modern chart", blurb: "Kente letterhead, colour-coded grades, per-subject bar chart.", width: 820, isDefault: defaults.marksheet === "modern", render: () => <MarksheetSheet payload={payload} style="modern" billing={SAMPLE_BILLING} /> },
    { key: "compact", title: "Compact A5", blurb: "Booklet-style — the whole term on one A5 page.", width: 560, isDefault: defaults.marksheet === "compact", render: () => <MarksheetSheet payload={payload} style="compact" /> },
  ];
  const earlyCards: CardSpec[] = [
    { key: "creche", title: "Early-years booklet", blurb: "Developmental domains, rating codes, physical development grid.", width: 560, isDefault: defaults.creche === "creche", render: () => <MarksheetSheet payload={crechePayload} style="creche" grid={grid} billing={SAMPLE_BILLING} /> },
    { key: "creche2", title: "Early-years grid", blurb: "Checkmark grid — one column per rating code.", width: 560, isDefault: defaults.creche === "creche2", render: () => <MarksheetSheet payload={crechePayload} style="creche2" grid={grid} billing={SAMPLE_BILLING} /> },
  ];

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => { if (!o) setZoomed(null); onOpenChange(o); }}>
        {/* sm: prefix — DialogContent's base sm:max-w-lg outranks unprefixed
            max-w-* at ≥640px, so the wide gallery must override the same variant */}
        <DialogContent className="flex max-h-[88vh] flex-col gap-0 p-0 sm:max-w-6xl">
          <div className="shrink-0 border-b px-6 py-4">
            <DialogHeader className="space-y-1">
              <DialogTitle className="flex items-center gap-2 text-base"><GalleryHorizontal className="size-4 text-[#0e5f3f]" /> Template gallery — your school, every sheet</DialogTitle>
              <DialogDescription className="text-xs">
                Every print template rendered with {school.name}&apos;s letterhead on sample data. Pick a default here, then save — cashiers and teachers can still override per print.
              </DialogDescription>
            </DialogHeader>
            <nav aria-label="Gallery sections" className="mt-3 flex flex-wrap gap-1.5">
              {SECTIONS.map(([id, label]) => (
                <a
                  key={id}
                  href={`#gallery-${id}`}
                  onClick={(e) => { e.preventDefault(); document.getElementById(`gallery-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
                  className="rounded-full border bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-secondary"
                >
                  {label}
                </a>
              ))}
            </nav>
          </div>
          <div className="min-h-0 flex-1 space-y-8 overflow-y-auto px-6 py-5">
            <GallerySection id="receipts" icon={<ReceiptText className="size-4" />} title="Fee & counter receipts" note="The sheet every newly issued receipt opens in." cards={receiptCards} kind="receipt" onPick={onPick} onZoom={zoom} />
            <GallerySection id="marksheets" icon={<BookOpenCheck className="size-4" />} title="Terminal report sheets" note="The marksheet parents receive at end of term." cards={sheets} kind="marksheet" onPick={onPick} onZoom={zoom} />
            <GallerySection id="early" icon={<Baby className="size-4" />} title="Early-years templates" note="Crèche, nursery and playgroup progress records." cards={earlyCards} kind="creche" onPick={onPick} onZoom={zoom} />
          </div>
        </DialogContent>
      </Dialog>

      {/* full-size zoom */}
      <Dialog open={!!zoomed} onOpenChange={(o) => { if (!o) setZoomed(null); }}>
        <DialogContent className="max-h-[88vh] gap-0 p-0 sm:max-w-4xl">
          <div className="flex items-start justify-between gap-3 border-b px-5 py-3">
            <div>
              <DialogTitle className="text-sm">{zoomed?.title}</DialogTitle>
              <DialogDescription className="mt-0.5 text-[11px]">{zoomed?.blurb}</DialogDescription>
            </div>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setZoomed(null)} aria-label="Close preview"><X className="size-4" /></Button>
          </div>
          {/* both axes: A4 sheets are 820px — on narrow screens the
              zoom must scroll sideways at true proportions, not clip or squeeze */}
          <div className="overflow-auto p-5">
            {zoomed ? <div className="mx-auto" style={{ width: zoomed.width }}>{zoomed.render()}</div> : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ───────────────────────── launcher button ─────────────────────────
   The row the Settings tabs embed — one consistent way in. */

export function GalleryLauncher({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group flex w-full items-center gap-3 rounded-xl border bg-secondary/40 p-3 text-left transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        className,
      )}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#0e5f3f]/10 text-[#0e5f3f] dark:text-emerald-400">
        <GalleryHorizontal className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold">Template gallery — see before you choose</span>
        <span className="block text-[11px] text-muted-foreground">Every receipt, terminal report and early-years sheet rendered with your school&apos;s letterhead on sample data.</span>
      </span>
      <span className="shrink-0 text-[11px] font-medium text-primary opacity-80 group-hover:underline">Open</span>
    </button>
  );
}
