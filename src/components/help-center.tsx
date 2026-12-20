"use client";
// ─────────────────────────────────────────────────────────────────────────
// HELP CENTER (wave 123 · screenshots wave 124) — the in-app knowledge base drawer
//
// Opens from the topbar "?" button, F1 anywhere, or the command palette.
// The list is grouped by section, led by "For your role" (audience-tagged
// guides) and "On this page" (guides for the module the user is in).
// Articles read as numbered task guides naming the real buttons and tabs,
// and every article that describes a screen deep-links to it — "Open Fees"
// jumps straight there and closes the drawer. Each guide also shows a REAL
// screenshot of that exact screen (wave 124), captured live at 1440×900 and
// stored under /help/<module>[-<tab>].png — tap it to enlarge. No manual
// memoization: React Compiler owns it (the dataset is 30-odd static articles).
// ─────────────────────────────────────────────────────────────────────────
import { useEffect, useState } from "react";
import {
  Sheet, SheetContent, SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog, DialogContent, DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useStore, type ModuleId } from "@/lib/store";
import { MODULE_LABELS } from "@/lib/page-index";
import {
  HELP_ARTICLES, HELP_BY_SECTION, HELP_AUDIENCE_LABELS, helpShotPath,
  type HelpArticle, type HelpAudience,
} from "@/lib/help-content";
import {
  CircleHelp, Search, ArrowLeft, ArrowUpRight, Lightbulb, Rocket, Users, Banknote,
  HandCoins, ListChecks, ClipboardPen, CalendarRange, UsersRound, MessageSquareText,
  School, DatabaseBackup, X, LifeBuoy, Camera, Maximize2, Smartphone,
} from "lucide-react";

const SECTION_ICON: Record<string, any> = {
  start: Rocket, learners: Users, money: Banknote, daily: HandCoins,
  attendance: ListChecks, exams: ClipboardPen, term: CalendarRange,
  staff: UsersRound, comms: MessageSquareText, campus: School, data: DatabaseBackup,
  portals: Smartphone,
};

/** session role → the audience tags that count as "for your role".
 *  ASSOCIATION_* roles stay unmapped on purpose: they default to the
 *  Everyone-only view (their portal is a network console, not a school desk). */
const AUDIENCE_OF_ROLE: Record<string, HelpAudience[]> = {
  SCHOOL_ADMIN: ["Head"], SUPER_ADMIN: ["Head"], GROUP_OWNER: ["Head", "Proprietor"], SYSTEM_ADMIN: ["Head"],
  ACCOUNTANT: ["Accounts"], CASHIER: ["Cashier"],
  TEACHER: ["Teacher"], NON_TEACHING: ["Teacher"],
  LIBRARIAN: ["Library"], BUS_CONDUCTOR: ["Transport"],
  PARENT: ["Parent"], STUDENT: ["Student"],
};

const haystack = (a: HelpArticle) =>
  `${a.title} ${a.summary} ${a.section} ${a.audience.join(" ")} ${a.steps.join(" ")} ${(a.tips ?? []).join(" ")}`.toLowerCase();

/* module-level rows so React Compiler can keep them stable */
function ArticleRow({ a, lead, onOpen }: { a: HelpArticle; lead?: boolean; onOpen: (a: HelpArticle) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(a)}
      className={cn(
        "group w-full text-left rounded-lg border border-border/60 bg-background px-3 py-2.5 min-h-11",
        "hover:border-primary/40 hover:bg-secondary/50 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
      )}
      aria-label={`Guide: ${a.title}`}
    >
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium leading-tight flex-1 text-foreground">
          {a.title}
          {lead && a.audience.filter((t) => t !== "Everyone").map((t) => (
            <Badge key={t} variant="outline" className="ml-2 align-middle px-1.5 py-0 text-[10px] font-normal text-muted-foreground">
              {HELP_AUDIENCE_LABELS[t]}
            </Badge>
          ))}
        </span>
        <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground/50 group-hover:text-primary transition-colors" />
      </div>
      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{a.summary}</p>
    </button>
  );
}

function SectionGroup({
  id, label, articles, lead, onOpen,
}: {
  id: string; label: string; articles: HelpArticle[]; lead?: boolean; onOpen: (a: HelpArticle) => void;
}) {
  const Icon = SECTION_ICON[id] ?? CircleHelp;
  if (articles.length === 0) return null;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 px-0.5">
        <Icon className="size-3.5 text-primary" />
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</h3>
        <span className="text-[10px] text-muted-foreground/70">{articles.length}</span>
      </div>
      <div className="grid gap-1.5">
        {articles.map((a) => <ArticleRow key={a.id} a={a} lead={lead} onOpen={onOpen} />)}
      </div>
    </div>
  );
}

