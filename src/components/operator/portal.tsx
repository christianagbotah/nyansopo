"use client";
/* ── Wave 145 · The Operator Portal ───────────────────────────────────────
 * The platform operator's dedicated console — the front door for the
 * Lightworld team (nyansapoadmin.lightworldtech.com → username `lightworld`).
 * A SYSTEM_ADMIN's working surface is not a school: it is every tenant,
 * every subscription and every cedi of platform revenue. So they get their
 * own shell — its own navigation, its own workflows — with an escape hatch
 * into the full school workspace (support / demo inspection).
 *
 *   Overview     Dashboard — KPIs, trial watchlist, activity
 *   Clients      All Clients · Provision New
 *   Finance      Platform Ledger · Packages
 *   Platform     Provider Settings
 *   Account      Profile & Security
 * ──────────────────────────────────────────────────────────────────────── */
import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useStore } from "@/lib/store";
import { toast } from "@/hooks/use-toast";
import { KenteStrip, LogoMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  Building2, ChevronsUpDown, CircleUser, KeyRound, Landmark, LayoutDashboard,
  LogOut, Menu, Package, UserCog, UserPlus, ExternalLink,
} from "lucide-react";
import { useOperatorData, initials, type OperatorData } from "./data";
import { OperatorDashboard } from "./dashboard";
import { ClientsDirectory, ClientDetail } from "./clients";
import { ProvisionClient } from "./provision";
import { PlatformLedger } from "./ledger";
import { Packages } from "./plans";
import { OperatorProfile } from "./profile";

// the provider-settings module is a large form surface rarely opened — load
// it on demand so the portal chunk stays lean
const ProviderSettings = dynamic(() => import("@/components/modules/provider-settings").then((m) => m.ProviderSettings), { ssr: false });

export type OperatorView =
  | { kind: "dashboard" }
  | { kind: "clients" }
  | { kind: "client"; tenantId: string }
  | { kind: "provision" }
  | { kind: "ledger" }
  | { kind: "plans" }
  | { kind: "providers" }
  | { kind: "profile" };

type NavEntry = {
  id: OperatorView["kind"];
  label: string;
  icon: typeof LayoutDashboard;
  view: OperatorView;
  badge?: number;
};
type NavSection = { section: string; items: NavEntry[] };

/** The menu — one grouped list, the operator's whole surface. */
function buildNav(data: OperatorData | null): NavSection[] {
  const trialWatch = data?.summary.trialEnded ?? 0;
  const openInvoices = data?.fin.outstandingInvoices ?? 0;
  return [
    {
      section: "Overview",
      items: [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard, view: { kind: "dashboard" } }],
    },
    {
      section: "Clients",
      items: [
        { id: "clients", label: "All Clients", icon: Building2, view: { kind: "clients" }, badge: data?.summary.schools },
        { id: "provision", label: "Provision New", icon: UserPlus, view: { kind: "provision" } },
      ],
    },
    {
      section: "Finance",
      items: [
        { id: "ledger", label: "Platform Ledger", icon: Landmark, view: { kind: "ledger" }, badge: openInvoices || undefined },
        { id: "plans", label: "Packages", icon: Package, view: { kind: "plans" } },
      ],
    },
    {
      section: "Platform",
      items: [{ id: "providers", label: "Provider Settings", icon: KeyRound, view: { kind: "providers" } }],
    },
    {
      section: "Account",
      items: [{ id: "profile", label: "Profile & Security", icon: CircleUser, view: { kind: "profile" } }],
    },
  ];
}

const VIEW_TITLES: Record<OperatorView["kind"], { title: string; sub: string }> = {
  dashboard: { title: "Platform Dashboard", sub: "Every tenant, subscription and cedi — at a glance." },
  clients: { title: "All Clients", sub: "Every school on the platform — search, filter and open a client." },
  client: { title: "Client Workspace", sub: "One school, deeply known — subscription, billing and access." },
  provision: { title: "Provision New Client", sub: "Set a school up by hand — database, plan and credentials." },
  ledger: { title: "Platform Ledger", sub: "Invoices, settlements and the money trail." },
  plans: { title: "Packages", sub: "The catalogue schools choose from." },
  providers: { title: "Provider Settings", sub: "Payment, SMS and domain API keys." },
  profile: { title: "Profile & Security", sub: "Your operator account — details and password." },
};

