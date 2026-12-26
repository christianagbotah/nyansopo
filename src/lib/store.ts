"use client";
// ── Nyansapo global client store (Zustand + localStorage persistence) ──
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type SessionUser = {
  id: string; email: string; fullName: string; phone: string | null;
  role: string; title: string | null;
  associationNodeId: string | null; schoolGroupId: string | null; schoolId: string | null;
  permissions: string[]; // effective RBAC permissions (role config + overrides)
  landingModule?: string;
  roleLabel?: string | null; // custom-role display label (wave 10)
  roleLevel?: number | null; // admin-ladder level (config or static)
  roleBackoffice?: boolean; // custom backoffice roles see the school shell
};

export type SchoolLite = {
  id: string; name: string; code: string; curriculum: string; category: string;
  region: string; town: string; groupId: string | null; isBranchMain: boolean;
  nasiaStatus: string; gnacopsStatus: string; studentsOnRoll: number; logoColor: string;
  phone: string | null; email: string | null;
  /* wave 146 — false until the post-signup setup wizard is finished (or
     skipped): the shell locks school admins into Setup & Import and keeps the
     full admin dashboard hidden until configuration completes. Absent =
     onboarded (legacy/demo schools never saw the wizard). */
  onboarded?: boolean;
};

export type QueuedOp = { clientId: string; kind: "payment" | "attendance" | "marks" | "student"; payload: any; label: string; queuedAt: number;
  /* wave 98 — poison-op protection: a permanently-invalid op must not retry
     forever on every flush. attempts/lastError/failedAt ride the persisted
     queue; ops at OPS_MAX_ATTEMPTS are "held" — skipped by automatic flushes
     until a supervisor retries (resets attempts) or discards them. */
  attempts?: number; lastError?: string; failedAt?: number; };

export type ModuleId =
  | "dashboard" | "students" | "admissions" | "fees" | "attendance" | "gradebook"
  | "reports" | "results" | "exams" | "branches" | "ai" | "association" | "settings"
  | "daily" | "transport" | "sms" | "payroll" | "inventory" | "finance" | "classes"
  | "library" | "rbac" | "cashier" | "conductor" | "staffhub" | "portal" | "campus"
  | "boarding" | "curriculum" | "momo" | "accounts" | "messages" | "budget"
  | "discipline" | "health" | "clubs" | "staffduty" | "frontoffice" | "certificates" | "audit" | "sync"
  | "website" | "siren" | "office" | "waec" | "staffcpd" | "emis" | "homework"
  | "timetable" | "counsel" | "shop" | "radar" | "billing" | "providers" | "setup"
  | "alumni"
  // wave 136/137/138 — biometric terminals, campus cameras & the head's command center
  | "biometric" | "cctv" | "command"
  // wave 140 — the GES staff appraisal cycle
  | "appraisal";

/** Deep-link target within a module (iedupro nested navigation):
 *  tab — a named tab inside the module (e.g. daily → rates / recon)
 *  classroomId — a preselected class (e.g. Students → Basic 4 Gold) */
export type NavTarget = { tab?: string; classroomId?: string; studentId?: string } | null;

type Store = {
  session: SessionUser | null;
  schools: SchoolLite[];
  currentSchoolId: string | null;
  screen: "landing" | "login" | "app";
  module: ModuleId;
  navTarget: NavTarget;
  // wave 145 — the platform operator's (SYSTEM_ADMIN) landing surface: the
  // dedicated operator portal by default, with an escape hatch into the full
  // school workspace (support / demo inspection) that persists across
  // reloads so an operator mid-task returns where they left off.
  operatorView: "portal" | "workspace";
  cashierTab: string; // live tab of the cashier console ("collect" = fee collection portal)
  queue: QueuedOp[];
  online: boolean;
  syncing: boolean;
  lastSyncAt: number | null;
  packAt: number | null; // newest offline data-pack section served/stored (wave 40)
  aiOpen: boolean;
  /* wave 131 · session-expiry UX — set when a 401 from the API client ended
   * a session the UI still believed in (cookie expired / server restarted with
   * a rotated secret). The login screen reads it to explain WHY the user is
   * suddenly back at the sign-in door instead of showing a broken shell. */
  sessionExpired: boolean;
  // wave 111 · SaaS plan scope — the module allowlist the school's package
  // unlocks (null = platform/demo session: every module). The shell filters
  // both the sidebar and the metro tiles through it.
  planModules: string[] | null;
  planName: string | null;
  planStatus: string | null;
  // actions
  setSession: (u: SessionUser | null) => void;
  setPlan: (p: { modules: string[] | null; name: string | null; status: string | null } | null) => void;
  setSchools: (s: SchoolLite[]) => void;
  setCurrentSchool: (id: string | null) => void;
  setScreen: (s: "landing" | "login" | "app") => void;
  setOperatorView: (v: "portal" | "workspace") => void;
  setModule: (m: ModuleId, target?: NavTarget) => void;
  setCashierTab: (t: string) => void;
  setOnline: (v: boolean) => void;
  setSyncing: (v: boolean) => void;
  setLastSync: (t: number | null) => void;
  setPackAt: (t: number | null) => void;
  enqueue: (op: QueuedOp) => void;
  clearQueue: () => void;
  removeFromQueue: (clientId: string) => void;
  patchOp: (clientId: string, patch: Partial<QueuedOp>) => void;
  setAiOpen: (v: boolean) => void;
  expireSession: () => void;
  clearSessionExpired: () => void;
  logout: () => void;
};