export function HelpCenter({
  open, onOpenChange, onNavigate, currentModule,
}: {
  open: boolean;
  onOpenChange: React.Dispatch<React.SetStateAction<boolean>>;
  onNavigate: (m: ModuleId, tab?: string) => void;
  currentModule: ModuleId;
}) {
  const { session } = useStore();
  const [query, setQuery] = useState("");
  const [article, setArticle] = useState<HelpArticle | null>(null);
  const [zoom, setZoom] = useState(false);

  // leaving the reader resets the search when the drawer closes
  const handleOpenChange = (o: boolean) => onOpenChange(o);
  // any close path (X, Esc, overlay, deep-link navigation) resets the reader.
  // Adjust-during-render (the React "reset state on prop change" pattern):
  // an effect would be a cascading setState.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (!open) { setQuery(""); setArticle(null); setZoom(false); }
  }
  // Esc from the reader returns to the list first; the Sheet (Radix) handles
  // Esc→close on the list, and the screenshot lightbox (a nested Radix dialog,
  // topmost dismissable layer) closes first while zoomed. Radix listens on
  // document CAPTURE and its content mounts before this effect runs, so this
  // handler lives on window capture — one hop earlier in the capture path —
  // to reach Esc before Radix's layer does.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !zoom && article) {
        e.stopPropagation(); e.preventDefault(); setArticle(null);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, article, zoom]);

  const myAudiences = new Set<HelpAudience>(["Everyone"]);
  for (const t of AUDIENCE_OF_ROLE[session?.role ?? ""] ?? []) myAudiences.add(t);

  const q = query.trim().toLowerCase();
  const matches = (a: HelpArticle) => !q || haystack(a).includes(q);

  const allMatches = HELP_ARTICLES.filter(matches);
  const forYou = allMatches.filter((a) =>
    a.audience.some((t) => t !== "Everyone" && myAudiences.has(t)),
  ).slice(0, 6);
  const onThisPage = allMatches.filter((a) => a.module === currentModule);
  const resultCount = allMatches.length;

  const openArticle = (a: HelpArticle) => { setArticle(a); setQuery(""); setZoom(false); };
  const moduleLabel = MODULE_LABELS[currentModule] ?? currentModule;
  const roleTag = session?.role ? (AUDIENCE_OF_ROLE[session.role] ?? []) : [];
  // wave 124 — the real screenshot for the guide being read (derived path)
  const shot = article?.module ? helpShotPath(article.module, article.tab) : null;
  const shotAlt = article
    ? `${article.title} — screenshot of the ${article.module ? MODULE_LABELS[article.module] ?? article.module : "app"}${article.tab ? ` — ${article.tab.replace(/-/g, " ")} tab` : ""}`
    : "";
  const shotCaption = article?.module
    ? `${MODULE_LABELS[article.module] ?? article.module}${article.tab ? ` — ${article.tab.replace(/-/g, " ")} tab` : ""}`
    : "";

  return (
    <>
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:w-1/2 sm:min-w-[32rem] sm:max-w-none p-0 flex flex-col gap-0"
        aria-describedby={undefined}
      >
        {/* header */}
        <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-border/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="grid place-items-center size-9 rounded-lg bg-primary/10 text-primary shrink-0">
              {article ? <CircleHelp className="size-5" /> : <LifeBuoy className="size-5" />}
            </div>
            <div className="min-w-0 flex-1">
              <SheetTitle className="text-base font-bold leading-none">
                {article ? "Guide" : "Help & guides"}
              </SheetTitle>
              <p className="text-xs text-muted-foreground mt-1 truncate">
                {article ? article.title : `${HELP_ARTICLES.length} task guides for every corner of Nyansapo`}
              </p>
            </div>
            <Button
              size="sm" variant="ghost" className="size-9 p-0 self-start"
              onClick={() => handleOpenChange(false)}
              aria-label="Close help"
            >
              <X className="size-4" />
            </Button>
          </div>

          {/* search (list view only) */}
          {!article && (
            <div className="relative mt-3">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
              <Input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="How do I…? (e.g. receipt, promotion, MoMo)"
                className="pl-9 pr-8 h-11 text-sm bg-background"
                aria-label="Search guides"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 grid place-items-center size-7 rounded-md text-muted-foreground hover:bg-secondary"
                  aria-label="Clear search"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* body */}
        {article ? (
          /* ── reader ── */
          <div className="flex-1 overflow-y-auto nice-scroll">
            <div className="p-4 sm:p-5 space-y-4">
              <Button
                size="sm" variant="ghost" className="-ml-2 gap-1.5 text-muted-foreground"
                onClick={() => setArticle(null)}
              >
                <ArrowLeft className="size-4" /> All guides
              </Button>

              <div>
                <h2 className="text-lg font-bold leading-snug">{article.title}</h2>
                <p className="text-sm text-muted-foreground mt-1.5">{article.summary}</p>
                <div className="flex flex-wrap items-center gap-1.5 mt-3">
                  <Badge variant="outline" className="text-[10px] text-muted-foreground">{article.minutes} min read</Badge>
                  {article.audience.map((t) => (
                    <Badge key={t} variant="outline" className="text-[10px] text-muted-foreground font-normal">
                      {HELP_AUDIENCE_LABELS[t]}
                    </Badge>
                  ))}
                </div>
              </div>

              {shot && (
                <figure className="group relative overflow-hidden rounded-lg border border-border/70 bg-secondary/30">
                  <button
                    type="button"
                    onClick={() => setZoom(true)}
                    className="block w-full cursor-zoom-in outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                    aria-label="Enlarge the screenshot"
                  >
                    <img
                      src={shot}
                      alt={shotAlt}
                      width={1440}
                      height={900}
                      loading="lazy"
                      className="w-full aspect-[16/10] object-cover object-top"
                    />
                  </button>
                  <figcaption className="flex items-center justify-between gap-2 px-3 py-2 border-t border-border/60 bg-background/70">
                    <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground min-w-0">
                      <Camera className="size-3 shrink-0" aria-hidden />
                      <span className="truncate">Real screen · {shotCaption}</span>
                    </span>
                    <span className="flex items-center gap-1 text-[11px] font-medium text-primary shrink-0">
                      <Maximize2 className="size-3" aria-hidden /> Enlarge
                    </span>
                  </figcaption>
                </figure>
              )}

              {article.module && (
                <Button
                  size="sm"
                  className="gap-1.5 w-full"
                  onClick={() => onNavigate(article.module!, article.tab)}
                >
                  <ArrowUpRight className="size-4" />
                  Open {MODULE_LABELS[article.module] ?? article.module}{article.tab ? ` — ${article.tab.replace(/-/g, " ")}` : ""}
                </Button>
              )}

              <ol className="space-y-3">
                {article.steps.map((s, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="grid place-items-center size-6 rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0 mt-0.5" aria-hidden>
                      {i + 1}
                    </span>
                    <p className="text-sm leading-relaxed text-foreground/90">{s}</p>
                  </li>
                ))}
              </ol>

              {article.tips && article.tips.length > 0 && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3.5 space-y-1.5">
                  {article.tips.map((t, i) => (
                    <div key={i} className="flex gap-2 text-sm text-foreground/90">
                      <Lightbulb className="size-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden />
                      <span className="leading-relaxed">{t}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ── list ── */
          <div className="flex-1 overflow-y-auto nice-scroll" role="region" aria-label="Guides list">
            <div className="p-3 sm:p-4 space-y-5">
              {q && (
                <p className="text-xs text-muted-foreground px-1" role="status">
                  {resultCount} guide{resultCount === 1 ? "" : "s"} match “{query.trim()}”
                </p>
              )}
              {!q && onThisPage.length > 0 && (
                <SectionGroup id="start" label={`On this page · ${moduleLabel}`} articles={onThisPage} onOpen={openArticle} />
              )}
              {!q && forYou.length > 0 && roleTag.length > 0 && (
                <SectionGroup id="start" label={`For your role · ${roleTag.map((t) => HELP_AUDIENCE_LABELS[t]).join(", ")}`} articles={forYou} lead onOpen={openArticle} />
              )}
              {HELP_BY_SECTION.map((s) => (
                <SectionGroup key={s.id} id={s.id} label={s.label} articles={s.articles.filter(matches)} onOpen={openArticle} />
              ))}
              {resultCount === 0 && (
                <div className="text-center py-10 px-4">
                  <CircleHelp className="size-8 text-muted-foreground/40 mx-auto" />
                  <p className="text-sm font-medium mt-3">No guide matches “{query.trim()}”</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Try a different word — or ask the AI Assistant in the top bar; it answers with your school's own data.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-border/70 shrink-0 flex items-center justify-between gap-2">
          <p className="text-[11px] text-muted-foreground">
            {article ? "Esc returns to the list" : "Press F1 anywhere to reopen this"}
          </p>
          <button
            type="button"
            onClick={() => onNavigate("ai")}
            className="text-[11px] font-medium text-primary hover:underline"
          >
            Ask the AI Assistant →
          </button>
        </div>
      </SheetContent>
    </Sheet>

    {/* wave 124 — lightbox: the guide's real screenshot, enlarged */}
    {article && shot && (
      <Dialog open={zoom} onOpenChange={setZoom}>
        <DialogContent
          className="sm:max-w-5xl gap-0 p-0 overflow-hidden"
          aria-describedby={undefined}
        >
          <DialogTitle className="sr-only">{article.title} — enlarged screenshot</DialogTitle>
          <img
            src={shot}
            alt={shotAlt}
            width={1440}
            height={900}
            className="max-h-[78vh] w-full object-contain bg-secondary/40"
          />
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-t border-border/70 bg-background">
            <p className="text-xs text-muted-foreground truncate">
              {article.title} · {shotCaption}
            </p>
            <p className="text-[11px] text-muted-foreground/70 shrink-0">Esc closes</p>
          </div>
        </DialogContent>
      </Dialog>
    )}
    </>
  );
}
