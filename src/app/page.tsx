"use client";
import { useEffect, useSyncExternalStore } from "react";
import { useStore } from "@/lib/store";
import { LANDING_MODULE, DEEPLINK_MODULES } from "@/lib/rbac";
import { Landing } from "@/components/landing";
import { Login } from "@/components/login";
import { AppShell } from "@/components/app-shell";
import { BrandWord } from "@/components/brand";
import { Loader2 } from "lucide-react";
import { apiGet } from "@/lib/api";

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
