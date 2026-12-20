# Help Center full module coverage — 34 new guides

Task: extend `src/lib/help-content.ts` (+ drawer wiring in `src/components/help-center.tsx`)
with comprehensive articles for every module that had no guide. Completed: 34 new articles,
73 total, lint clean, `TSC=ok`, every referenced screenshot verified to exist.

## Changes

### src/lib/help-content.ts
1. `HelpAudience` extended: + `"Proprietor" | "Parent" | "Student"` (GROUP_OWNER / PARENT / STUDENT).
2. `HELP_AUDIENCE_LABELS`: Proprietor→"Proprietor", Parent→"Parent", Student→"Learner".
3. `HELP_SECTIONS`: added `{ id: "portals", label: "Parents & learners" }` right after `start`.
4. Appended 34 articles to the end of `HELP_ARTICLES`, grouped by section comment blocks
   (existing articles untouched, array order preserved, no id duplicated).

### src/components/help-center.tsx
1. `AUDIENCE_OF_ROLE`: `GROUP_OWNER: ["Head", "Proprietor"]` (keeps Head, adds Proprietor);
   added `PARENT: ["Parent"]`, `STUDENT: ["Student"]`. ASSOCIATION_* roles stay unmapped
   (default Everyone-only view) — unchanged behavior, now documented in the comment.
2. `SECTION_ICON`: added `portals: Smartphone` (icon import added).

## New article ids (34)

- money: finance, accounts, budget, inventory, daily-counter
- learners: classes, timetable, discipline, health, clubs, counsel, radar, students-id-cards
- attendance: attendance-scanner
- exams: curriculum, homework, online-exams, waec
- term: graduation-center
- staff: staff-duty, staff-cpd, branch-console, platform-billing, provider-settings
- comms: messages, ai-assistant, office, front-office
- data: website, emis, settings-branding
- portals: conductor-portal, parent-portal, learner-portal

## Tab values discovered (verified against TabsTrigger in module source)

- students → ID cards tab = `idcards` → /help/students-idcards.png (png slug already matched, no rename)
- attendance → Scanner tab = `scanner` → /help/attendance-scanner.png (no rename)
- settings → Branding tab = `branding` → /help/settings-branding.png (no rename)
- No png renames were needed — all three tabbed deep-links already had matching shots.

## Deviations from the task letter (deliberate, UX-driven)

1. The task's id "graduation" for module `alumni` collided with the existing
   "graduation" article (module `certificates`, section term). Used id
   **graduation-center** instead — never duplicate an id was the harder rule.
   New article placed in section "term" beside the existing graduation guide
   (graduation is an end-of-term flow; existing precedent).
2. Section placements used the task's latitude ("as appropriate"):
   - attendance-scanner → section "attendance" (same module as the register guides;
     "data"/"staff" would hide it from anyone thinking "gate / check-in / scanner").
   - students-id-cards → section "learners" (it lives in the Students module: ID cards
     + parents directory).
   - classes + timetable → "learners"; discipline/health/clubs/counsel/radar → "learners"
     (learner-welfare cluster); curriculum/homework/online-exams/waec → "exams"
     (the academic/assessment section).
3. GROUP_OWNER maps to ["Head", "Proprietor"] — keeps existing Head behavior and adds
   the new Proprietor tag.

## Verification

- `bun run lint`: PASS (only pre-existing warning in .zscripts/qa-sweep.ts, untouched).
- `bash .zscripts/typecheck.sh`: TSC=ok.
- Node cross-check of all 73 articles' module(+tab) → /help/*.png: every shot exists
  (74 pngs in public/help/).
- No duplicate ids; articles per section: start 4, portals 3, learners 12, money 11,
  daily 3, attendance 3, exams 7, term 3, staff 10, comms 7, campus 4, data 6.
- Dev server (dev.log): Ready, no new errors.

Not committed — orchestrator will commit.