export function OperatorPortal() {
  const session = useStore((s) => s.session);
  const logout = useStore((s) => s.logout);
  const setOperatorView = useStore((s) => s.setOperatorView);
  const { data, error, refresh } = useOperatorData();
  const [view, setView] = useState<OperatorView>({ kind: "dashboard" });
  const [drawerOpen, setDrawerOpen] = useState(false);

  const nav = useMemo(() => buildNav(data), [data]);
  const activeKind = view.kind;
  const title = VIEW_TITLES[activeKind];

  const go = (v: OperatorView) => { setView(v); setDrawerOpen(false); };

  const signOut = () => {
    logout();
    toast({ title: "Signed out", description: "Medaase — the console is locked." });
  };

  const openWorkspace = () => {
    setOperatorView("workspace");
    toast({ title: "School workspace", description: "Opened the full school console — use the portal button in the header to come back." });
  };

  const navList = (
    <nav aria-label="Operator console" className="flex flex-col gap-5 py-4">
      {nav.map((section) => (
        <div key={section.section}>
          <div className="px-4 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/50">{section.section}</div>
          <div className="space-y-0.5 px-2">
            {section.items.map((item) => {
              const active = item.id === activeKind || (item.id === "clients" && activeKind === "client");
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => go(item.view)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors min-h-9",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                  )}
                >
                  <item.icon className="size-4.5 shrink-0" aria-hidden />
                  <span className="truncate">{item.label}</span>
                  {item.badge ? (
                    <span className="ml-auto rounded-full bg-primary/15 text-primary text-[11px] font-semibold px-2 py-0.5 tabular-nums">{item.badge}</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* ── header ── */}
      <header className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b border-border">
        <div className="h-[61px] px-4 sm:px-5 flex items-center gap-3">
          {/* mobile drawer */}
          <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
            <SheetTrigger asChild>
              <button type="button" className="lg:hidden grid place-items-center size-9 rounded-lg hover:bg-secondary" aria-label="Open navigation">
                <Menu className="size-5" />
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0 bg-sidebar text-sidebar-foreground">
              <SheetTitle className="sr-only">Operator console navigation</SheetTitle>
              <div className="p-4 flex items-center gap-2.5 border-b border-sidebar-border">
                <LogoMark size={28} />
                <div>
                  <div className="font-bold leading-none text-sidebar-foreground">Lightworld</div>
                  <div className="text-[10px] uppercase tracking-widest text-sidebar-foreground/60 mt-1">Operator Console</div>
                </div>
              </div>
              <div className="overflow-y-auto nice-scroll">{navList}</div>
            </SheetContent>
          </Sheet>

          <div className="flex items-center gap-2.5 min-w-0">
            <span className="hidden lg:grid place-items-center size-9 rounded-xl bg-primary text-primary-foreground shadow-sm">
              <LogoMark size={22} />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold leading-tight truncate">Lightworld Operator Console</div>
              <div className="text-[11px] text-muted-foreground truncate hidden sm:block">{title.title} — {title.sub}</div>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5 hidden md:inline-flex" onClick={openWorkspace}>
              <ExternalLink className="size-3.5" /> School workspace
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5 md:hidden" onClick={openWorkspace} aria-label="Open school workspace">
              <ExternalLink className="size-4" />
            </Button>
            {/* user */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 rounded-full pl-1 pr-2 py-1 hover:bg-secondary/70 transition-colors" aria-label="Account menu">
                  <Avatar className="size-9">
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">{initials(session?.fullName ?? "?")}</AvatarFallback>
                  </Avatar>
                  <ChevronsUpDown className="size-3.5 text-muted-foreground hidden sm:block" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>
                  <div className="font-semibold">{session?.fullName}</div>
                  <div className="text-xs text-muted-foreground font-normal">Platform Operator</div>
                  <div className="text-xs text-muted-foreground font-normal truncate">{session?.email}</div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => go({ kind: "profile" })}>
                  <UserCog className="size-4" /> Profile &amp; security
                </DropdownMenuItem>
                <DropdownMenuItem onClick={openWorkspace}>
                  <ExternalLink className="size-4" /> Open school workspace
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={signOut}>
                  <LogOut className="size-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <KenteStrip />
      </header>

      {/* ── body: sidebar + view ── */}
      <div className="flex-1 flex min-h-0">
        <aside className="hidden lg:flex flex-col w-64 shrink-0 bg-sidebar text-sidebar-foreground border-r border-sidebar-border sticky top-[64px] self-start h-[calc(100vh-64px)]">
          <div className="p-3 flex items-center gap-2.5 border-b border-sidebar-border">
            <LogoMark size={30} />
            <div className="min-w-0">
              <div className="font-bold leading-none text-sidebar-foreground">Lightworld</div>
              <div className="text-[10px] uppercase tracking-widest text-sidebar-foreground/60 mt-1">Operator Console</div>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto nice-scroll">{navList}</div>
          <div className="p-3 border-t border-sidebar-border">
            <button
              type="button"
              onClick={openWorkspace}
              className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground transition-colors min-h-9"
            >
              <ExternalLink className="size-4.5 shrink-0" aria-hidden />
              School workspace
            </button>
            <div className="mt-2 px-3 text-[11px] text-sidebar-foreground/50 leading-relaxed">
              Nyansapo · the platform console
            </div>
          </div>
        </aside>

        <main id="main-content" className="flex-1 min-w-0 p-4 sm:p-6">
          {view.kind === "dashboard" && <OperatorDashboard data={data} error={error} refresh={refresh} onOpenClient={(id) => go({ kind: "client", tenantId: id })} onGoLedger={() => go({ kind: "ledger" })} onGoClients={() => go({ kind: "clients" })} />}
          {view.kind === "clients" && <ClientsDirectory data={data} error={error} refresh={refresh} onOpenClient={(id) => go({ kind: "client", tenantId: id })} onProvision={() => go({ kind: "provision" })} />}
          {view.kind === "client" && <ClientDetail tenantId={view.tenantId} data={data} refresh={refresh} onBack={() => go({ kind: "clients" })} onProvision={() => go({ kind: "provision" })} />}
          {view.kind === "provision" && <ProvisionClient plans={data?.plans ?? []} onDone={() => { refresh(); }} onOpenClient={(id) => go({ kind: "client", tenantId: id })} />}
          {view.kind === "ledger" && <PlatformLedger data={data} error={error} refresh={refresh} onOpenClient={(id) => go({ kind: "client", tenantId: id })} />}
          {view.kind === "plans" && <Packages data={data} error={error} onProvision={() => go({ kind: "provision" })} refresh={refresh} />}
          {view.kind === "providers" && <ProviderSettings />}
          {view.kind === "profile" && <OperatorProfile />}
        </main>
      </div>

      {/* sticky-footer rule: content shorter than a screen still meets a grounded footer */}
      <footer className="mt-auto border-t border-border bg-background">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Nyansapo Platform Console</span>
          <span>Lightworld Technologies · operator access only</span>
          <span className="ml-auto">{data ? `${data.summary.schools} schools · ${data.summary.users} platform users` : ""}</span>
        </div>
      </footer>
    </div>
  );
}
