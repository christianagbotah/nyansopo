"use client";
/* ── Fee Collection Portal — CI3 fee_collection_portal.php parity ──────────
   The full-screen counter view: KPI strip (today's takings per fee type +
   total — every card on ONE row like CI3's dashboardCards), learner search,
   prepaid/arrears wallet cards with per-item breakdown, compact gradient fee
   cards (all applicable modules on one row, CI3 fee_cards_grid), multi-method
   SPLIT payments (daily_fee_payment_splits parity → Payment.splitJson),
   recent collections with edit (void & re-take) / delete (void) / reprint
   actions, tendered/change rail, held baskets, printable dining coupons and
   receipt printing. ── */
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useStore } from "@/lib/store";
import { apiGet, apiPost, apiPostQueueable } from "@/lib/api";
import { nextOfflineReceiptNo } from "@/lib/offline-codes";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch"; // wave 93 — standing-order toggle (same shadcn Switch the settings screens use)
import { DateField } from "@/components/date-field";
import { EmptyState, LoadingBlock } from "@/components/ui-helpers";
import { CEDI, fmtCedi, fmtDate, fmtDateTime, PAYMENT_LABELS } from "@/lib/format";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { ReceiptDialog } from "@/components/modules/daily-services";
import {
  UtensilsCrossed, Droplets, BookOpenCheck, Coffee, Bus, Wallet, Search, Printer, UserCheck,
  PauseCircle, PlayCircle, Trash2, Ticket, TrendingUp, HandCoins, AlertTriangle, CheckCircle2,
  GraduationCap, Percent, X, Banknote, CircleDollarSign, SplitSquareHorizontal, Pencil, Plus, Gift,
  ChevronDown, Clock, Repeat,
} from "lucide-react";

/* ── types ── */
type ServiceKpi = {
  id: string; name: string; category: string; chargeMode: string; active: boolean; price: number;
  today: { billed: number; collected: number; count: number; owedCount: number };
  classRates?: { classroomId: string; classroom: string; price: number }[];
};
/* one row of today's school-wide DAILY collections (CI3 today's takings table) */
type TodayPayment = {
  id: string; receiptNo: string; amount: number; method: string; paidAt: string;
  student: string; studentId?: string; classroom?: string | null; category?: string;
  items?: { name: string; amountCents: number }[];
};
type KpiData = {
  date: string;
  services: ServiceKpi[];
  today: { charged: number; collected: number; owed: number; count: number };
  posPayments: TodayPayment[];
  settings: { classrooms: { id: string; name: string }[] };
};
/* WEEKLY service expected/unpaid report (CI3 water_weekly_report) */
type WeeklyReportData = {
  date: string; weekStart: string; weekEnd: string;
  service: { id: string; name: string; category: string };
  expectedLearners: number; paidCount: number; unpaidCount: number; waivedCount: number;
  expectedTotal: number; collectedTotal: number;
  unpaid: { studentId: string; student: string; classroom: string | null; rateCents: number; arrearsCents: number }[];
};
type PortalCard = {
  kind: "DAILY"; serviceId: string; name: string; category: string;
  priceCents: number; discountedCents: number; discountCents: number; discountLabel: string | null;
  discountMethod?: string | null; discountValue?: number | null; fullDiscount?: boolean;
  hidden: boolean; optional: boolean;
  optOut: { status: string; reason: string | null } | null;
  optedIn: { status: string; reason: string | null } | null;
  autoOptIn: boolean; // wave 93 — standing-order subscription (persistent opt-in at the counter)
  arrearsCents: number; prepaidCents: number;
  weekly: boolean; weeklyBilledThisWeek: boolean; weekdays: string;
  today: { amountCents: number; status: string; usage: string | null; paymentId: string | null } | null;
  chargeMode: string;
};
/* wave 101 — a WEEKLY card is only "done" for the week when the week's billing
 * is actually SETTLED (no arrears left on the item). "Billed this week" alone used
 * to hide the Collect control and paint a PAID THIS WEEK pill on charges that were
 * still OWED — the counter had no way to take the money the register had billed.
 * With arrears outstanding the card stays collectible (FIFO settle) and the pill
 * only ever shows on a genuinely settled week. */
const weeklySettled = (c: PortalCard) => c.weekly && c.weeklyBilledThisWeek && c.arrearsCents === 0;
type PortalInfo = {
  date: string;
  student: { id: string; name: string; index: string; classroom: string; classroomId: string; guardianName: string | null; guardianPhone: string | null };
  attendance: { status: string; excusedReason: string | null; takenBy: string | null } | null;
  wallet: { prepaidCents: number; transportCents: number; itemPrepaidTotal: number; arrearsTotal: number };
  discounts: { name: string; method: string; value: number; scoped: boolean; serviceName?: string; offCents?: number; netCents?: number; free?: boolean }[];
  /* CI3 hasDiscount / has_full_discount_on_all_daily_fees — hero card + pill */
  hasDiscount?: boolean;
  fullDiscountAllFees?: boolean;
  cards: PortalCard[];
  transport: { routeName: string; stopName: string | null; onewayCents: number; netOnewayCents?: number; fareDiscountCents?: number; fullFareDiscount?: boolean; bothCents: number; netBothCents?: number; arrearsCents: number; transportWalletCents: number; todayUsage: string | null } | null;
  invoices: { invoiceId: string; invoiceNo: string; term: string | null; totalCents: number; paidCents: number; dueCents: number; dueDate: string | null; status: string; items: { name: string; amountCents: number }[] }[];
  recentPayments: { id: string; receiptNo: string; amountCents: number; method: string; category: string; paidAt: string }[];
};
type CouponRow = { student: string; studentCode: string; classroom: string | null; amountCents: number; paymentType: string };
type HeldBasket = {
  key: string; studentId: string; studentName: string; classroom: string;
  amounts: Record<string, string>; invoiceAmounts?: Record<string, string>;
  date: string; method: string; usage: string; boarded: boolean; at: string;
};

/* ── legacy CI3 metro gradients — one vivid card per fee module ── */
const CAT_GRADIENT: Record<string, string> = {
  MEAL: "bg-gradient-to-br from-pink-500 to-rose-600",
  DRINK: "bg-gradient-to-br from-cyan-500 to-sky-600",
  CLASS: "bg-gradient-to-br from-violet-500 to-purple-700",
  CARE: "bg-gradient-to-br from-fuchsia-500 to-pink-600",
  TRANSPORT: "bg-gradient-to-br from-indigo-500 to-purple-600",
  OTHER: "bg-gradient-to-br from-slate-500 to-slate-700",
};
const CAT_ICON: Record<string, any> = { MEAL: UtensilsCrossed, DRINK: Droplets, CLASS: BookOpenCheck, CARE: Coffee, TRANSPORT: Bus, OTHER: Wallet };
const CAT_ORDER: Record<string, number> = { MEAL: 0, DRINK: 1, CLASS: 2, CARE: 3, TRANSPORT: 4, OTHER: 5 };

const todayStr = () => new Date().toISOString().slice(0, 10);
const refHint = (m: string) => (m === "CHEQUE" ? "Cheque number" : m.startsWith("MOMO") ? "MoMo transaction ID — from the parent's wallet SMS" : "Reference printed on the receipt");

const USE_OPTS = [
  { v: "BOTH", label: "Both ways" },
  { v: "MORNING", label: "Morning only" },
  { v: "AFTERNOON", label: "Afternoon only" },
  { v: "NOT_USING", label: "Not using bus" },
];

const NO_TODAY: TodayPayment[] = [];

/* ── today's collections (CI3 school-wide takings panel, L1119–1127 +
   L2327–2452): every DAILY receipt of the day with a text filter and per-row
   print / edit (void & re-take) actions. Kept in its own component so filter
   typing never re-renders the POS form; the list itself filters via useMemo. ── */
const TodayCollections = memo(function TodayCollections({ payments, onPrint, onEdit }: {
  payments: TodayPayment[];
  onPrint: (p: { id: string; receiptNo: string }) => void;
  onEdit: (p: TodayPayment) => void;
}) {
  const [open, setOpen] = useState(true);
  const [filter, setFilter] = useState("");
  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return payments;
    return payments.filter((p) =>
      p.student.toLowerCase().includes(q) ||
      (p.classroom ?? "").toLowerCase().includes(q) ||
      p.receiptNo.toLowerCase().includes(q));
  }, [payments, filter]);
  const total = useMemo(() => payments.reduce((s, p) => s + p.amount, 0), [payments]);
  if (!payments.length && !filter) return null; // nothing collected yet — hide the panel
  return (
    <div className="rounded-xl border bg-card">
      <button onClick={() => setOpen(!open)} className="w-full px-3 py-2 flex items-center gap-2 text-left" aria-expanded={open}>
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
        <TrendingUp className="size-3.5 text-primary" />
        <span className="text-xs font-semibold">Today&apos;s collections</span>
        <Badge variant="secondary" className="text-[10px] tabular-nums">{payments.length}</Badge>
        <span className="ml-auto text-xs font-bold tabular-nums">{fmtCedi(total)}</span>
      </button>
      {open && (
        <div className="border-t p-2 space-y-2">
          <div className="relative">
            <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter by name, class or receipt no…" className="h-8 pl-8 text-xs" aria-label="Filter today's collections" />
          </div>
          <div className="max-h-96 overflow-y-auto nice-scroll space-y-1">
            {rows.length ? rows.map((p) => (
              <div key={p.id} className="group flex items-center justify-between gap-2 rounded-lg bg-secondary/50 px-2.5 py-1.5 hover:bg-secondary transition-colors">
                <div className="min-w-0">
                  <div className="text-xs font-medium truncate">{p.student}{p.classroom ? <span className="text-muted-foreground font-normal"> · {p.classroom}</span> : null}</div>
                  <div className="text-[10px] text-muted-foreground truncate">
                    {new Date(p.paidAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })} · {PAYMENT_LABELS[p.method] ?? p.method}
                    {!!p.items?.length && ` · ${p.items.map((it) => `${it.name} ${(it.amountCents / 100).toFixed(2)}`).join(" + ")}`}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="text-right">
                    <div className="text-xs font-bold tabular-nums">{fmtCedi(p.amount)}</div>
                    <div className="text-[10px] text-muted-foreground font-mono">{p.receiptNo}</div>
                  </div>
                  <div className="flex gap-0.5 opacity-60 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <Button size="sm" variant="ghost" className="size-7 p-0 text-indigo-600 hover:text-indigo-500 dark:text-indigo-400" title="Print receipt" onClick={() => onPrint(p)}>
                      <Printer className="size-3.5" />
                      <span className="sr-only">Print {p.receiptNo}</span>
                    </Button>
                    <Button size="sm" variant="ghost" className="size-7 p-0 text-emerald-600 hover:text-emerald-500 dark:text-emerald-400" title="Edit — void & re-take this collection" onClick={() => onEdit(p)}>
                      <Pencil className="size-3.5" />
                      <span className="sr-only">Edit {p.receiptNo}</span>
                    </Button>
                  </div>
                </div>
              </div>
            )) : <div className="text-xs text-muted-foreground text-center py-4">No collections match “{filter}”.</div>}
          </div>
        </div>
      )}
    </div>
  );
});

