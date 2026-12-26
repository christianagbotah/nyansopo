"use client";
import { useEffect, useState } from "react";
import { motion, MotionConfig, useReducedMotion, type Variants } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BrandWord, KenteStrip, LogoMark } from "@/components/brand";
import { useStore, ROLE_LABELS, ModuleId } from "@/lib/store";
import { DEEPLINK_MODULES } from "@/lib/rbac";
import { apiGet, apiPost } from "@/lib/api";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, CreditCard, KeyRound, Landmark, Layers, Loader2, LogIn, ShieldCheck, Timer, Users } from "lucide-react";

// grouped one-click demo accounts — every portal in the ecosystem
// (rendered only when the deployment opts into demo mode)
const QUICK_GROUPS: { group: string; accounts: { email: string; who: string }[] }[] = [
  {
    group: "Administration (Levels 1–2)",
    accounts: [
      { email: "super@nyansapo.gh", who: "Super Admin · Level 1 — users, roles & permissions" },
      { email: "head@nyansapo.gh", who: "Administrator · Level 2 — Head of School" },
      { email: "proprietor@nyansapo.gh", who: "Proprietor — 3-branch group" },
    ],
  },
  {
    group: "Finance (Levels 3–4)",
    accounts: [
      { email: "bursar@nyansapo.gh", who: "Accountant · Level 3 — Bursar" },
      { email: "cashier@nyansapo.gh", who: "Cashier · Level 4 — collections" },
    ],
  },
  {
    group: "Operations & Staff",
    accounts: [
      { email: "conductor@nyansapo.gh", who: "Bus Conductor · Level 5 — transport" },
      { email: "librarian@nyansapo.gh", who: "Librarian — library portal" },
      { email: "teacher@nyansapo.gh", who: "Teacher — classroom toolchain" },
      { email: "staff@nyansapo.gh", who: "Non-Teaching Staff — self-service" },
    ],
  },
  {
    group: "Community",
    accounts: [
      { email: "parent@nyansapo.gh", who: "Parent — children, fees & reports" },
      { email: "student@nyansapo.gh", who: "Learner — my classes & results" },
    ],
  },
  {
    group: "Association Network",
    accounts: [
      { email: "zone.adenta@nyansapo.gh", who: "Zonal Rep · Adenta" },
      { email: "national@nyansapo.gh", who: "National · GNACOPS" },
    ],
  },
];

// Demo affordances (prefilled credentials, one-click portal buttons, password
// hint, seeded-data callout) ship only when the deployment opts in via
// NEXT_PUBLIC_DEMO_MODE=1 — a production VPS with real schools must present a
// clean credential form, never working logins on the sign-in screen.
const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "1";

// transform/opacity-only motion — every reveal is a soft rise
const fadeRise: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } },
};

const panelStagger: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } },
};

