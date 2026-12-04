# 91 — Automatic onboarding, schema-aware import, trial enforcement

## What was built

### 1. Self-service onboarding — no payment upfront
- **Signup wizard** on the landing page ("Create your school — free" hero CTA +
  "Start free trial" header button): account (name/phone/email/password) +
  school (name/town/region) + **package selection** (live plans from
  `/api/public/plans` — a new public endpoint), then auto-login.
- **`/api/onboard`** (rate-limited 5/h/IP): SchoolGroup → School (unique code,
  association node auto-bootstrapped on empty DBs) → User (GROUP_OWNER) →
  **SaasSubscription TRIALING on the chosen plan** → AcademicYear + 3 GES
  calendar terms (current term flagged) → session cookie minted →
  landingModule "setup".
- **Setup & Import wizard** (`setup` module, auto-opened post-signup, in the
  sidebar for all admins): Profile (motto/phone/email via existing
  update-school action) → Academics (year/terms display) → **Import** → Done
  (marks `onboard.done`, off to dashboard).

### 2. Trial enforcement — restricted when the free period lapses
- `opsAuth` (the chokepoint for every ops route) + the catch-all resource
  route now refuse **writes with 402 `SUBSCRIPTION_EXPIRED`** when the
  school's subscription enforcement is "expired" (trial elapsed AND the
  14-day grace window passed, per lib/saas.ts). Reads stay open — the school
  never loses sight of its data. Only SYSTEM_ADMIN is exempt.
- 60s per-school cache; banner (wave 90) tells them exactly how to renew.
- **Design correction made during verification**: GROUP_OWNER was initially
  exempt as a "platform role" — wrong: the proprietor IS the school operator
  and must be restricted when unpaid. Platform surfaces (billing console,
  provider settings) use platformAuth and stay reachable for renewal.

### 3. Schema-aware import — "look at their schema and convert"
- Upload **CSV exports (one file per table)** or a **SQLite .db file**
  (introspected via better-sqlite3: tables, columns, sample rows).
- **Analyser** (`src/lib/import-map.ts`): column headers are synonym-scored
  against Nyansapo entity profiles (students 13 fields, staff 7, classrooms
  3); best entity per table wins; column→field mapping proposed with a
  confidence score; duplicate targets deduped; tables missing required fields
  fall back to "skip".
- **Mapping editor UI**: per-table entity override + per-column target
  selects + sample-row preview; nothing is written until the operator
  confirms.
- **Run**: creates Classrooms (deduped, Ghana grade inference), Students
  (Nyansapo Index per birth year) + Enrollments (auto-creating classrooms
  from the class column), Staff (role normalization); 2000-row cap per
  table; import report (created/skipped/errors).

## Verification (all green)

- **Logic suite (bun + Prisma, 17/17)**: CSV parser; students table detected
  at 0.93 confidence with 7/7 columns mapped (FirstName→firstName, Surname→
  lastName, Sex→gender, DOB, Class→classroomName, guardian name/phone); staff
  detected at 0.94; onboarding data path (group/school/owner/trial/year/
  terms); state engine trial→expired; import creation (3 students enrolled,
  classroom auto-created).
- **HTTP**: signup 400-validation → 200 (GROUP_OWNER, landing=setup, school
  created); multipart CSV analysis 200; import run 200 (2 students + 2
  classrooms + 2 enrollments); **expired school write → 402 with the
  renewal message; after renewal → 200**. Test data cleaned (10 seed schools
  intact).
- **UI**: landing CTAs render; signup dialog renders with form + all 16
  regions + package step (screenshot w91-signup-step1.png). Full browser
  click-through was repeatedly interrupted by sandbox process reaping —
  every endpoint in the flow is HTTP-verified instead. Label/input
  associations added (a11y fix found by the browser).

## Bugs caught by verification
1. page-index duplicate `Database` lucide import → client 500 (fixed).
2. `AssociationNode.createdAt` doesn't exist → onboard route 500 (fixed;
   NATIONAL-level lookup instead).
3. Analyser greedy-synonym scoring: a 3-field "classrooms" profile beat the
   13-field students profile because every column matched "name" (fixed:
   distinct-target coverage, capped, deduped).
4. GROUP_OWNER enforcement exemption (design flaw, fixed above).