export function FeeCollectionPortal({ online, canInvoice, onDone }: { online: boolean; canInvoice: boolean; onDone?: () => void }) {
  const { currentSchoolId, setModule } = useStore();
  const S = currentSchoolId ?? "";

  /* ── KPI strip data (today's takings per fee type) — polled every 30s (CI3
     auto-refresh parity); an in-flight ref keeps a slow request from stacking,
     and a failed poll keeps the last snapshot ── */
  const [kpi, setKpi] = useState<KpiData | null>(null);
  const kpiInFlight = useRef(false);
  const loadKpi = useCallback(() => {
    if (!S || kpiInFlight.current) return;
    kpiInFlight.current = true;
    apiGet<KpiData>(`/api/school/${S}/ops/daily?date=${todayStr()}`)
      .then(setKpi)
      .catch(() => { /* a failed poll keeps the last snapshot */ })
      .finally(() => { kpiInFlight.current = false; });
  }, [S]);
  useEffect(() => { loadKpi(); }, [loadKpi]);
  useEffect(() => {
    if (!online) return; // no point polling while offline — the queue holds the writes
    const iv = setInterval(loadKpi, 30_000);
    return () => clearInterval(iv);
  }, [loadKpi, online]);

  /* ── learner picker (server search, select2 parity) ── */
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<{ id: string; name: string; nyansapoIndex: string; classroom: string }[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (!S || !query.trim()) { setMatches([]); return; }
    const t = setTimeout(() => {
      apiGet<{ students: { id: string; name: string; nyansapoIndex: string; classroom: string }[] }>(`/api/school/${S}/students?search=${encodeURIComponent(query.trim())}`)
        .then((d) => { setMatches((d.students ?? []).slice(0, 8)); setSearchOpen(true); })
        .catch(() => setMatches([]));
    }, 200);
    return () => clearTimeout(t);
  }, [query, S]);

  /* ── keyboard accelerators (CI3 L1411–1427, L2047–2050): Ctrl+F / F3 jump to
     the learner search (browser find suppressed — Esc clearing is kept on the
     input itself) ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (((e.key === "f" || e.key === "F") && (e.ctrlKey || e.metaKey)) || e.key === "F3") {
        if (document.querySelector('[role="dialog"][data-state="open"]')) return; // a dialog owns the keyboard
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => { searchRef.current?.focus(); }, []); // auto-focus the search on mount

  /* ── the loaded learner + portal payload ── */
  const [date, setDate] = useState(todayStr());

  /* wave 93 — counter clock: live HH:MM:SS beside the working date in the
     sticky strip. The time state starts empty so SSR/CSR agree (set in the
     effect, ticking each second). */
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const iv = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);
  const clockDate = useMemo(() => {
    if (!date) return "";
    // local-midnight parse — the weekday must match the counter's calendar
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  }, [date]);
  const clockTime = now ? new Date(now).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "--:--:--";

  const [info, setInfo] = useState<PortalInfo | null>(null);
  const [infoLoading, setInfoLoading] = useState(false);
  const loadInfo = useCallback((studentId: string, on: string) => {
    if (!S) return;
    setInfoLoading(true);
    apiGet<PortalInfo>(`/api/school/${S}/ops/cashier?action=student-info&studentId=${studentId}&date=${on}`)
      .then((d) => {
        setInfo(d);
        // prefill: arrears first (CI3 apply_payment), discounted rate otherwise
        const pre: Record<string, string> = {};
        const on_: Record<string, boolean> = {};
        d.cards.forEach((c) => {
          if (c.optOut?.status === "APPROVED") return;
          if (weeklySettled(c)) return; // weekly billing truly settled for the week — nothing to collect
          // wave 93 — standing orders (autoOptIn) prefill too; an approved OPT_OUT still wins above
          if (c.optional && !(c.optedIn?.status === "APPROVED") && !c.autoOptIn) return; // breakfast off unless opted in / on a standing order
          if (c.today?.status === "PAID") return; // CI3 L1906–1937: already settled today (e.g. wallet auto-deduct) — never auto-check, the excess would bank as unwanted advance
          if (c.arrearsCents > 0 || c.discountedCents > 0) {
            pre[c.serviceId] = ((c.arrearsCents > 0 ? c.arrearsCents : c.discountedCents) / 100).toFixed(2);
            on_[c.serviceId] = true;
          }
        });
        setAmounts(pre);
        setCollectOn(on_);
        const invPre: Record<string, string> = {};
        if (canInvoice) d.invoices.forEach((i) => { if (i.dueCents > 0) invPre[i.invoiceId] = (i.dueCents / 100).toFixed(2); });
        setInvoiceAmts(invPre);
        // transport: prefill today's usage when one already exists
        const tCard = d.cards.find((c) => c.category === "TRANSPORT");
        setUsage(tCard?.today?.usage && tCard.today.usage !== "NOT_USING" ? tCard.today.usage : "");
        setBoarded(false);
        setTendered("");
      })
      .catch((e) => toast({ title: "Could not load the learner", description: e.message, variant: "destructive" }))
      .finally(() => setInfoLoading(false));
  }, [S, canInvoice]);

  /* ── collection form state ── */
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [collectOn, setCollectOn] = useState<Record<string, boolean>>({});
  const [invoiceAmts, setInvoiceAmts] = useState<Record<string, string>>({});
  const [usage, setUsage] = useState("");
  const [boarded, setBoarded] = useState(false);
  const [method, setMethod] = useState("CASH");
  const [reference, setReference] = useState("");
  const [tendered, setTendered] = useState("");
  const [markPresent, setMarkPresent] = useState(true);
  const [autoReceipt, setAutoReceipt] = useState(true);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<any>(null);
  const [heldOpen, setHeldOpen] = useState(false);
  const [held, setHeld] = useState<HeldBasket[]>([]);
  const [breakdown, setBreakdown] = useState<"prepaid" | "arrears" | null>(null);
  const [reportSvc, setReportSvc] = useState<ServiceKpi | null>(null);
  const [reportRows, setReportRows] = useState<CouponRow[] | null>(null);
  const [couponOpen, setCouponOpen] = useState(false);

  /* ── weekly expected/unpaid report (CI3 water_weekly_report): WKLY KPI cards
     open the week's register instead of the today register ── */
  const [weeklySvc, setWeeklySvc] = useState<ServiceKpi | null>(null);
  const [weeklyData, setWeeklyData] = useState<WeeklyReportData | null>(null);

  /* ── wallet top-up from the counter (CI3 prepaid/transport top-up parity) ── */
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [topUpWallet, setTopUpWallet] = useState<"PREPAID" | "TRANSPORT">("PREPAID");
  const [topUpAmount, setTopUpAmount] = useState("");
  const [topUpNote, setTopUpNote] = useState("");
  const [topUpBusy, setTopUpBusy] = useState(false);

  /* ── split payment mode (CI3 daily_fee_payment_splits parity) ── */
  const [splitOn, setSplitOn] = useState(false);
  const [splits, setSplits] = useState<{ method: string; amount: string; reference: string }[]>([]);

  /* ── edit mode: the voided receipt being re-taken (CI3 editModeIndicator) ── */
  const [editing, setEditing] = useState<{ receiptNo: string; amountCents: number; method: string; category: string } | null>(null);
  const [voidConfirm, setVoidConfirm] = useState<{ mode: "edit" | "delete"; payment: { id: string; receiptNo: string; amountCents: number; method: string; category: string; paidAt: string; studentId?: string }; reason: string } | null>(null);
  const [voidBusy, setVoidBusy] = useState(false);

  /* CI3 keyboard parity: once a learner loads, the cursor jumps to the
     amount-tendered box (stamped per learner so reloads don't steal focus) */
  const tenderedRef = useRef<HTMLInputElement | null>(null);
  const focusStampedStudent = useRef<string | null>(null);
  useEffect(() => {
    if (!info || infoLoading) return;
    if (focusStampedStudent.current === info.student.id) return;
    focusStampedStudent.current = info.student.id;
    tenderedRef.current?.focus();
  }, [info, infoLoading]);

  const fmt = fmtCedi;
  const cent = (s: string) => Math.round(parseFloat(s || "0") * 100) || 0;

  /* held baskets persist per school */
  useEffect(() => {
    if (!S) return;
    try { setHeld(JSON.parse(localStorage.getItem(`nyansapo-held-${S}`) ?? "[]")); } catch { setHeld([]); }
  }, [S]);
  const persistHeld = (rows: HeldBasket[]) => {
    setHeld(rows);
    if (S) localStorage.setItem(`nyansapo-held-${S}`, JSON.stringify(rows));
  };

  /* card eligibility mirrors CI3 toggleFee: hidden cards, approved opt-outs,
     weekly services whose week is fully settled (weeklySettled) and optional
     (opt-in) modules */
  const cards = info?.cards.filter((c) => !c.hidden) ?? [];
  const activeCards = cards.filter((c) => c.optOut?.status !== "APPROVED");
  const offCards = cards.filter((c) => c.optOut?.status === "APPROVED");
  const cardPayable = (c: PortalCard) => !!collectOn[c.serviceId] && !weeklySettled(c);
  const itemTotal = activeCards.reduce((s, c) => s + (cardPayable(c) ? cent(amounts[c.serviceId] ?? "") : 0), 0);
  const invoiceTotal = canInvoice ? (info?.invoices ?? []).reduce((s, i) => s + (i.dueCents > 0 ? cent(invoiceAmts[i.invoiceId] ?? "") : 0), 0) : 0;
  const grandTotal = itemTotal + invoiceTotal;
  const change = Math.max(0, cent(tendered) - grandTotal);
  const short = Math.max(0, grandTotal - cent(tendered));
  const backdated = date && date < todayStr();

  /* prepaid / arrears wallet totals for the learner (per-item parity) */
  const prepaidTotal = info ? info.wallet.itemPrepaidTotal + info.wallet.prepaidCents + info.wallet.transportCents : 0;
  const arrearsTotal = info ? info.wallet.arrearsTotal : 0;

  /* transport direction → fare preview (route-based, never class-based);
     discounts net the fare (CI3 process_daily_charges transport block) */
  const transportCard = activeCards.find((c) => c.category === "TRANSPORT") ?? null;
  const netOneway = info?.transport ? (info.transport.fullFareDiscount ? 0 : (info.transport.netOnewayCents ?? info.transport.onewayCents)) : 0;
  const netBoth = info?.transport ? (info.transport.fullFareDiscount ? 0 : (info.transport.netBothCents ?? (info.transport.netOnewayCents ?? info.transport.onewayCents) * 2)) : 0;
  const usageFare = () => {
    if (!info?.transport) return 0;
    if (usage === "MORNING" || usage === "AFTERNOON") return netOneway;
    if (usage === "BOTH") return netBoth;
    return 0;
  };
  const pickUsage = (v: string) => {
    setUsage(v);
    setBoarded(false);
    if (transportCard && v !== "NOT_USING") {
      const fare = v === "BOTH" ? netBoth : netOneway;
      const owed = transportCard.arrearsCents;
      setAmounts((a) => ({ ...a, [transportCard.serviceId]: ((owed > 0 ? owed : fare) / 100).toFixed(2) }));
      setCollectOn((o) => ({ ...o, [transportCard.serviceId]: true }));
    } else if (transportCard) {
      setAmounts((a) => { const n = { ...a }; delete n[transportCard.serviceId]; return n; });
      setCollectOn((o) => ({ ...o, [transportCard.serviceId]: false }));
    }
  };

  const toggleCard = (c: PortalCard, on: boolean) => {
    setCollectOn((o) => ({ ...o, [c.serviceId]: on }));
    if (on) {
      const owed = c.arrearsCents;
      setAmounts((a) => ({ ...a, [c.serviceId]: a[c.serviceId] || ((owed > 0 ? owed : c.discountedCents) / 100).toFixed(2) }));
    } else {
      setAmounts((a) => { const n = { ...a }; delete n[c.serviceId]; return n; });
    }
  };

  /* wave 93 — standing order (persistent subscription) toggle: flips the
     learner's autoOptIn on one optional service (perm daily.collect). Deliberately
     NOT queueable — the optimistic flip is settled from the live response, so
     offline shows an error toast instead of queueing. */
  const [subBusy, setSubBusy] = useState<string | null>(null);
  const setSubscription = async (c: PortalCard, on: boolean) => {
    if (!info || !S) return;
    if (!online) { toast({ title: "Needs a connection", description: "Standing orders can't be changed offline — reconnect and try again.", variant: "destructive" }); return; }
    setSubBusy(c.serviceId);
    // optimistic: the chip and prefill state react at once, rolled back on failure
    setInfo((cur) => cur ? { ...cur, cards: cur.cards.map((x) => (x.serviceId === c.serviceId ? { ...x, autoOptIn: on } : x)) } : cur);
    try {
      await apiPost(`/api/school/${S}/ops/daily`, { action: "set-subscription", studentId: info.student.id, serviceId: c.serviceId, autoOptIn: on });
      toast(on
        ? { title: `Standing order on — ${c.name} will prefill every day`, description: info.student.name }
        : { title: "Standing order off", description: `${c.name} no longer auto-prefills for ${info.student.name}.` });
    } catch (e: any) {
      setInfo((cur) => cur ? { ...cur, cards: cur.cards.map((x) => (x.serviceId === c.serviceId ? { ...x, autoOptIn: !on } : x)) } : cur); // roll back
      toast({ title: "Could not update the standing order", description: e.message, variant: "destructive" });
    } finally { setSubBusy(null); }
  };

  /* ── split helpers: parts must sum to the WHOLE collection (daily items +
     invoice bills — wave 59 full split). The parts are allocated across the
     receipts in order: the daily receipt first, then each invoice receipt; a
     part straddling a boundary splits across both receipts so every receipt
     stays balanced and the parent sees one coherent method mix. ── */
  const splitSum = splits.reduce((s, x) => s + cent(x.amount), 0);
  const splitRemaining = grandTotal - splitSum;
  const toggleSplit = (on: boolean) => {
    setSplitOn(on);
    if (on) {
      setSplits([{ method: "CASH", amount: grandTotal > 0 ? (grandTotal / 100).toFixed(2) : "", reference: "" }]);
      setMethod("CASH");
    } else {
      setSplits([]);
    }
  };
  const patchSplit = (i: number, patch: Partial<{ method: string; amount: string; reference: string }>) => {
    setSplits((rows) => rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  };
  const addSplitRow = () => {
    setSplits((rows) => [...rows, { method: "MOMO_MTN", amount: "", reference: "" }]);
  };
  const fillRemaining = () => {
    if (splitRemaining <= 0) return;
    setSplits((rows) => rows.map((r, j) => (j === rows.length - 1 ? { ...r, amount: (splitRemaining / 100).toFixed(2) } : r)));
  };

  const pickStudent = (m: { id: string; name: string; classroom: string }) => {
    setSearchOpen(false);
    setQuery("");
    setDate(todayStr());
    setEditing(null);
    setSplitOn(false);
    setSplits([]);
    focusStampedStudent.current = null; // re-focus tendered when the (re)picked learner loads
    loadInfo(m.id, todayStr());
  };

  const resetForm = () => {
    setInfo(null);
    setAmounts({});
    setCollectOn({});
    setInvoiceAmts({});
    setUsage("");
    setBoarded(false);
    setTendered("");
    setReference("");
    setDate(todayStr());
    setMarkPresent(true);
    setEditing(null);
    setSplitOn(false);
    setSplits([]);
    focusStampedStudent.current = null;
    searchRef.current?.focus();
  };

  /* ── submit — one POS collection (arrears-first per item, excess banks on the item) ── */
  async function submit() {
    if (!info || !S) return;
    const items = activeCards
      .filter((c) => cardPayable(c) && cent(amounts[c.serviceId] ?? "") > 0)
      .map((c) => ({ serviceId: c.serviceId, amountCents: cent(amounts[c.serviceId] ?? "") }));
    const invoiceItems = canInvoice ? (info.invoices ?? [])
      .filter((i) => i.dueCents > 0 && cent(invoiceAmts[i.invoiceId] ?? "") > 0)
      .map((i) => ({ invoiceId: i.invoiceId, amountCents: cent(invoiceAmts[i.invoiceId] ?? "") })) : [];
    const transportOnly = !items.length && !!usage && usage !== "NOT_USING";
    if (!items.length && !invoiceItems.length && !transportOnly && !markPresent) {
      toast({ title: "Nothing to collect", description: "Tick Collect on at least one fee card, or pick a transport direction." });
      return;
    }
    /* split mode: parts must cover the WHOLE collection exactly — daily items
       + invoice bills (wave 59). The parts are then allocated across receipts
       (daily first, then each invoice) so every receipt carries its own slice. */
    const cleanSplits = splits.filter((s) => cent(s.amount) > 0);
    if (splitOn) {
      if (cleanSplits.length < 2) {
        toast({ title: "Split needs two methods", description: "Add at least two payment parts, or turn Split off to pay with one method." });
        return;
      }
      if (grandTotal > 0 && splitSum !== grandTotal) {
        toast({ title: "Split does not balance", description: `The parts add up to ${fmt(splitSum)} but the collection totals ${fmt(grandTotal)} (fee items ${fmt(itemTotal)} + invoices ${fmt(invoiceTotal)}) — adjust the parts so they match.` });
        return;
      }
    }
    const methods = splitOn && cleanSplits.length >= 2
      ? cleanSplits.map((s) => ({ method: s.method, amountCents: cent(s.amount), reference: s.reference.trim() || null }))
      : undefined;
    /* allocation: walk the parts, filling each receipt's total in order —
       the daily receipt (items) first, then every invoice receipt. A part
       crossing a boundary is divided between the two receipts. */
    const allocateParts = (cents: number): { method: string; amountCents: number; reference: string | null }[] => {
      const out: { method: string; amountCents: number; reference: string | null }[] = [];
      let need = cents;
      while (need > 0 && methods && methods.length) {
        const head = methods[0];
        const takeAmt = Math.min(head.amountCents, need);
        out.push({ method: head.method, amountCents: takeAmt, reference: head.reference });
        head.amountCents -= takeAmt;
        need -= takeAmt;
        if (head.amountCents <= 0) methods.shift();
      }
      return out;
    };
    const invMethod = methods?.[0]?.method ?? method;
    setBusy(true);
    let firstReceipt: any = null;
    let queued = false;
    // wave 41: the offline reserve lets the counter print a REAL receipt number
    // at once — take one ONLY when actually offline (an online collect must never
    // burn a reserved number; an abandoned take is a harmless gap, never a duplicate)
    let leaseTake: ReturnType<typeof nextOfflineReceiptNo> = null;
    try {
      if (items.length) {
        leaseTake = useStore.getState().online === false ? nextOfflineReceiptNo() : null;
        const dailyParts = methods && methods.length ? allocateParts(itemTotal) : undefined;
        const res = await apiPostQueueable<any>(
          `/api/school/${S}/ops/daily`, "payment",
          {
            action: "pos-collect", studentId: info.student.id, items,
            method: invMethod, reference: reference.trim() || undefined,
            ...(dailyParts?.length ? { methods: dailyParts } : {}),
            paidAt: date,
            transportUsage: usage || undefined,
            markPresent, date,
          },
          `Daily fees ${fmt(itemTotal)} — ${info.student.name}`,
          (p, clientId) => ({
            ...p, category: "DAILY", schoolId: S, studentId: info.student.id,
            amountCents: itemTotal, method: invMethod, paidAt: date, clientId,
            // preassigned offline number — rides ONLY the queued op payload, never the online one
            ...(leaseTake ? { receiptNo: leaseTake.code, leaseTag: leaseTake.tag, leaseSeq: leaseTake.seq } : {}),
          }),
        );
        if (res.queued) {
          queued = true;
          // the parent walks away with the numbered receipt printed NOW
          if (leaseTake) firstReceipt = { receiptNo: leaseTake.code, amountCents: itemTotal, method: invMethod, paidAt: date, student: info.student.name, offline: true };
        } else firstReceipt = res.data?.receipt ?? { ...res.data?.payment, student: info.student.name };
      } else if (usage || markPresent) {
        // no money moving — record the boarding direction / presence only
        await apiPost(`/api/school/${S}/ops/daily`, {
          action: "record-presence", studentId: info.student.id,
          transportUsage: usage || undefined, markPresent, date,
        });
      }
      for (const inv of invoiceItems) {
        // wave 59: each invoice receipt carries its own slice of the split —
        // allocated from the same parts the desk entered, so the method mix
        // the parent sees matches the tender across every receipt
        const invParts = methods && methods.length ? allocateParts(inv.amountCents) : undefined;
        const r = await apiPost<any>(`/api/school/${S}/fees`, {
          action: "record-payment", invoiceId: inv.invoiceId, amountCents: inv.amountCents,
          method: invParts?.length ? invParts[0].method : invMethod, reference: reference.trim() || undefined,
          ...(invParts && invParts.length > 1 ? { methods: invParts } : {}),
        });
        firstReceipt = firstReceipt ?? r?.receipt ?? r?.payment;
      }
      if (queued) {
        if (leaseTake) toast({ title: "Receipt issued offline", description: `Receipt ${leaseTake.code} recorded — it will sync when you reconnect.` });
        else toast({ title: "Queued offline", description: "Receipt will be issued when you reconnect — reserve a code block in the Sync Center to print numbered receipts offline." });
      } else if (editing) toast({ title: "Collection re-taken", description: `${editing.receiptNo} was voided — ${fmt(grandTotal)} re-collected as a new receipt.` });
      else toast({ title: "Collection recorded", description: `${fmt(grandTotal)} from ${info.student.name}.` });
      setEditing(null);
      // wave 41: the offline-synthesized receipt (real reserved number) shows too
      if (firstReceipt && autoReceipt && (!queued || firstReceipt.offline)) setReceipt(firstReceipt);
      // remove any held basket for this learner
      persistHeld(held.filter((h) => h.studentId !== info.student.id));
      onDone?.();
      loadKpi();
      loadInfo(info.student.id, date);
      setSplitOn(false);
      setSplits([]);
      setTendered("");
    } catch (e: any) {
      toast({ title: "Collection failed", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  /* ── recent-collection row actions (CI3 edit/delete/print) ── */
  const askVoid = useCallback((mode: "edit" | "delete", p: { id: string; receiptNo: string; amountCents: number; method: string; category: string; paidAt: string; studentId?: string }) =>
    setVoidConfirm({ mode, payment: p, reason: "" }), []);

  const doVoid = async () => {
    const v = voidConfirm;
    if (!v || !S) return;
    // the receipt's own learner when the row came from the school-wide feed,
    // the open learner otherwise (per-learner recent list)
    const sid = v.payment.studentId ?? info?.student.id;
    if (!sid) return;
    setVoidBusy(true);
    try {
      const r = await apiPost<{ receiptNo: string; chargesReArmed?: number; advancesReversed?: number; invoiceReversed?: number }>(`/api/school/${S}/ops/cashier`, {
        action: "void-payment", paymentId: v.payment.id, reason: v.reason.trim() || undefined,
      });
      if (v.mode === "edit") {
        const on = v.payment.paidAt.slice(0, 10);
        setDate(on);
        setEditing({ receiptNo: v.payment.receiptNo, amountCents: v.payment.amountCents, method: v.payment.method, category: v.payment.category });
        toast({ title: `${r.receiptNo} voided — edit mode`, description: "Charges are back as arrears; re-take the collection below." });
        loadInfo(sid, on);
      } else {
        toast({ title: "Payment voided", description: `${r.receiptNo} reversed — charges re-armed${r.invoiceReversed ? `, invoice paid reduced by ${fmt(r.invoiceReversed)}` : ""}.` });
        if (info) loadInfo(info.student.id, date);
      }
      setVoidConfirm(null);
      loadKpi();
      onDone?.();
    } catch (e: any) {
      toast({ title: "Could not void the payment", description: e.message, variant: "destructive" });
    } finally { setVoidBusy(false); }
  };

  const printRecent = useCallback(async (p: { id: string; receiptNo: string }) => {
    if (!S) return;
    try {
      const r = await apiPost<{ receipt: any }>(`/api/school/${S}/ops/cashier`, { action: "receipt-payload", paymentId: p.id });
      if (r?.receipt) setReceipt(r.receipt);
      else toast({ title: "Receipt not printable", description: "This receipt could not be reconstructed." });
    } catch (e: any) {
      toast({ title: "Receipt not printable", description: e.message, variant: "destructive" });
    }
  }, [S]);

  /* today's-collections rows reuse the receipt print + edit (void & re-take)
     flows — stable refs so the memoised panel skips re-renders */
  const todayRowEdit = useCallback((p: TodayPayment) => {
    askVoid("edit", { id: p.id, receiptNo: p.receiptNo, amountCents: p.amount, method: p.method, category: p.category ?? "DAILY", paidAt: p.paidAt, studentId: p.studentId });
  }, [askVoid]);

  /* ── hold / load held ── */
  const holdCurrent = () => {
    if (!info) return;
    const basket: HeldBasket = {
      key: `h${Date.now()}`, studentId: info.student.id, studentName: info.student.name, classroom: info.student.classroom,
      amounts, invoiceAmounts: invoiceAmts, date, method, usage, boarded, at: new Date().toISOString(),
    };
    persistHeld([basket, ...held.filter((h) => h.studentId !== info.student.id)].slice(0, 12));
    toast({ title: "Held", description: `${info.student.name} parked — load them from the Held tray.` });
    resetForm();
  };
  const loadHeld = (h: HeldBasket) => {
    setDate(h.date);
    setMethod(h.method);
    setUsage(h.usage);
    setBoarded(h.boarded);
    loadInfo(h.studentId, h.date);
    // amounts restored after info arrives
    setTimeout(() => { setAmounts(h.amounts); setCollectOn(Object.fromEntries(Object.keys(h.amounts).map((k) => [k, true]))); setInvoiceAmts(h.invoiceAmounts ?? {}); }, 400);
    setHeldOpen(false);
  };

  /* ── fee report / coupon rows (dining-coupon endpoint) ── */
  const fetchRows = (serviceId: string, classroomId: string | null, on: string) =>
    apiGet<{ rows: CouponRow[] }>(`/api/school/${S}/ops/daily?tab=coupons&serviceId=${serviceId}${classroomId && classroomId !== "all" ? `&classroomId=${classroomId}` : ""}&date=${on}`)
      .then((d) => d.rows ?? []);

  const openReport = (svc: ServiceKpi) => {
    setReportSvc(svc);
    setReportRows(null);
    fetchRows(svc.id, "all", todayStr()).then(setReportRows).catch(() => setReportRows([]));
  };

  /* ── weekly expected/unpaid report (CI3 water_weekly_report, L2454–2501) ── */
  const openWeeklyReport = (svc: ServiceKpi) => {
    setWeeklySvc(svc);
    setWeeklyData(null);
    if (!S) return;
    apiGet<WeeklyReportData>(`/api/school/${S}/ops/daily?tab=weekly-report&serviceId=${svc.id}&date=${todayStr()}`)
      .then(setWeeklyData)
      .catch((e) => {
        toast({ title: "Could not load the weekly report", description: e.message, variant: "destructive" });
        setWeeklySvc(null);
      });
  };

  const printWeeklyReport = () => {
    if (!weeklyData || !weeklySvc) return;
    const win = window.open("", "_blank", "width=900,height=680");
    if (!win) { toast({ title: "Pop-up blocked", description: "Allow pop-ups to print the weekly report.", variant: "destructive" }); return; }
    const outstanding = weeklyData.expectedTotal - weeklyData.collectedTotal;
    const rows = weeklyData.unpaid.map((u, i) => `<tr>
        <td style="padding:6px 8px;border-bottom:1px solid #ddd;">${i + 1}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #ddd;font-weight:600;">${u.student}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #ddd;">${u.classroom ?? "—"}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #ddd;text-align:right;">${CEDI}${(u.rateCents / 100).toFixed(2)}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #ddd;text-align:right;${u.arrearsCents > 0 ? "color:#b91c1c;" : ""}">${CEDI}${(u.arrearsCents / 100).toFixed(2)}</td>
      </tr>`).join("");
    win.document.write(`<!doctype html><html><head><title>${weeklySvc.name} — weekly report</title>
      <style>body{font-family:Arial,Helvetica,sans-serif;padding:18px;color:#111;}
      h1{font-size:16px;margin:0 0 2px;} .sub{font-size:11px;color:#555;margin-bottom:12px;}
      .stats{display:flex;gap:10px;margin-bottom:14px;flex-wrap:wrap;}
      .stat{border:1px solid #ddd;border-radius:8px;padding:8px 14px;text-align:center;}
      .stat b{display:block;font-size:18px;} .stat span{font-size:10px;color:#555;text-transform:uppercase;}
      table{width:100%;border-collapse:collapse;font-size:12px;}
      th{text-align:left;border-bottom:2px solid #333;padding:6px 8px;font-size:11px;text-transform:uppercase;}
      @media print{@page{margin:12mm;}}</style></head><body>
      <h1>${weeklySvc.name} — weekly expected / unpaid report</h1>
      <div class="sub">Week of ${fmtDate(weeklyData.weekStart)} – ${fmtDate(weeklyData.weekEnd)} · printed ${new Date().toLocaleString("en-GB")}</div>
      <div class="stats">
        <div class="stat"><span>Expected</span><b>${weeklyData.expectedLearners}</b><span>${CEDI}${(weeklyData.expectedTotal / 100).toFixed(2)}</span></div>
        <div class="stat"><span>Paid</span><b>${weeklyData.paidCount}</b><span>${CEDI}${(weeklyData.collectedTotal / 100).toFixed(2)}</span></div>
        <div class="stat"><span>Unpaid</span><b>${weeklyData.unpaidCount}</b><span>${CEDI}${(outstanding / 100).toFixed(2)} outstanding</span></div>
      </div>
      <table><thead><tr><th>#</th><th>Learner</th><th>Class</th><th style="text-align:right">Weekly rate</th><th style="text-align:right">Arrears</th></tr></thead><tbody>${rows}</tbody></table>
      <script>setTimeout(function(){window.print()},400)</script></body></html>`);
    win.document.close();
  };

  /* ── wallet top-up submit (CI3 counter top-up): the wallet-topup action credits
     the wallet directly — cash taken at the counter, no receipt method needed ── */
  const doTopUp = async () => {
    if (!info || !S) return;
    const cents = cent(topUpAmount);
    if (!cents) { toast({ title: "Enter a top-up amount" }); return; }
    setTopUpBusy(true);
    try {
      await apiPost(`/api/school/${S}/ops/daily`, {
        action: "wallet-topup", studentId: info.student.id, wallet: topUpWallet,
        amountCents: cents, note: topUpNote.trim() || undefined,
      });
      toast({ title: `${topUpWallet === "PREPAID" ? "Prepaid" : "Transport"} wallet topped up`, description: `${info.student.name} +${fmt(cents)} — day charges auto-deduct from it.` });
      setTopUpOpen(false);
      setTopUpAmount("");
      setTopUpNote("");
      loadInfo(info.student.id, date);
      onDone?.();
    } catch (e: any) {
      toast({ title: "Top-up failed", description: e.message, variant: "destructive" });
    } finally { setTopUpBusy(false); }
  };

  /* ── print coupon (CI3 generateCashierCoupon parity) ── */
  const [couponSvc, setCouponSvc] = useState("all");
  const [couponClass, setCouponClass] = useState("all");
  const [couponDate, setCouponDate] = useState(todayStr());
  const printCoupon = async () => {
    if (couponSvc === "all") { toast({ title: "Pick a fee item", description: "Coupons print per fee type — choose e.g. Lunch." }); return; }
    const svc = kpi?.services.find((s) => s.id === couponSvc);
    if (!svc) return;
    const rows = await fetchRows(couponSvc, couponClass, couponDate).catch(() => []);
    if (!rows.length) { toast({ title: "Nobody to print", description: `No ${svc.name} charges on ${fmtDate(couponDate)} for that filter.` }); return; }
    const win = window.open("", "_blank", "width=900,height=680");
    if (!win) { toast({ title: "Pop-up blocked", description: "Allow pop-ups to print coupons.", variant: "destructive" }); return; }
    const slips = rows.map((r, i) => `
      <div style="border:1.5px dashed #999;border-radius:10px;padding:10px 12px;break-inside:avoid;">
        <div style="display:flex;justify-content:space-between;font-size:10px;color:#555;"><span>${fmtDate(couponDate)}</span><span>#${i + 1}</span></div>
        <div style="font-weight:800;font-size:13px;margin:2px 0;">${svc.name.toUpperCase()} COUPON</div>
        <div style="font-size:15px;font-weight:700;">${r.student}</div>
        <div style="font-size:11px;color:#444;">${r.studentCode}${r.classroom ? ` · ${r.classroom}` : ""}</div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:6px;">
          <span style="font-size:11px;color:#555;">${r.paymentType}</span>
          <span style="font-size:17px;font-weight:800;">${CEDI}${(r.amountCents / 100).toFixed(2)}</span>
        </div>
        <div style="margin-top:8px;border-top:1px solid #ddd;padding-top:4px;font-size:10px;color:#777;">Signed: ______________________</div>
      </div>`).join("");
    win.document.write(`<!doctype html><html><head><title>${svc.name} coupons — ${fmtDate(couponDate)}</title>
      <style>body{font-family:Arial,Helvetica,sans-serif;padding:14px;}
      h1{font-size:15px;margin:0 0 2px;} .sub{font-size:11px;color:#555;margin-bottom:12px;}
      .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;}
      @media print{@page{margin:10mm;}}</style></head><body>
      <h1>${svc.name} coupons — ${fmtDate(couponDate)}</h1>
      <div class="sub">${rows.length} learners · cut along the dashed lines</div>
      <div class="grid">${slips}</div>
      <script>setTimeout(function(){window.print()},400)</script></body></html>`);
    win.document.close();
  };

  /* ── render ── */
  const kpiServices = useMemo(() => {
    if (!kpi) return [];
    return kpi.services.filter((s) => s.active).sort((a, b) => (CAT_ORDER[a.category] ?? 9) - (CAT_ORDER[b.category] ?? 9) || a.name.localeCompare(b.name));
  }, [kpi]);

  /* zero cards because the class is missing from the per-class rate matrix
     (F10) — distinct from "the learner has no fee modules" */
  const noFeeCards = !!info && !info.fullDiscountAllFees
    && activeCards.length === 0 && !info.transport && !(canInvoice && info.invoices.some((i) => i.dueCents > 0));
  const classRateMissing = useMemo(() => {
    if (!kpi || !info || !noFeeCards) return false;
    const billable = kpi.services.filter((s) => s.active && s.category !== "TRANSPORT");
    return billable.length > 0 && !billable.some((s) => (s.classRates ?? []).some((r) => r.classroomId === info.student.classroomId));
  }, [kpi, info, noFeeCards]);

  return (
    <div className="space-y-4">
      {/* ── toolbar FIRST (wave 109) — the cashier's primary action at thumb
          height. With the KPI strip leading the page, the search box landed at
          ~668px: below the fold on 640px-class Androids, so the collect flow
          started off-screen. Search now opens the page; the KPI strip follows
          and still pins at top-0 while the basket is worked. ── */}
      <div className="rounded-xl border bg-card p-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && matches.length) pickStudent(matches[0]);
              if (e.key === "Escape") { setQuery(""); setSearchOpen(false); }
            }}
            onFocus={() => matches.length && setSearchOpen(true)}
            onBlur={() => setTimeout(() => setSearchOpen(false), 150)}
            placeholder="Search learner by name, index or class…  (Esc to reset)"
            className="pl-9 h-10 text-base font-medium"
            aria-label="Search learner"
          />
          {searchOpen && query && (
            <div className="absolute z-30 mt-1 w-full rounded-lg border bg-popover p-1 shadow-lg max-h-72 overflow-y-auto nice-scroll">
              {matches.length ? matches.map((m) => (
                <button key={m.id} className="w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-accent"
                  onMouseDown={(e) => { e.preventDefault(); pickStudent(m); }}>
                  <span className="font-medium truncate">{m.name}</span>
                  <span className="text-xs text-muted-foreground shrink-0">{m.nyansapoIndex} · {m.classroom}</span>
                </button>
              )) : <div className="px-3 py-2 text-sm text-muted-foreground">No learners found</div>}
            </div>
          )}
        </div>
        {info && (
          <Button variant="outline" size="sm" className="gap-1.5 h-9" onClick={resetForm}><X className="size-3.5" /> Change learner</Button>
        )}
        <Button variant="outline" size="sm" className="gap-1.5 h-9 relative" onClick={() => setHeldOpen(true)}>
          <PauseCircle className="size-4 text-amber-500" /> Held
          {held.length > 0 && <span className="absolute -top-1.5 -right-1.5 size-4.5 min-w-4.5 h-4.5 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold grid place-items-center">{held.length}</span>}
        </Button>
        <Button variant="outline" size="sm" className="gap-1.5 h-9" onClick={() => setCouponOpen(true)}>
          <Ticket className="size-4 text-emerald-600" /> Print coupon
        </Button>
      </div>

      {/* ── KPI strip — today's takings per fee type + total, ALL on one row
          (CI3 dashboardCards: repeat(enabled+1, 1fr) — collapses to 2/3 cols
          on tablet/mobile) ── */}
      {!kpi && <LoadingBlock label="Counting today's takings…" />}
      {kpi && (
        <div className="sticky top-0 z-10 -mx-1 px-1 pt-1 pb-2 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
          {/* wave 93 — counter clock chip: working date + live time (tabular, subtle) */}
          <div className="flex justify-end mb-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-xs tabular-nums text-muted-foreground shadow-sm">
              <Clock className="size-3.5 text-primary" />
              <span className="font-semibold text-foreground">{clockDate}</span>
              <span>{clockTime}</span>
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-[repeat(var(--n),minmax(0,1fr))] gap-2" style={{ "--n": kpiServices.length + 1 } as CSSProperties}>
            {kpiServices.map((s) => {
              const Icon = CAT_ICON[s.category] ?? Wallet;
              return (
                <button key={s.id} onClick={() => (s.chargeMode === "WEEKLY" ? openWeeklyReport(s) : openReport(s))}
                  className={cn("rounded-xl p-2.5 text-left text-white shadow-md transition hover:scale-[1.02] hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2", CAT_GRADIENT[s.category] ?? CAT_GRADIENT.OTHER)}
                  title={s.chargeMode === "WEEKLY" ? `This week's ${s.name} collections — click for the weekly report` : `Today's ${s.name} collections — click for the register`}>
                  <div className="flex items-center justify-between gap-1 text-[11px] font-semibold opacity-90">
                    <span className="min-w-0 flex items-center gap-1">
                      <Icon className="size-3.5 shrink-0" />
                      <span className="line-clamp-2 leading-tight">{s.name}</span>
                    </span>
                    {s.chargeMode === "WEEKLY" && <span className="shrink-0 rounded-full bg-white/20 px-1.5 text-[9px]">WKLY</span>}
                  </div>
                  <div className="mt-0.5 text-lg font-extrabold tabular-nums leading-tight" style={{ textShadow: "0 2px 6px rgba(0,0,0,0.35)" }}>{fmt(s.today.collected, { compact: true })}</div>
                  <div className="text-[10px] opacity-90 truncate">{s.today.count} charged{s.today.owedCount > 0 ? ` · ${s.today.owedCount} owing` : ""}</div>
                </button>
              );
            })}
            <div className="rounded-xl p-2.5 text-white shadow-md bg-gradient-to-br from-emerald-600 to-green-500">
              <div className="flex items-center gap-1 text-[11px] font-semibold opacity-95 truncate"><Banknote className="size-3.5 shrink-0" /> TOTAL TODAY</div>
              <div className="mt-0.5 text-lg font-extrabold tabular-nums leading-tight" style={{ textShadow: "0 2px 6px rgba(0,0,0,0.35)" }}>{fmt(kpi.today.collected, { compact: true })}</div>
              <div className="text-[10px] opacity-90 truncate">{kpi.today.count} charges{kpi.today.owed > 0 ? ` · ${fmt(kpi.today.owed, { compact: true })} owing` : ""}</div>
            </div>
          </div>
        </div>
      )}

      {/* ── today's collections — school-wide feed with filter + row actions
          (CI3 L1119–1127, L2327–2452); memoised so filter typing never
          re-renders the POS form ── */}
      <TodayCollections payments={kpi?.posPayments ?? NO_TODAY} onPrint={printRecent} onEdit={todayRowEdit} />

      {/* ── empty state ── */}
      {!info && !infoLoading && (
        <EmptyState
          icon={<CircleDollarSign className="size-8" />}
          title="Pick a learner to start collecting"
          hint="Every fee module loads as a card with its own rate, prepaid balance and arrears — take one payment and each item settles oldest-first, banking any excess as prepaid credit."
        />
      )}
      {infoLoading && !info && <LoadingBlock label="Loading fee modules…" />}

      {info && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          {/* ── LEFT RAIL: learner card, wallet, recent takings ── */}
          <div className="lg:col-span-1 space-y-3 lg:sticky lg:top-28">
            <div className="rounded-xl border bg-card p-4">
              <div className="flex items-start gap-3">
                <div className="size-11 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-white grid place-items-center font-bold text-sm shrink-0">
                  {info.student.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm leading-tight">{info.student.name}</div>
                  <div className="text-xs text-muted-foreground">{info.student.index}</div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5"><GraduationCap className="size-3" /> {info.student.classroom}</div>
                </div>
                {info.attendance ? (
                  <Badge variant="outline" className={cn("text-[10px] shrink-0", info.attendance.status === "PRESENT" || info.attendance.status === "LATE" ? "text-emerald-700 dark:text-emerald-300 border-emerald-400/50" : "text-amber-700 dark:text-amber-300 border-amber-400/50")}>
                    {info.attendance.status.toLowerCase()}
                  </Badge>
                ) : <Badge variant="outline" className="text-[10px] text-muted-foreground shrink-0">not marked</Badge>}
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {/* CI3 green "DISCOUNT APPLIED" pill — one badge per discounted service */}
                {info.discounts.map((d, i) => (
                  <Badge key={i} variant="outline" className={cn("gap-1 text-[10px]", d.free ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-400/50" : "text-violet-700 dark:text-violet-300 border-violet-400/50")}>
                    <Percent className="size-2.5" /> {d.serviceName ? `${d.serviceName}: ` : ""}{d.name} {d.method === "PERCENT" ? `${d.value}%` : `−${fmt(d.offCents ?? d.value)}`}{d.free ? " · FREE" : ""}
                  </Badge>
                ))}
                {info.transport && <Badge variant="outline" className="gap-1 text-[10px] text-indigo-700 dark:text-indigo-300 border-indigo-400/50"><Bus className="size-2.5" /> {info.transport.routeName}</Badge>}
              </div>
              {info.student.guardianPhone && <div className="text-[11px] text-muted-foreground mt-2">Guardian: {info.student.guardianName ?? "—"} · {info.student.guardianPhone}</div>}
            </div>

            {/* prepaid + arrears wallet cards — click for the per-item breakdown (CI3 showBalanceBreakdown) */}
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setBreakdown("prepaid")} className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3 text-left transition hover:shadow-md" title="Per-item prepaid breakdown">
                <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1"><Wallet className="size-3" /> PREPAID</div>
                <div className="text-lg font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">{fmt(prepaidTotal)}</div>
                <div className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80">tap to break down</div>
              </button>
              <button onClick={() => setBreakdown("arrears")} className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 text-left transition hover:shadow-md" title="Per-item arrears breakdown">
                <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-1"><HandCoins className="size-3" /> ARREARS</div>
                <div className="text-lg font-bold text-rose-700 dark:text-rose-300 tabular-nums">{fmt(arrearsTotal)}</div>
                <div className="text-[10px] text-rose-600/80 dark:text-rose-400/80">tap to break down</div>
              </button>
            </div>

            {/* CI3 counter top-up (L1113–1115): credit the prepaid or transport
                wallet without leaving the portal — cash taken at the counter */}
            <Button variant="outline" size="sm" className="w-full h-8 gap-1.5" onClick={() => setTopUpOpen(true)}>
              <Plus className="size-3.5 text-emerald-600" /> Top up wallet — prepaid / transport
            </Button>

            {/* recent takings at the counter — edit / delete / print (CI3 parity) */}
            <div className="rounded-xl border bg-card">
              <div className="px-3 py-2 border-b text-xs font-semibold flex items-center gap-1.5"><TrendingUp className="size-3.5 text-primary" /> Recent collections</div>
              <div className="max-h-72 overflow-y-auto nice-scroll p-2 space-y-1.5">
                {(info.recentPayments ?? []).length ? info.recentPayments.map((p) => {
                  const actionable = p.category !== "POS";
                  return (
                    <div key={p.id} className="group flex items-center justify-between gap-2 rounded-lg bg-secondary/50 px-2.5 py-1.5 hover:bg-secondary transition-colors">
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{PAYMENT_LABELS[p.method] ?? p.method}{p.category !== "DAILY" ? ` · ${p.category.toLowerCase()}` : ""}</div>
                        <div className="text-[10px] text-muted-foreground">{fmtDateTime(p.paidAt)}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="text-right">
                          <div className="text-xs font-bold tabular-nums">{fmt(p.amountCents)}</div>
                          <div className="text-[10px] text-muted-foreground font-mono">{p.receiptNo}</div>
                        </div>
                        {actionable && (
                          <div className="flex gap-0.5 opacity-60 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <Button size="sm" variant="ghost" className="size-7 p-0 text-indigo-600 hover:text-indigo-500 dark:text-indigo-400" title="Print receipt" onClick={() => printRecent(p)}>
                              <Printer className="size-3.5" />
                              <span className="sr-only">Print {p.receiptNo}</span>
                            </Button>
                            <Button size="sm" variant="ghost" className="size-7 p-0 text-emerald-600 hover:text-emerald-500 dark:text-emerald-400" title="Edit — void & re-take this collection" onClick={() => askVoid("edit", p)}>
                              <Pencil className="size-3.5" />
                              <span className="sr-only">Edit {p.receiptNo}</span>
                            </Button>
                            <Button size="sm" variant="ghost" className="size-7 p-0 text-destructive hover:text-destructive/80" title="Delete — void this payment" onClick={() => askVoid("delete", p)}>
                              <Trash2 className="size-3.5" />
                              <span className="sr-only">Delete {p.receiptNo}</span>
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }) : <div className="text-xs text-muted-foreground text-center py-4">No collections yet for this learner</div>}
              </div>
            </div>
          </div>

          {/* ── MAIN: fee cards + transaction rail ── */}
          <div className="lg:col-span-2 space-y-4">
            {/* CI3 "already processed today" (L1896–1904): the register is already
                marked for the date — a visible cue that this is a second interaction */}
            {info.attendance && (
              <div className="rounded-xl border border-amber-300/70 bg-amber-50 dark:bg-amber-950/40 p-2.5 flex items-start gap-2.5" role="status">
                <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400 shrink-0 mt-px" />
                <div className="text-xs leading-snug text-amber-800 dark:text-amber-200">
                  <b>Already processed today</b> — attendance is already marked as {info.attendance.status}
                  {info.attendance.takenBy ? ` (taken by ${info.attendance.takenBy})` : ""}. Check before charging again.
                </div>
              </div>
            )}
            {/* CI3 #fullDiscountMessage — the green hero card replaces the whole
                fee grid + wallet actions for has_full_discount_on_all_daily_fees */}
            {info.fullDiscountAllFees && (
              <div className="rounded-xl border-2 border-emerald-400/70 bg-gradient-to-br from-emerald-50 to-green-50 dark:from-emerald-950/50 dark:to-green-950/40 p-5 text-center shadow-sm">
                <div className="mx-auto size-11 rounded-full bg-emerald-500 text-white grid place-items-center shadow-md">
                  <Gift className="size-5" />
                </div>
                <div className="mt-2 text-sm font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">100% Discount Applied</div>
                <div className="text-xs text-emerald-700/80 dark:text-emerald-400/80 mt-1">
                  This student has a full discount on all daily fees. No daily payment is required.
                </div>
                <div className="mt-3 inline-flex flex-wrap items-center justify-center gap-2 rounded-lg border border-emerald-300/70 bg-card px-3 py-2 text-left">
                  <div className="size-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 text-white grid place-items-center font-bold text-xs shrink-0">
                    {info.student.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                  </div>
                  <div>
                    <div className="text-xs font-bold">{info.student.name} · {info.student.classroom}</div>
                    <div className="text-[10px] text-muted-foreground">{info.student.index}</div>
                  </div>
                </div>
                {info.discounts.length > 0 && (
                  <div className="mt-2 flex flex-wrap justify-center gap-1">
                    {info.discounts.map((d, i) => (
                      <span key={i} className="rounded-full bg-emerald-100 dark:bg-emerald-900/60 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-800 dark:text-emerald-300">
                        {d.serviceName}: {d.method === "PERCENT" ? `${d.value}%` : `−${fmt(d.offCents ?? d.value)}`} (FREE)
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* edit-mode indicator (CI3 editModeIndicator) */}
            {editing && (
              <div className="rounded-xl border-2 border-amber-400 bg-amber-50 dark:bg-amber-950/40 p-3 flex flex-wrap items-center gap-3">
                <div className="size-9 rounded-full bg-amber-400/90 text-amber-950 grid place-items-center shrink-0"><Pencil className="size-4" /></div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-amber-800 dark:text-amber-200 text-sm leading-tight">EDIT MODE — replacing {editing.receiptNo}</div>
                  <div className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                    Voided {fmt(editing.amountCents)} ({editing.method}) — the settled charges are back as arrears. Re-take the collection for {fmtDate(date)} below.
                  </div>
                </div>
                <Button size="sm" variant="outline" className="h-8" onClick={() => setEditing(null)}>Done editing</Button>
              </div>
            )}

            {/* fee cards grid — CI3 metro cards, EVERY applicable module on one
                row (fee_cards_grid repeat(N, 1fr)); compact stacked card so the
                row holds 2, 3, 4 or ALL of the learner's module cards.
                Full-discount learners see the hero card instead (CI3 parity). */}
            {noFeeCards && (classRateMissing ? (
              /* F10 — no cards because the class is missing from the rate matrix:
                 a distinct amber alert with a deep link to the rates tab */
              <div className="rounded-xl border border-amber-300/70 bg-amber-50 dark:bg-amber-950/40 p-4 flex flex-wrap items-center gap-3">
                <AlertTriangle className="size-5 text-amber-600 dark:text-amber-400 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-amber-800 dark:text-amber-200">Daily fee rates are not set up for this class</div>
                  <div className="text-xs text-amber-700/90 dark:text-amber-300/90 mt-0.5">
                    {info.student.classroom} has no rows in the per-class rate matrix, so no fee cards can load for this learner. Set the class rates to start billing.
                  </div>
                </div>
                <Button size="sm" variant="outline" className="gap-1.5 shrink-0 border-amber-400/60 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40" onClick={() => setModule("daily", { tab: "rates" })}>
                  <Percent className="size-3.5" /> Open fee rates
                </Button>
              </div>
            ) : (
              <EmptyState title="No fee modules for this learner" hint="No active enrolments, transport assignment or open invoices for the date." />
            ))}
            {!info.fullDiscountAllFees && (
            <div className={cn(
              "grid gap-2 md:grid-cols-[repeat(var(--m),minmax(0,1fr))]",
              activeCards.length === 1 ? "grid-cols-1" : "grid-cols-2",
              activeCards.length >= 3 && "sm:grid-cols-3",
            )} style={{ "--m": activeCards.length } as CSSProperties}>
              {activeCards.map((c) => {
                const Icon = CAT_ICON[c.category] ?? Wallet;
                const paid = cardPayable(c) ? cent(amounts[c.serviceId] ?? "") : 0;
                const waterDone = weeklySettled(c);
                const dim = (c.optional && !collectOn[c.serviceId]) || waterDone;
                const settle = Math.min(paid, c.arrearsCents);
                const advance = paid - settle;
                return (
                  <div key={c.serviceId}
                    className={cn("relative rounded-xl p-2.5 text-white overflow-hidden shadow-md transition-all flex flex-col", CAT_GRADIENT[c.category] ?? CAT_GRADIENT.OTHER, dim ? "opacity-55" : collectOn[c.serviceId] ? "ring-2 ring-white/70" : "hover:scale-[1.01]")}>
                    <div className="absolute -top-1/2 -right-1/2 w-[200%] h-[200%] bg-white/10 rotate-45 pointer-events-none" aria-hidden />
                    <div className="flex items-start gap-1.5 min-w-0">
                      <Icon className="size-4 shrink-0 drop-shadow mt-px" />
                      <span className="text-[11px] font-bold leading-tight line-clamp-2 min-w-0">{c.name}</span>
                    </div>
                    <div className="mt-1 text-sm font-extrabold tabular-nums leading-none" style={{ textShadow: "0 2px 6px rgba(0,0,0,0.35)" }}>
                      {fmt(c.discountedCents)}<span className="text-[8px] font-medium opacity-80">{c.weekly ? " /wk" : " /d"}</span>
                      {c.discountCents > 0 && <span className="ml-1 text-[8px] line-through opacity-60 font-normal">{fmt(c.priceCents, { compact: true })}</span>}
                    </div>
                    {/* type + per-item status chips (CI3 daily_fee_wallet parity) */}
                    <div className="mt-1 flex flex-wrap gap-1 text-[8px] font-semibold">
                      <span className="rounded-full bg-white/20 px-1.5 py-0.5 font-bold">{c.weekly ? "WKLY" : c.optional ? "OPT" : "REQ"}</span>
                      {c.today && (
                        <span className={cn("rounded-full px-1.5 py-0.5", c.today.status === "PAID" ? "bg-emerald-400/90 text-emerald-950" : "bg-amber-300/90 text-amber-950")}>
                          {fmt(c.today.amountCents, { compact: true })} · {c.today.status.toLowerCase()}
                        </span>
                      )}
                      {c.prepaidCents > 0 && <span className="rounded-full bg-white/25 px-1.5 py-0.5">prepaid {fmt(c.prepaidCents, { compact: true })}</span>}
                      {c.arrearsCents > 0 && <span className="rounded-full bg-black/30 px-1.5 py-0.5">arrears {fmt(c.arrearsCents, { compact: true })}</span>}
                      {/* wave 93 — standing-order chip: why this optional card is pre-checked without a same-day OPT_IN */}
                      {c.autoOptIn && c.optedIn?.status !== "APPROVED" && <span className="rounded-full bg-white/25 px-1.5 py-0.5 flex items-center gap-0.5"><Repeat className="size-2.5" /> STANDING</span>}
                      {c.discountLabel && <span className="rounded-full bg-white/25 px-1.5 py-0.5">{c.discountLabel} · −{fmt(c.discountCents, { compact: true })}</span>}
                      {waterDone && <span className="rounded-full bg-emerald-300 text-emerald-950 px-1.5 py-0.5 flex items-center gap-0.5"><CheckCircle2 className="size-2.5" /> PAID THIS WEEK</span>}
                    </div>
                    {/* collect toggle above a full-width amount input — stacked
                        (CI3 compact card) so the card stays narrow at any count */}
                    {!waterDone && (
                      <>
                        <label className="mt-1.5 flex items-center justify-center gap-1.5 rounded-lg bg-white/20 h-8 cursor-pointer hover:bg-white/30 transition shadow-sm">
                          <input type="checkbox" className="peer sr-only" checked={!!collectOn[c.serviceId]} onChange={(e) => toggleCard(c, e.target.checked)} />
                          <span className="size-4 rounded border-2 border-white/60 bg-white/20 grid place-items-center text-emerald-600 peer-checked:bg-white peer-checked:border-white transition">
                            {collectOn[c.serviceId] ? <CheckCircle2 className="size-3" /> : null}
                          </span>
                          <span className="text-[10px] font-bold">Collect{c.optional ? "*" : ""}</span>
                        </label>
                        <Input type="number" step="0.5" min="0" placeholder="0.00" inputMode="decimal" disabled={!collectOn[c.serviceId]}
                          value={amounts[c.serviceId] ?? ""}
                          onChange={(e) => setAmounts((a) => ({ ...a, [c.serviceId]: e.target.value }))}
                          className="mt-1 w-full h-8 bg-white/90 text-slate-900 font-bold text-sm text-right px-2 border-white/40 disabled:opacity-50" aria-label={`${c.name} amount`} />
                      </>
                    )}
                    {/* wave 93 — standing order: a persistent subscription so this optional
                        card auto-prefills every day (set-subscription, live response — not queued) */}
                    {c.optional && (
                      <div className="mt-1 flex items-center justify-center gap-1.5 rounded-lg bg-white/15 h-7">
                        <Switch
                          checked={c.autoOptIn}
                          disabled={subBusy === c.serviceId}
                          onCheckedChange={(on) => setSubscription(c, on)}
                          className="scale-[0.8] data-[state=unchecked]:bg-black/30"
                          aria-label={`Standing order for ${c.name}`}
                        />
                        <span className="text-[9px] font-bold flex items-center gap-1 select-none"><Repeat className="size-2.5" /> STANDING</span>
                      </div>
                    )}
                    {paid > 0 && (
                      <div className="mt-1 text-[9px] font-medium opacity-95 truncate">
                        settles <b>{fmt(settle, { compact: true })}</b>{advance > 0 && <> · banks <b>{fmt(advance, { compact: true })}</b></>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            )}{!info.fullDiscountAllFees && activeCards.some((c) => c.optional) && (
              <p className="text-[10px] text-muted-foreground">* optional module — collected only when checked; leave unchecked to skip charging it today.</p>
            )}

            {/* approved opt-outs (CI3: the cards that never load) */}
            {!info.fullDiscountAllFees && offCards.length > 0 && (
              <div className="rounded-xl border border-amber-300/60 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 p-3">
                <div className="text-[11px] font-medium text-amber-800 dark:text-amber-200 mb-1.5 flex items-center gap-1.5">
                  <AlertTriangle className="size-3.5" /> Approved opt-outs — these cards are disabled today (not charged):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {offCards.map((c) => (
                    <span key={c.serviceId} className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-card px-2 py-1 text-xs line-through opacity-70">
                      {c.name} {fmt(c.discountedCents)}{c.optOut?.reason ? <span className="not-italic opacity-70">· {c.optOut.reason}</span> : null}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* transport direction — route-based fare (CI3 transport_direction);
                fares show NET (discounted) values and the block vanishes for
                fully-discounted riders (CI3 hides transport on the hero card) */}
            {!info.fullDiscountAllFees && transportCard && info.transport && (
              <div className="rounded-xl border bg-card p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Bus className="size-4 text-indigo-600 dark:text-indigo-400" />
                  <span className="text-sm font-semibold">{info.transport.routeName}</span>
                  <span className="text-xs text-muted-foreground">
                    one-way {fmt(netOneway)}{info.transport.fareDiscountCents ? <> <span className="line-through opacity-60">{fmt(info.transport.onewayCents)}</span> <span className="text-emerald-700 dark:text-emerald-400 font-semibold">−{fmt(info.transport.fareDiscountCents)}</span></> : ""}{info.transport.stopName ? ` from ${info.transport.stopName}` : ""} · both ways {fmt(netBoth)}
                  </span>
                  <div className="flex-1" />
                  <Select value={usage || "NOT_USING"} onValueChange={pickUsage}>
                    <SelectTrigger className="w-[190px] h-9"><SelectValue placeholder="Not using bus" /></SelectTrigger>
                    <SelectContent>
                      {USE_OPTS.map((o) => <SelectItem key={o.v} value={o.v}>{o.label}{o.v !== "NOT_USING" ? ` — ${fmt(o.v === "BOTH" ? netBoth : netOneway)}` : ""}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <label className="flex items-center gap-1.5 text-xs cursor-pointer select-none">
                    <input type="checkbox" className="accent-primary size-4" checked={boarded} onChange={(e) => setBoarded(e.target.checked)} />
                    already boarded
                  </label>
                </div>
                {info.transport.todayUsage && <div className="text-[11px] text-muted-foreground mt-1.5">Today's usage: {info.transport.todayUsage.toLowerCase()}</div>}
              </div>
            )}

            {/* term invoices (cashiers with fees.collect) */}
            {canInvoice && info.invoices.some((i) => i.dueCents > 0) && (
              <div className="rounded-xl border bg-card">
                <div className="px-3 py-2 border-b text-xs font-semibold flex items-center gap-1.5"><Banknote className="size-3.5 text-primary" /> Term invoices — take at the same time</div>
                <div className="p-2 space-y-1.5 max-h-48 overflow-y-auto nice-scroll">
                  {info.invoices.filter((i) => i.dueCents > 0).map((i) => (
                    <div key={i.invoiceId} className="flex flex-wrap items-center gap-2 rounded-lg bg-secondary/50 px-2.5 py-1.5">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium">{i.invoiceNo}{i.term ? ` · ${i.term}` : ""}</div>
                        <div className="text-[10px] text-muted-foreground">due {fmt(i.dueCents)} of {fmt(i.totalCents)}</div>
                      </div>
                      <Input type="number" step="0.5" min="0" placeholder="0.00" inputMode="decimal" className="w-24 h-8 text-right tabular-nums text-xs font-semibold"
                        value={invoiceAmts[i.invoiceId] ?? ""} onChange={(e) => setInvoiceAmts((a) => ({ ...a, [i.invoiceId]: e.target.value }))} aria-label={`Amount for ${i.invoiceNo}`} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── transaction rail (CI3 payment_date / method / total / tendered / change) ── */}
            <div className="rounded-2xl border bg-card shadow-sm p-4">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Payment date</Label>
                  <DateField value={date} max={todayStr()} onChange={(v) => { setDate(v ?? ""); if (info) loadInfo(info.student.id, v ?? todayStr()); }} />
                  {backdated && (
                    <p className="text-[10px] text-amber-700 dark:text-amber-300 flex items-start gap-1 bg-amber-50 dark:bg-amber-950/40 rounded-md px-1.5 py-1">
                      <AlertTriangle className="size-3 shrink-0 mt-0.5" /> Backdated — wallet recalculates from this date forward
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <Label className="text-xs">Method</Label>
                    {/* split toggle (CI3 daily_fee_payment_splits) — online only:
                       the offline queue flush posts a single method */}
                    <button type="button" onClick={() => toggleSplit(!splitOn)} disabled={!online || grandTotal <= 0}
                      title={splitOn ? "Turn off split — pay with one method" : "Split across multiple methods (e.g. part cash + part MoMo)"}
                      className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold transition border",
                        splitOn ? "bg-primary text-primary-foreground border-primary" : "bg-secondary/60 text-secondary-foreground border-border hover:bg-secondary",
                        (!online || grandTotal <= 0) && "opacity-40 cursor-not-allowed")}
                      aria-pressed={splitOn}>
                      <SplitSquareHorizontal className="size-3" /> SPLIT
                    </button>
                  </div>
                  {splitOn ? (
                    <div className="h-9 rounded-md border border-primary/40 bg-primary/5 flex items-center justify-center px-3 gap-1.5 text-xs font-semibold text-primary">
                      <SplitSquareHorizontal className="size-3.5" /> {splits.length} method{splits.length !== 1 ? "s" : ""} · {fmt(splitSum)}
                    </div>
                  ) : (
                    <Select value={method} onValueChange={(v) => { setMethod(v); if (v === "CASH") setReference(""); }}>
                      <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(PAYMENT_LABELS).filter(([k]) => k !== "WALLET" && k !== "TRANSPORT_WALLET").map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )}
                  {!splitOn && method !== "CASH" && <Input placeholder={refHint(method)} value={reference} onChange={(e) => setReference(e.target.value)} className="h-8 text-xs" />}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Total</Label>
                  <div className="h-9 rounded-md border border-pink-200 dark:border-pink-900 bg-gradient-to-br from-pink-50 to-rose-50 dark:from-pink-950/40 dark:to-rose-950/40 flex items-center px-3 text-lg font-bold tabular-nums text-pink-600 dark:text-pink-400">{fmt(grandTotal)}</div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Tendered ({CEDI})</Label>
                  <Input ref={tenderedRef} type="number" step="0.5" min="0" inputMode="decimal" placeholder="0.00" value={tendered} onChange={(e) => setTendered(e.target.value)} className="h-9 text-center font-bold tabular-nums" aria-label="Amount tendered" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Change</Label>
                  <div className={cn("h-9 rounded-md border flex items-center justify-center px-3 text-lg font-bold tabular-nums",
                    cent(tendered) === 0 ? "border-border bg-secondary/40 text-muted-foreground"
                    : short > 0 ? "border-destructive/40 bg-destructive/10 text-destructive"
                    : "border-emerald-200 dark:border-emerald-900 bg-gradient-to-br from-emerald-50 to-green-50 dark:from-emerald-950/40 dark:to-green-950/40 text-emerald-600 dark:text-emerald-400")}>
                    {cent(tendered) === 0 ? fmt(0) : short > 0 ? `-${fmt(short)}` : fmt(change)}
                  </div>
                </div>
              </div>

              {/* split rows — one method + amount + reference per part
                  (CI3 daily_fee_payment_splits parity → Payment.splitJson) */}
              {splitOn && (
                <div className="mt-3 rounded-xl border border-primary/30 bg-primary/5 dark:bg-primary/10 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold flex items-center gap-1.5"><SplitSquareHorizontal className="size-3.5 text-primary" /> Split payment — each part&apos;s method &amp; amount</div>
                    <div className="text-xs tabular-nums">
                      parts <b className={splitSum === grandTotal ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}>{fmt(splitSum)}</b> of {fmt(grandTotal)}
                      {splitRemaining !== 0 && <span className="text-amber-600 dark:text-amber-400"> · {splitRemaining > 0 ? "remaining" : "over"} {fmt(Math.abs(splitRemaining))}</span>}
                    </div>
                  </div>
                  {splits.map((s, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2">
                      <span className="size-6 shrink-0 rounded-full bg-primary text-primary-foreground grid place-items-center text-[10px] font-bold" aria-hidden>{i + 1}</span>
                      <Select value={s.method} onValueChange={(v) => patchSplit(i, { method: v, reference: v === "CASH" ? "" : s.reference })}>
                        <SelectTrigger className="w-[150px] h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {Object.entries(PAYMENT_LABELS).filter(([k]) => k !== "WALLET" && k !== "TRANSPORT_WALLET").map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Input type="number" step="0.5" min="0" inputMode="decimal" placeholder="0.00" value={s.amount}
                        onChange={(e) => patchSplit(i, { amount: e.target.value })}
                        className="w-28 h-9 text-right font-bold tabular-nums" aria-label={`Split part ${i + 1} amount`} />
                      {s.method !== "CASH" && (
                        <Input placeholder={refHint(s.method)} value={s.reference} onChange={(e) => patchSplit(i, { reference: e.target.value })}
                          className="flex-1 min-w-[160px] h-9 text-xs" aria-label={`Split part ${i + 1} reference`} />
                      )}
                      <Button size="sm" variant="ghost" className="size-9 p-0 shrink-0 text-destructive hover:text-destructive" disabled={splits.length <= 1}
                        onClick={() => setSplits((rows) => rows.filter((_, j) => j !== i))} title="Remove this part">
                        <X className="size-4" />
                        <span className="sr-only">Remove split part {i + 1}</span>
                      </Button>
                    </div>
                  ))}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <Button size="sm" variant="outline" className="h-8 gap-1" onClick={addSplitRow} disabled={splits.length >= 4}>
                      <Plus className="size-3.5" /> Add method
                    </Button>
                    <Button size="sm" variant="outline" className="h-8" onClick={fillRemaining} disabled={splitRemaining <= 0}>
                      Fill remaining {splitRemaining > 0 ? fmt(splitRemaining) : ""}
                    </Button>
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    The parts must add up to the whole collection {fmt(grandTotal)} — fee items {fmt(itemTotal)} plus invoice bills {fmt(invoiceTotal)}. Each receipt (daily fees, each invoice) carries its own slice of the split.
                  </p>
                </div>
              )}

              {/* action bar (CI3 mark present / receipt / hold / collect) */}
              <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
                <label className="flex items-center gap-2 rounded-xl border-2 border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 cursor-pointer select-none">
                  <input type="checkbox" className="accent-emerald-600 size-4" checked={markPresent} onChange={(e) => setMarkPresent(e.target.checked)} />
                  <UserCheck className="size-4 text-emerald-700 dark:text-emerald-300" />
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">Mark present</span>
                </label>
                <label className="flex items-center gap-2 rounded-xl border bg-secondary/50 px-3 py-2 cursor-pointer select-none">
                  <input type="checkbox" className="accent-primary size-4" checked={autoReceipt} onChange={(e) => setAutoReceipt(e.target.checked)} />
                  <Printer className="size-4 text-muted-foreground" />
                  <span className="text-xs font-semibold">Receipt</span>
                </label>
                <Button variant="outline" className="gap-1.5" onClick={holdCurrent} disabled={!info}>
                  <PauseCircle className="size-4 text-amber-500" /> Hold
                </Button>
                <Button
                  className="gap-2 h-12 px-8 text-base font-bold bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-700 hover:to-green-600 text-white shadow-lg"
                  onClick={submit}
                  disabled={busy || grandTotal <= 0 && !usage && !markPresent}>
                  {busy ? "Recording…" : <><CheckCircle2 className="size-5" /> Collect payment — {fmt(grandTotal)}</>}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── held baskets tray ── */}
      <Dialog open={heldOpen} onOpenChange={setHeldOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><PauseCircle className="size-4 text-amber-500" /> Held baskets</DialogTitle>
            <DialogDescription>Parked learners — load one back onto the counter to finish the collection.</DialogDescription></DialogHeader>
          <div className="max-h-80 overflow-y-auto nice-scroll space-y-2">
            {held.length ? held.map((h) => (
              <div key={h.key} className="flex items-center justify-between gap-2 rounded-lg border p-2.5">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{h.studentName}</div>
                  <div className="text-[11px] text-muted-foreground">{h.classroom} · held {fmtDateTime(h.at)} · {Object.values(h.amounts).length} item(s)</div>
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button size="sm" variant="outline" className="gap-1 h-8" onClick={() => loadHeld(h)}><PlayCircle className="size-3.5" /> Load</Button>
                  <Button size="sm" variant="ghost" className="size-8 p-0 text-destructive hover:text-destructive" onClick={() => persistHeld(held.filter((x) => x.key !== h.key))} title="Discard"><Trash2 className="size-3.5" /></Button>
                </div>
              </div>
            )) : <div className="text-sm text-muted-foreground text-center py-6">Nothing held — use <b>Hold</b> to park a learner mid-collection.</div>}
          </div>
        </DialogContent>
      </Dialog>

      {/* ── per-item wallet breakdown (CI3 showBalanceBreakdown / showArrearsBreakdown) ── */}
      <Dialog open={!!breakdown} onOpenChange={(o) => !o && setBreakdown(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {breakdown === "prepaid" ? <><Wallet className="size-4 text-emerald-600" /> Prepaid breakdown</> : <><HandCoins className="size-4 text-rose-600" /> Arrears breakdown</>}
            </DialogTitle>
            <DialogDescription>{info?.student.name} · {info?.student.classroom}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            {breakdown === "prepaid" ? (
              <>
                {(info?.cards ?? []).filter((c) => c.prepaidCents > 0).map((c) => (
                  <div key={c.serviceId} className="flex items-center justify-between rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-sm">
                    <span>{c.name}</span><b className="tabular-nums text-emerald-700 dark:text-emerald-300">{fmt(c.prepaidCents)}</b>
                  </div>
                ))}
                {(info?.wallet.prepaidCents ?? 0) > 0 && (
                  <div className="flex items-center justify-between rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-sm">
                    <span>General wallet</span><b className="tabular-nums text-emerald-700 dark:text-emerald-300">{fmt(info!.wallet.prepaidCents)}</b>
                  </div>
                )}
                {(info?.wallet.transportCents ?? 0) > 0 && (
                  <div className="flex items-center justify-between rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-sm">
                    <span>Transport wallet</span><b className="tabular-nums text-emerald-700 dark:text-emerald-300">{fmt(info!.wallet.transportCents)}</b>
                  </div>
                )}
                {prepaidTotal === 0 && <div className="text-sm text-muted-foreground text-center py-4">No prepaid credit on any item.</div>}
              </>
            ) : (
              <>
                {(info?.cards ?? []).filter((c) => c.arrearsCents > 0).map((c) => (
                  <div key={c.serviceId} className="flex items-center justify-between rounded-lg bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-sm">
                    <span>{c.name}</span><b className="tabular-nums text-rose-700 dark:text-rose-300">{fmt(c.arrearsCents)}</b>
                  </div>
                ))}
                {info?.transport && info.transport.arrearsCents > 0 && (
                  <div className="flex items-center justify-between rounded-lg bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-sm">
                    <span>Transport (route)</span><b className="tabular-nums text-rose-700 dark:text-rose-300">{fmt(info.transport.arrearsCents)}</b>
                  </div>
                )}
                {arrearsTotal === 0 && <div className="text-sm text-muted-foreground text-center py-4">Nothing owed — fully settled. 🎉</div>}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ── fee report (KPI card click — today's register for that fee type) ── */}
      <Dialog open={!!reportSvc} onOpenChange={(o) => !o && setReportSvc(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">{reportSvc && (() => { const I = CAT_ICON[reportSvc.category] ?? Wallet; return <I className="size-4" /> })()} {reportSvc?.name} — today</DialogTitle>
            <DialogDescription>{reportRows?.length ?? 0} learners charged · collected {reportSvc ? fmt(reportSvc.today.collected) : ""}{reportSvc && reportSvc.today.owedCount > 0 ? ` · ${reportSvc.today.owedCount} owing` : ""}</DialogDescription>
          </DialogHeader>
          <div className="max-h-80 overflow-y-auto nice-scroll space-y-1.5">
            {!reportRows && <LoadingBlock label="Loading register…" />}
            {reportRows && !reportRows.length && <div className="text-sm text-muted-foreground text-center py-6">No charges for this fee type today.</div>}
            {reportRows?.map((r, i) => (
              <div key={i} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{r.student}</div>
                  <div className="text-[11px] text-muted-foreground">{r.studentCode}{r.classroom ? ` · ${r.classroom}` : ""} · {r.paymentType}</div>
                </div>
                <b className="text-sm tabular-nums shrink-0">{fmt(r.amountCents)}</b>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* ── print coupon (CI3 showCouponModal) ── */}
      <Dialog open={couponOpen} onOpenChange={setCouponOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Ticket className="size-4 text-emerald-600" /> Print coupon</DialogTitle>
            <DialogDescription>Printable slips for every learner charged a fee item on the date — cut along the dashed lines.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Fee item</Label>
              <Select value={couponSvc} onValueChange={setCouponSvc}>
                <SelectTrigger><SelectValue placeholder="Pick a fee item" /></SelectTrigger>
                <SelectContent>
                  {kpiServices.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}{s.chargeMode === "WEEKLY" ? " (weekly)" : ""}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Class filter</Label>
              <Select value={couponClass} onValueChange={setCouponClass}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All classes</SelectItem>
                  {(kpi?.settings.classrooms ?? []).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Date</Label>
              <DateField value={couponDate} max={todayStr()} onChange={(v) => setCouponDate(v ?? todayStr())} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCouponOpen(false)}>Cancel</Button>
            <Button className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white" onClick={printCoupon}><Printer className="size-4" /> Generate &amp; print</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── weekly expected/unpaid report (CI3 water_weekly_report, L2454–2501):
          WKLY KPI cards open the week's register — paid/unpaid counts, expected
          take and the unpaid roster, printable client-side ── */}
      <Dialog open={!!weeklySvc} onOpenChange={(o) => !o && setWeeklySvc(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">{weeklySvc && (() => { const I = CAT_ICON[weeklySvc.category] ?? Wallet; return <I className="size-4" /> })()} {weeklySvc?.name} — weekly report</DialogTitle>
            <DialogDescription>
              {weeklyData
                ? <>Week of {fmtDate(weeklyData.weekStart)} – {fmtDate(weeklyData.weekEnd)} · {weeklyData.paidCount} paid · {weeklyData.unpaidCount} unpaid{weeklyData.waivedCount ? ` · ${weeklyData.waivedCount} excused` : ""}</>
                : "Loading the week's expected vs paid register…"}
            </DialogDescription>
          </DialogHeader>
          {!weeklyData ? <LoadingBlock label="Loading weekly report…" /> : (
            <>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg border bg-card p-2.5 text-center">
                  <div className="text-[10px] uppercase font-semibold text-muted-foreground">Expected</div>
                  <div className="text-lg font-extrabold tabular-nums leading-tight">{weeklyData.expectedLearners}</div>
                  <div className="text-[10px] text-muted-foreground">{fmt(weeklyData.expectedTotal)} this week</div>
                </div>
                <div className="rounded-lg border bg-emerald-50 dark:bg-emerald-950/40 p-2.5 text-center">
                  <div className="text-[10px] uppercase font-semibold text-emerald-700 dark:text-emerald-300">Paid</div>
                  <div className="text-lg font-extrabold tabular-nums leading-tight text-emerald-700 dark:text-emerald-300">{weeklyData.paidCount}</div>
                  <div className="text-[10px] text-emerald-700/80 dark:text-emerald-400/80">{fmt(weeklyData.collectedTotal)} collected</div>
                </div>
                <div className="rounded-lg border bg-rose-50 dark:bg-rose-950/40 p-2.5 text-center">
                  <div className="text-[10px] uppercase font-semibold text-rose-700 dark:text-rose-300">Unpaid</div>
                  <div className="text-lg font-extrabold tabular-nums leading-tight text-rose-700 dark:text-rose-300">{weeklyData.unpaidCount}</div>
                  <div className="text-[10px] text-rose-700/80 dark:text-rose-400/80">{fmt(weeklyData.expectedTotal - weeklyData.collectedTotal)} outstanding</div>
                </div>
              </div>
              <div className="text-xs font-semibold flex items-center gap-1.5 pt-1">Unpaid roster — {weeklyData.unpaid.length} learner{weeklyData.unpaid.length === 1 ? "" : "s"}</div>
              <div className="max-h-72 overflow-y-auto nice-scroll space-y-1.5">
                {weeklyData.unpaid.length ? weeklyData.unpaid.map((u) => (
                  <div key={u.studentId} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{u.student}</div>
                      <div className="text-[11px] text-muted-foreground">{u.classroom ?? "—"} · rate {fmt(u.rateCents)}/wk</div>
                    </div>
                    {u.arrearsCents > 0 && <Badge variant="outline" className="text-[10px] shrink-0 text-rose-700 dark:text-rose-300 border-rose-400/50">arrears {fmt(u.arrearsCents, { compact: true })}</Badge>}
                  </div>
                )) : <div className="text-sm text-muted-foreground text-center py-6">Everyone expected this week has paid.</div>}
              </div>
            </>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setWeeklySvc(null)}>Close</Button>
            <Button className="gap-1.5" disabled={!weeklyData} onClick={printWeeklyReport}><Printer className="size-4" /> Print report</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── wallet top-up (CI3 L1113–1115): credit the prepaid or transport
          wallet at the counter — cash taken directly, the balance banks and day
          charges auto-deduct from it ── */}
      <Dialog open={topUpOpen} onOpenChange={(o) => { setTopUpOpen(o); if (!o) { setTopUpAmount(""); setTopUpNote(""); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Wallet className="size-4 text-emerald-600" /> Top up wallet</DialogTitle>
            <DialogDescription>
              Credit {info ? `${info.student.name}'s` : "the learner's"} wallet — the money banks as prepaid credit and that wallet's charges auto-deduct from it.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Wallet</Label>
              <Select value={topUpWallet} onValueChange={(v) => setTopUpWallet(v as "PREPAID" | "TRANSPORT")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="PREPAID">Prepaid — any daily service</SelectItem>
                  <SelectItem value="TRANSPORT">Transport — bus fare only</SelectItem>
                </SelectContent>
              </Select>
              {info && (
                <p className="text-[11px] text-muted-foreground">
                  Current {topUpWallet === "PREPAID" ? "prepaid" : "transport"} balance: {fmt(topUpWallet === "PREPAID" ? info.wallet.prepaidCents : info.wallet.transportCents)}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Amount ({CEDI})</Label>
              <Input type="number" step="0.5" min="0" inputMode="decimal" placeholder="e.g. 20.00" value={topUpAmount} onChange={(e) => setTopUpAmount(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Method</Label>
              <div className="h-9 rounded-md border bg-secondary/40 flex items-center gap-1.5 px-3 text-sm font-medium"><Banknote className="size-4 text-emerald-600" /> Cash at counter</div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Note — optional</Label>
              <Input value={topUpNote} onChange={(e) => setTopUpNote(e.target.value)} placeholder="e.g. Monday top-up from guardian" className="h-9" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTopUpOpen(false)}>Cancel</Button>
            <Button className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white" onClick={doTopUp} disabled={topUpBusy || !cent(topUpAmount)}>
              {topUpBusy ? "Topping up…" : <><Plus className="size-4" /> Top up{cent(topUpAmount) ? ` ${fmt(cent(topUpAmount))}` : ""}</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── void confirm (delete / edit a recent collection — CI3
          delete_transaction confirm modal parity) ── */}
      <Dialog open={!!voidConfirm} onOpenChange={(o) => !o && setVoidConfirm(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {voidConfirm?.mode === "edit"
                ? <><Pencil className="size-4 text-amber-600" /> Edit collection</>
                : <><Trash2 className="size-4 text-destructive" /> Delete collection</>}
            </DialogTitle>
            <DialogDescription>
              {voidConfirm?.mode === "edit"
                ? `${voidConfirm.payment.receiptNo} — ${fmt(voidConfirm.payment.amountCents)} (${PAYMENT_LABELS[voidConfirm.payment.method] ?? voidConfirm.payment.method}) will be voided, the charges return to arrears and the form reloads for ${fmtDate(voidConfirm.payment.paidAt.slice(0, 10))} so you can re-take it.`
                : `${voidConfirm?.payment.receiptNo} — ${voidConfirm ? fmt(voidConfirm.payment.amountCents) : ""} (${voidConfirm ? PAYMENT_LABELS[voidConfirm.payment.method] ?? voidConfirm.payment.method : ""}) will be voided: settled charges re-arm as arrears, per-item advances, wallet debits and invoice figures are reversed. The receipt stays on the audit trail.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label className="text-xs">Reason (audit trail)</Label>
            <Input value={voidConfirm?.reason ?? ""} onChange={(e) => setVoidConfirm((v) => (v ? { ...v, reason: e.target.value } : v))}
              placeholder={voidConfirm?.mode === "edit" ? "e.g. wrong amount keyed" : "e.g. duplicate collection"} className="h-9" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setVoidConfirm(null)} disabled={voidBusy}>Cancel</Button>
            <Button variant={voidConfirm?.mode === "edit" ? "default" : "destructive"} className="gap-1.5" onClick={doVoid} disabled={voidBusy}>
              {voidBusy ? "Reversing…" : voidConfirm?.mode === "edit" ? <><Pencil className="size-4" /> Void &amp; re-take</> : <><Trash2 className="size-4" /> Void payment</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ReceiptDialog receipt={receipt} onOpenChange={(o) => !o && setReceipt(null)} />
    </div>
  );
}
