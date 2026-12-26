"use client";
import { useEffect, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { useStore } from "@/lib/store";
import { LANDING_MODULE, DEEPLINK_MODULES } from "@/lib/rbac";
import { Landing } from "@/components/landing";
import { BrandWord } from "@/components/brand";
import { Loader2 } from "lucide-react";
import { apiGet } from "@/lib/api";

/* wave 145 — the SPA hub compiles each surface on demand. AppShell (68
 * modules) and the OperatorPortal only ever render client-side (behind the
 * hydration gate below), so they are dynamic chunks: a visitor's first
 * paint compiles just the landing graph, a signed-in school user pulls the
 * app-shell chunk, the operator pulls the portal chunk. This also keeps
 * the dev-server compile peak an order of magnitude smaller (the single
 * static entry OOM-killed the box at ~3.1GB). */
const Login = dynamic(() => import("@/components/login").then((m) => m.Login), { ssr: false });
const AppShell = dynamic(() => import("@/components/app-shell").then((m) => m.AppShell), {
  ssr: false,
  loading: () => <BootFrame label="Opening your school's workspace…" />,
});
const OperatorPortal = dynamic(() => import("@/components/operator/portal").then((m) => m.OperatorPortal), {
  ssr: false,
  loading: () => <BootFrame label="Opening the operator console…" />,
});

function BootFrame({ label }: { label: string }) {
  return (
    <div className="min-h-dvh grid place-items-center bg-background" role="status" aria-label={label}>
      <div className="flex flex-col items-center gap-4">
        <BrandWord />
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          <span>{label}</span>
        </div>
      </div>
    </div>
  );
}

const subscribeNoop = () => () => {};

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
        // wave 111 — the school's package scope drives module gating in the shell
        useStore.getState().setPlan(ctx.plan ? { modules: ctx.plan.modules, name: ctx.plan.name, status: ctx.plan.status } : null);
        const role = ctx.user.role;
        // wave 146 — a school admin whose school hasn't finished the
        // post-signup configuration lands in the Setup wizard, not the full
        // admin dashboard; the shell also locks the sidebar to Setup & Import
        // until the wizard completes (or is skipped). Deep links wait too.
        const needSetup =
          ["GROUP_OWNER", "SUPER_ADMIN", "SCHOOL_ADMIN"].includes(role) &&
          ctx.schools?.[0]?.onboarded === false;
        if (needSetup) setModule("setup");
        else if (role.startsWith("ASSOCIATION_")) setModule("association");
        // wave 145 — the platform operator lands in their own portal (tenants,
        // subscriptions, the money ledger) instead of a school shell they do
        // not belong to; only a valid school deep link switches them into the
        // full workspace view.
        else if (role === "SYSTEM_ADMIN") {
          if (deep && DEEPLINK_MODULES.includes(deep)) {
            useStore.getState().setOperatorView("workspace");
            setModule(deep as any, (tab || cls) ? { tab: tab ?? undefined, classroomId: cls ?? undefined } : undefined);
          } else {
            useStore.getState().setOperatorView("portal");
          }
        }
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

  // wave 92 · tenant subdomains skip the marketing landing: a visitor on
  // adomschool-nyansapo.lightworldtech.com came for their school's sign-in
  // door, not the platform's sales page — resolve the host and jump straight
  // to the (school-branded) login screen. The Lightworld platform console
  // host (nyansapoadmin.lightworldtech.com) gets the same treatment: the
  // super-admin front door IS the login page, never the client landing.
  useEffect(() => {
    if (session) return;
    let alive = true;
    apiGet<{ school: unknown | null; platform?: boolean }>("/api/public/tenant")
      .then((r) => { if (alive && (r.school || r.platform)) setScreen("login"); })
      .catch(() => null);
    return () => { alive = false; };
  }, [session?.id]);

  if (!mounted) {
    // identical on server + first client paint (no browser reads) — the boot
    // frame between SSR and the hydrated tree, kept brand-stable on purpose
    return <BootFrame label="Opening your school's workspace…" />;
  }
  if (session) {
    // wave 145 — SYSTEM_ADMIN gets the dedicated operator portal unless they
    // explicitly opened the school workspace (deep link or the portal's own
    // "open workspace" affordance); everyone else gets the app shell.
    const operatorView = useStore.getState().operatorView;
    if (session.role === "SYSTEM_ADMIN" && operatorView !== "workspace") return <OperatorPortal />;
    return <AppShell />;
  }
  if (screen === "login") return <Login />;
  return <Landing />;
}
