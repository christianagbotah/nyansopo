# Wave 124 — Parent Open Day: bulk guardian portal provisioning

Date: 2026-12-15 · Session: "go on" (professional advancement, post-wave-123)

## The gap (found by code audit, verified live)

The Parent Portal existed (fees, homework, results, announcements — PARENT
role, portal.self) but a school could not operationally put 500 guardians
on it: the ONLY account-creation path was RBAC's one-by-one user.create
with hand-typed passwords and manual student ids. No coverage view, no
invite delivery. Ghanaian parents answer phones, not email.

## What was built

### 1. API — `src/app/api/school/[id]/ops/parents/route.ts`
- **GET** (students.view): the coverage board — guardian groups keyed by
  NORMALISED phone (0244→233244001118, +233, 00233, bare 9-digit), wards
  per group, portal account state, last PORTAL_INVITE per phone, coverage
  stats (guardians on, learners reached, no-phone count).
- **POST invite { keys[] | ["*"] }**: one account per guardian GROUP
  (links ALL their children), 6-digit PIN hashed with scrypt
  (`hashPassword`), email = real guardianEmail when present else
  `p<phone>.<schoolslug>@nyansapo.gh`; tenant schools ALSO get a
  control-plane UserIndex row (login routing). Credentials delivered by
  WhatsApp-first `notifyGuardian` (SMS fallback), category PORTAL_INVITE.
  Everything audited.
- **POST resend { userId }** — fresh PIN + fresh delivery (the forgot-
  password lane). **POST revoke { userId }** — deletes user + index.
- Gate: students.manage (NOT rbac.manage — creating roster-scoped parent
  accounts is roster work; the head and class teachers run open days;
  accounts carry only portal.self). Found live: SCHOOL_ADMIN is
  deliberately denied rbac.manage, so the first rbac-gated build rendered
  zero action buttons for the head.

### 2. UI — ParentsDirectory (students.tsx, Parents tab)
- **Coverage card** ("Parent Open Day — portal access"): pct, guardians
  on X/Y, learners reached, no-phone note, "Invite everyone" (confirm
  dialog states exactly how many accounts/messages).
- **Per-guardian row**: always-visible chip (green "Portal · seen {ago} /
  · invited", amber "Invite sent {date}", outline "No portal account") —
  lesson from the wave-122 Mute-chip: never hover-only.
- Actions: Invite (per row) / resend PIN / revoke (icon buttons, 32px row
  standard, aria-labels), gated on students.manage + online.

### 3. Production bug fixed — RBAC user.create in tenant schools
`resolveTenantByEmail` at sign-in consults the control-plane UserIndex;
only the proprietor's row was ever written (at provisioning). Every
account created later in a tenant school fell through to the main DB at
login → "Invalid email or password" forever. Now user.create writes the
index (getRequestTenant()), and user.create/user.password hash at
creation (previously plaintext rows relying on the login-upgrade path).

## Verification (live, agent-browser, as SCHOOL_ADMIN head)

- Parents tab: coverage card 1% / 1/125 guardians / 2/126 learners; rows
  with chips; "No portal account" x124.
- Single invite → toast "1 guardian account created — credentials sent
  by WhatsApp (SMS fallback)"; POST 200; chip flips green; 2/125.
- **Invite everyone** → confirm dialog ("123 parent accounts") → bulk
  POST 200 in 21.2s → **99% coverage, 124/125 guardians**.
- DB: 124 PARENT users, all scrypt-hashed, linkedStudentIds set, 124
  WHATSAPP PORTAL_INVITE rows.
- **Golden path**: set a known PIN via RBAC (exercising the hashed
  user.password fix) → sign out → sign in as
  p233248925457.goldenexcellence@nyansapo.gh → "Akwaaba, Baffour" lands
  on the Parent Portal with Kojo's summary, PTA announcement, zero errors.
- Test PIN reset to random afterwards. Lint clean; TSC 0 errors.

## Ops notes (this session's OOM war)

Kernel OOM-killed next-server twice (agent-browser Chrome + Turbopack
recompile of the 3.6k-line students.tsx within 4GB). The durable pattern:
`setsid nohup bun run dev > dev.log 2>&1 &`, kill Chrome before heavy
recompiles, warm with curl before re-opening the browser. A stale-chunk
error overlay after server restarts is a browser-cache artifact — cookies
clear + fresh load fixes it.
