# Wave 123 — The Help Center: 34 task guides inside the app

Date: 2026-12-15 · Session: "yes go on" (professional advancement, post-wave-122)

## The gap

226 pages, 64 modules — and zero in-app guidance. The topbar had Search,
Start, AI, Theme… but no Help. For Ghanaian school staff rotating onto a
new system, "where do I even start?" was a real activation risk. The old
CI3-parity backlog was fully closed; help/onboarding was the remaining
professional gap (setup wizard covers day one only).

## What was built

### 1. `src/lib/help-content.ts` — the knowledge base
- 34 typed articles across 11 sections (Getting started, Learners &
  admissions, Fees & money, Daily services & cash, Attendance, Exams &
  results, End of term, Staff, Communication, Campus & assets, Data & safety).
- Task-based, Ghanaian vocabulary: MoMo/Hubtel, WAEC, SBA 30%,
  SSNIT Tier 1/2, PTA, term close, promotion board, NY index.
- Each article names the REAL buttons/tabs (verified against the module
  code: "Admissions → New learner", "Gradebook → SBA sheet",
  "Settings → Backups"…), carries audience tags (Head/Accounts/Cashier/
  Teacher/Library/Transport/Everyone), minutes, numbered steps, tips.
- Every article deep-links `module` + real `tab` value (extracted from the
  live TabsTrigger ids: promotion, sba, structures, arrears, backup…).

### 2. `src/components/help-center.tsx` — the drawer
- Right Sheet (full-width on mobile, sm:max-w-lg), topbar "?" button
  (40px target, `size-4.5` icon) between theme and avatar.
- **F1 anywhere** opens it; Esc from the reader returns to the list first.
- List is led by **"On this page"** (guides for the module you're in) and
  **"For your role"** (audience-tagged, role-mapped from session), then
  the 11 sections.
- Search: haystack = title+summary+section+audience+steps+tips; live
  "N guides match" status; graceful empty state pointing at the AI Assistant.
- Reader: numbered steps (primary circles), amber tips callout, minutes +
  audience badges, **"Open Fees — invoices"** deep-link button that
  navigates via setModule and closes the drawer.
- React Compiler discipline: no manual useMemo, no setState-in-effect, no
  nested components (module-level ArticleRow/SectionGroup). State reset on
  close uses the adjust-during-render pattern (an effect was rejected by
  react-hooks/set-state-in-effect).

### 3. Wiring
- `app-shell.tsx`: helpOpen state, F1 global keydown listener, topbar
  button, HelpCenter render (onNavigate wraps tab → `{ tab }` NavTarget).
- `command-palette.tsx`: new `onOpenHelp` prop + "Help & guides (F1)"
  action in the Actions group (value keywords: help guides manual f1 how to).

## Verification (live, agent-browser)

- Signed in as head (SCHOOL_ADMIN): drawer shows "34 task guides",
  ON THIS PAGE · DASHBOARD (1), FOR YOUR ROLE · HEAD/ADMIN (6, with
  badges), all 11 sections render.
- Search "promotion" → "1 guide match" → reader opens with steps + tip.
- Deep-link #1: "Open Results — promotion" → drawer closed, Results
  module, **Promotion tab selected** (tabpanel live).
- Deep-link #2: "Open Fees — invoices" → Fees module, invoices tab
  selected (its label is "Bulk manage (127)" — verified value="invoices").
- Esc: reader → list. F1 after a deep-link close reopens on the LIST
  (state-reset fix verified — the bug was onNavigate closing via prop,
  bypassing handleOpenChange; caught live and fixed).
- Command palette action opens the drawer. 360px viewport: drawer full
  width, list scrolls. Zero page errors, zero console errors.
- `bun run lint` clean; safety-net TSC = 0 errors.