export function Login() {
  const { setSession, setSchools, setScreen } = useStore();
  // wave 131 — the API client set this when a live session hit a 401 (expired
  // cookie / rotated secret): explain the sudden return to the sign-in door.
  const sessionExpired = useStore((s) => s.sessionExpired);
  const clearSessionExpired = useStore((s) => s.clearSessionExpired);
  const prefersReduced = useReducedMotion();
  const [email, setEmail] = useState(DEMO_MODE ? "super@nyansapo.gh" : "");
  const [password, setPassword] = useState(DEMO_MODE ? "nyansapo" : "");
  const [busy, setBusy] = useState(false);
  // wave 92 — when visited via the school's own subdomain (e.g.
  // adomschool-nyansapo.lightworldtech.com), show that school's branding
  const [tenant, setTenant] = useState<{ name: string; motto?: string | null } | null>(null);
  // nyansapoadmin.lightworldtech.com — the Lightworld platform console, the
  // super-admin front door (operator username: lightworld). Branded for
  // operators; never shows demo affordances.
  const [platformHost, setPlatformHost] = useState(false);
  useEffect(() => {
    apiGet<{ school: { name: string; motto?: string | null } | null; platform?: boolean }>("/api/public/tenant")
      .then((r) => {
        if (r.platform) setPlatformHost(true);
        else if (r.school) setTenant(r.school);
      })
      .catch(() => null);
  }, []);
  // The demo affordances (prefilled credentials, one-click portals) belong to
  // the PLATFORM demo host only — a school signing in on their own subdomain
  // (or an operator on the platform console) sees a clean credential form,
  // never another school's demo logins.
  const onTenantHost = !!tenant || platformHost;
  useEffect(() => {
    if (DEMO_MODE && (tenant || platformHost)) { setEmail(""); setPassword(""); }
  }, [tenant, platformHost]);

  async function signIn(em: string, pw: string) {
    setBusy(true);
    clearSessionExpired(); // user is acting on the notice — retire it
    try {
      const res = await apiPost<{ user: any }>(`/api/auth`, { email: em, password: pw });
      setSession(res.user);
      const ctx = await apiGet<any>(`/api/context`);
      setSchools(ctx.schools);
      // land each role on its own portal (RBAC landing map from the server) —
      // but honour a requested ?module=…&tab=… deep link: signing in from a
      // shared arrears/report link must land WHERE the link pointed, not on
      // the role's default page (wave 105 — the deep link used to be lost)
      const st = useStore.getState();
      const params = new URLSearchParams(window.location.search);
      const deep = params.get("module");
      const tab = params.get("tab");
      const cls = params.get("class");
      // wave 146 — an admin whose school hasn't finished configuration goes
      // back into the Setup wizard (the shell locks everything else until it
      // completes); deep links resume after setup.
      const needSetup =
        ["GROUP_OWNER", "SUPER_ADMIN", "SCHOOL_ADMIN"].includes(res.user.role) &&
        ctx.schools?.[0]?.onboarded === false;
      if (needSetup) {
        st.setModule("setup");
      } else if (deep && DEEPLINK_MODULES.includes(deep)) {
        st.setModule(deep as ModuleId, (tab || cls) ? { tab: tab ?? undefined, classroomId: cls ?? undefined } : undefined);
      } else {
        const landing = (res.user.landingModule ?? "dashboard") as ModuleId;
        st.setModule(landing);
      }
      toast({ title: `Akwaaba, ${res.user.fullName.split(" ").slice(-1)[0]}!`, description: `${ROLE_LABELS[res.user.role] ?? res.user.role} — you are signed in.` });
    } catch (e: any) {
      toast({ title: "Sign-in failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* left panel */}
      <div className="hidden lg:flex flex-col adinkra-bg text-white p-10 relative overflow-hidden">
        <motion.div
          initial={{ opacity: 0, scale: 0.88, y: -6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 22 }}
          className="origin-left"
        >
          <BrandWord className="[&_span]:text-white" />
        </motion.div>
        <motion.div variants={panelStagger} initial="hidden" animate="visible" className="my-auto max-w-md">
          <motion.h1 variants={fadeRise} className="text-3xl font-bold leading-snug">{platformHost ? <>The Lightworld <span className="text-[#e5b83b]">control plane.</span></> : tenant ? <>Welcome back to <span className="text-[#e5b83b]">{tenant.name}.</span></> : <>One login. <span className="text-[#e5b83b]">The whole ecosystem.</span></>}</motion.h1>
          {tenant?.motto && <motion.p variants={fadeRise} className="mt-2 text-sm italic text-white/70">&ldquo;{tenant.motto}&rdquo;</motion.p>}
          <motion.p variants={fadeRise} className="mt-4 text-white/80 leading-relaxed">
            {platformHost ? (
              <>Every tenant, subscription and cedi of platform revenue — provisioned, metered and settled from one console. Operator access only.</>
            ) : (
              <>Five admin levels — Super Admin, Administrator, Accountant, Cashier, Bus Conductor — plus teachers,
              non-teaching staff, librarians, parents and learners. Every portal is permission-based: you see exactly
              what your role allows, nothing more.</>
            )}
          </motion.p>
          <div className="mt-8 space-y-3">
            {(platformHost ? [
              { icon: Layers, t: "Every tenant, one console", d: "Provision schools, watch trials, suspend and restore — all from one place." },
              { icon: CreditCard, t: "Subscriptions & plans", d: "Starter, Growth and Association — per-student, per-term billing." },
              { icon: Landmark, t: "The money ledger", d: "Every cedi of platform revenue — invoices, settlements and channels." },
            ] : [
              { icon: ShieldCheck, t: "Level-based RBAC", d: "iEduPro-style admin ladder with per-user permission overrides." },
              { icon: Users, t: "A portal for everyone", d: "Library circulation, bus manifests, payslips, fee statements — scoped to each account." },
              { icon: KeyRound, t: "Nyansapo Index", d: "Every learner gets a national index that follows them school to school." },
            ]).map((x) => (
              <motion.div key={x.t} variants={fadeRise} className="flex gap-3 items-start rounded-xl bg-white/10 border border-white/15 p-3">
                <x.icon className="size-5 text-[#e5b83b] mt-0.5" />
                <div>
                  <div className="text-sm font-medium">{x.t}</div>
                  <div className="text-xs text-white/70">{x.d}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
        <div className="text-xs text-white/50">{platformHost ? "Lightworld Technologies · platform operations" : DEMO_MODE && !onTenantHost ? "Demo environment · seeded with realistic Ghanaian data" : "One login for your whole school."}</div>
      </div>

      {/* form */}
      <div className="flex flex-col">
        <div className="p-6 flex items-center justify-between">
          {!onTenantHost && (
            <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => setScreen("landing")}><ArrowLeft className="size-4" /> Back</Button>
          )}
          {DEMO_MODE && !onTenantHost && <span className="text-xs text-muted-foreground">All demo passwords: <code className="bg-muted px-1.5 py-0.5 rounded">nyansapo</code></span>}
        </div>
        <div className="flex-1 flex items-center justify-center p-6 pt-0">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="w-full max-w-md"
          >
          <Card>
            <KenteStrip className="rounded-t-lg" />
            {sessionExpired && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mx-6 mt-4 flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-amber-700 dark:text-amber-400"
                role="status"
              >
                <Timer className="size-4 mt-0.5 shrink-0" />
                <div className="text-sm leading-snug">
                  <span className="font-semibold">Your session ended.</span>{" "}
                  Sessions sign out automatically after 7 days — nothing was lost. Sign in again to continue.
                </div>
              </motion.div>
            )}
            <CardHeader>
              <motion.div
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 320, damping: 20, delay: 0.15 }}
                className="pb-1"
              >
                <LogoMark size={44} />
              </motion.div>
              <CardTitle>{platformHost ? "Lightworld Platform Console" : tenant ? `Sign in to ${tenant.name}` : "Sign in to Nyansapo"}</CardTitle>
              <CardDescription>{platformHost ? "Operator sign-in — tenants, subscriptions & the money ledger." : tenant ? "Enter your school credentials." : DEMO_MODE ? "Choose a demo account or enter credentials." : "Enter your credentials."}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">{platformHost ? "Username or Email" : "Email"}</Label>
                <Input id="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={platformHost ? "lightworld" : "you@school.edu.gh"} />
                {platformHost && <p className="text-xs text-muted-foreground">Operator sign-in — use your username (e.g. <code className="bg-muted px-1 py-0.5 rounded">lightworld</code>) or email.</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <Button className="w-full gap-2" disabled={busy || !email || !password} onClick={() => signIn(email, password)}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />} Sign in
              </Button>
              {DEMO_MODE && !onTenantHost && (<>
              <div className="relative">
                <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
                <div className="relative flex justify-center text-xs uppercase"><span className="bg-card px-2 text-muted-foreground">One-click demo portals</span></div>
              </div>
              <motion.div
                initial="hidden"
                animate="visible"
                variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.06, delayChildren: prefersReduced ? 0 : 0.3 } } }}
                className="max-h-80 overflow-y-auto nice-scroll pr-1 space-y-3"
              >
                {QUICK_GROUPS.map((g) => (
                  <motion.div key={g.group} variants={fadeRise}>
                    <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{g.group}</div>
                    <div className="space-y-1.5">
                      {g.accounts.map((q) => (
                        <button
                          key={q.email}
                          onClick={() => { setEmail(q.email); setPassword("nyansapo"); signIn(q.email, "nyansapo"); }}
                          className="w-full text-left rounded-lg border px-3 py-2 hover:bg-secondary/60 transition-colors"
                          disabled={busy}
                        >
                          <div className="text-sm font-medium">{q.who}</div>
                          <div className="text-xs text-muted-foreground font-mono">{q.email}</div>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                ))}
              </motion.div>
              </>)}
            </CardContent>
          </Card>
          </motion.div>
        </div>
      </div>
    </div>
    </MotionConfig>
  );
}