export const useStore = create<Store>()(
  persist(
    (set) => ({
      session: null,
      schools: [],
      currentSchoolId: null,
      screen: "landing",
      module: "dashboard",
      navTarget: null,
      operatorView: "portal",
      cashierTab: "collect",
      queue: [],
      online: true,
      syncing: false,
      lastSyncAt: null,
      packAt: null,
      aiOpen: false,
      sessionExpired: false,
      planModules: null,
      planName: null,
      planStatus: null,
      setSession: (u) => set({ session: u, screen: u ? "app" : "landing", sessionExpired: false }),
      setPlan: (p) => set({ planModules: p?.modules ?? null, planName: p?.name ?? null, planStatus: p?.status ?? null }),
      setSchools: (s) => {
        set({ schools: s });
        set((st) => {
          if (s.length && (!st.currentSchoolId || !s.some((x) => x.id === st.currentSchoolId))) {
            return { currentSchoolId: s[0].id };
          }
          return {};
        });
      },
      setCurrentSchool: (id) => set({ currentSchoolId: id }),
      setScreen: (screen) => set({ screen }),
      setOperatorView: (operatorView) => set({ operatorView }),
      setModule: (module, target) => set({ module, navTarget: target ?? null }),
      setCashierTab: (t) => set({ cashierTab: t }),
      setOnline: (online) => set({ online }),
      setSyncing: (syncing) => set({ syncing }),
      setLastSync: (lastSyncAt) => set({ lastSyncAt }),
      setPackAt: (packAt) => set({ packAt }),
      enqueue: (op) => set((st) => ({ queue: [...st.queue, op] })),
      clearQueue: () => set({ queue: [] }),
      removeFromQueue: (clientId) => set((st) => ({ queue: st.queue.filter((q) => q.clientId !== clientId) })),
      patchOp: (clientId, patch) => set((st) => ({ queue: st.queue.map((q) => (q.clientId === clientId ? { ...q, ...patch } : q)) })),
      setAiOpen: (aiOpen) => set({ aiOpen }),
      /* wave 131 — server said 401 while a session was live: wipe local state,
       * drop the dead cookie best-effort and land on the login screen with the
       * explanation flag set. Idempotent (parallel 401s all call this). */
      expireSession: () => {
        try { fetch("/api/auth", { method: "DELETE" }).catch(() => {}); } catch { /* ignore */ }
        set((st) => st.session ? { session: null, schools: [], currentSchoolId: null, screen: "login", module: "dashboard", navTarget: null, operatorView: "portal", cashierTab: "collect", queue: [], packAt: null, planModules: null, planName: null, planStatus: null, sessionExpired: true } : { sessionExpired: st.sessionExpired });
      },
      clearSessionExpired: () => set({ sessionExpired: false }),
      logout: () => {
        // wave 82: also retire the server session cookie (HTTP-only — the
        // client can't clear it itself). Fire-and-forget; local state clears
        // regardless so sign-out never waits on the network.
        try { fetch("/api/auth", { method: "DELETE" }).catch(() => {}); } catch { /* ignore */ }
        set({ session: null, schools: [], currentSchoolId: null, screen: "landing", module: "dashboard", navTarget: null, operatorView: "portal", cashierTab: "collect", queue: [], packAt: null, planModules: null, planName: null, planStatus: null, sessionExpired: false });
      },
    }),
    {
      name: "nyansapo-store",
      partialize: (st) => ({ session: st.session, currentSchoolId: st.currentSchoolId, module: st.module, operatorView: st.operatorView, queue: st.queue, lastSyncAt: st.lastSyncAt }),
    }
  )
);

export const ROLE_LABELS: Record<string, string> = {
  ASSOCIATION_NATIONAL: "National Executive",
  ASSOCIATION_REGIONAL: "Regional Council",
  ASSOCIATION_DISTRICT: "District Coordinator",
  ASSOCIATION_ZONAL: "Zonal Representative",
  GROUP_OWNER: "Proprietor",
  SUPER_ADMIN: "Super Admin · Level 1",
  SCHOOL_ADMIN: "Administrator · Level 2",
  ACCOUNTANT: "Accountant · Level 3",
  CASHIER: "Cashier · Level 4",
  BUS_CONDUCTOR: "Bus Conductor · Level 5",
  TEACHER: "Teacher",
  NON_TEACHING: "Non-Teaching Staff",
  LIBRARIAN: "Librarian",
  PARENT: "Parent / Guardian",
  STUDENT: "Learner",
};

export const isAssociationRole = (r?: string) => !!r && r.startsWith("ASSOCIATION_");
export const hasSchoolScope = (r?: string) => !!r && !r.startsWith("ASSOCIATION_");
