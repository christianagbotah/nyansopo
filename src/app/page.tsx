"use client";
import { useEffect, useSyncExternalStore } from "react";
import { useStore } from "@/lib/store";
import { LANDING_MODULE } from "@/lib/rbac";
import { Landing } from "@/components/landing";
import { Login } from "@/components/login";
import { AppShell } from "@/components/app-shell";
import { BrandWord } from "@/components/brand";
import { Loader2 } from "lucide-react";
import { apiGet } from "@/lib/api";

// every module a signed-in session can deep-link to (?module=…) — the app-shell
// guard still resets out-of-scope modules for the role, so this is safe
const subscribeNoop = () => () => {};

const DEEPLINK_MODULES = [
  "dashboard", "students", "admissions", "fees", "attendance", "gradebook",
  "reports", "results", "exams", "branches", "ai", "association", "settings", "daily", "transport",
  "payroll", "inventory", "finance", "classes", "library", "rbac", "cashier",
  "conductor", "staffhub", "portal", "campus", "sms", "accounts", "messages",
  // wave 61 — deep links now cover every module page in the index
  "siren", "office", "waec", "staffcpd", "emis", "health", "clubs", "discipline",
  "staffduty", "frontoffice", "certificates", "audit", "sync", "website", "curriculum",
  "momo", "budget", "boarding", "counsel",
];

export default function Home() {
  const { session, screen, setSchools, setScreen, setModule } = useStore();
  // hydration gate: zustand persist rehydrates from localStorage synchronously
  // at store creation, so the first CLIENT render already holds a persisted
  // session while the server rendered the landing — React then sees two
  // different trees and logs a hydration mismatch on every signed-in reload.
  // Render one stable boot screen for the server AND the first client paint,
  // then swap in the real tree after mount (no mismatch, no landing flash).
  // useSyncExternalStore: server snapshot false, client snapshot true — the
  // lint-clean way to know "we're past hydration" (no setState-in-effect).
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);

  // If a persisted session exists, re-hydrate school scope + deep link (?module=…&tab=…&class=…)
  useEffect(() => {
    if (!session) return;
    const params = new URLSearchParams(window.location.search);
    const deep = params.get("module");
    const tab = params.get("tab");
    const cls = params.get("class");
    apiGet<any>("/api/context")
      .then((ctx) => {
        setSchools(ctx.schools);
        const role = ctx.user.role;
        if (role.startsWith("ASSOCIATION_")) setModule("association");
        // land on this role's portal (RBAC landing map) unless a valid deep link
        // was requested — the app-shell guard still resets out-of-scope modules
        else if (!(deep && DEEPLINK_MODULES.includes(deep)))
          setModule(((useStore.getState().session?.landingModule as string) ?? LANDING_MODULE[role] ?? "dashboard") as any);
      })
      .catch(() => {
        // session stale — sign out
        useStore.getState().logout();
        setScreen("landing");
      });
    if (deep && DEEPLINK_MODULES.includes(deep)) {
      setModule(deep as any, (tab || cls) ? { tab: tab ?? undefined, classroomId: cls ?? undefined } : undefined);
    }
  }, [session?.id]);

  if (!mounted) {
    // identical on server + first client paint (no browser reads) — the boot
    // frame between SSR and the hydrated tree, kept brand-stable on purpose
    return (
      <div className="min-h-dvh grid place-items-center bg-background" role="status" aria-label="Loading Nyansapo">
        <div className="flex flex-col items-center gap-4">
          <BrandWord />
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            <span>Opening your school&rsquo;s workspace…</span>
          </div>
        </div>
      </div>
    );
  }
  if (session) return <AppShell />;
  if (screen === "login") return <Login />;
  return <Landing />;
}
