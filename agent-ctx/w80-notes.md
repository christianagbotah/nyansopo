# Wave 80 — Strict legacy CI3 tabulation sheet

## What shipped
The exams officer's class broadsheet now prints from the OLD CI3 (iEduPro)
templates VERBATIM, continuing wave 79's strict-port doctrine to the last
end-of-term print family:

1. **Weighted tabulation** ← `views/backend/admin/tabulation_sheet_print_view.php`
2. **Raw-score tabulation** ← `views/backend/admin/tabulation_sheet_raw_score_print_view.php`

Both live in `LegacyTabulationSheet` (src/components/legacy-prints.tsx) and
are the DEFAULT view of Results ▸ Tabulation (the "Legacy CI3" button, same
default doctrine as wave 79's report sheets / receipts; the wave-33 modern
grid stays one tap away under "Modern").

## Verbatim template details
- `#fcfcfd` backdrop, popup body font-size 13px (the PHP printed via a
  window.open popup with `body style="font-size: 13px"`)
- school name h3 — bold 25px, letter-spacing 2px, centred
- 3-column top row: logo (max-height 120px) | centre | empty, then the `<hr>`
- `#term` badge — black bg, 5px 15px padding, border-radius 9px, 24px,
  letter-spacing 5px, white, bold: "EXAM TABULATION SHEET"
- class line `Class: JHS 3 (B9)`; term line bold 25px:
  `Term 1 | Academic Year: 2026/2027` (weighted) /
  `Term 1 | Sessional Year: 2027` (raw — PHP `explode('-', $year)[1]`)
- app term names ("First Term") reduce to the CI3 ordinal ("Term 1")
- matrix table — width 100%, border-collapse, 1px #000 borders, td padding 5px
- corner cell "students ↓ | subjects →"; subject heads UPPERCASE when the
  name is ≤4 chars (PHP strlen check)
- names print `ucwords(strtolower(...))` (PHP title-case)
- cells `round(mark, 2)` centred; per-subject marks from TermResult.total
- weighted columns: **bold Total** + Position in Class
- raw columns: **bold Raw Score + Aggregate** + Position in Class
  (no Total column — exactly the raw PHP layout)
- print: A4 landscape `@page`, app chrome hidden via the existing
  print-area / no-print pattern; screen wraps in overflow-x-auto

## Raw-score aggregate — CI3 algorithm, ported
`tabulation_sheet_raw_score_print_view.php` picks 4 core subjects
(`subject.status=1`, limit 4) + best 2 others (ordered by mark desc, limit 2):
- **Raw Score column** = `$sum_core + $sum_best2` — the PICKED subjects'
  marks (not the all-subject grand total)
- **Aggregate column** = Σ raw-score grade points of the picked subjects
  (lower = better)
- grade points come from the stored WAEC band letter (A1→1 … F9→9) with a
  legacy band fallback
- the PHP's unordered `limit(4)` core query (order_by commented out) is
  charitably interpreted as best-4-by-mark when >4 core subjects exist

## API (additive)
`/api/results/tabulation` (reports.view) now also returns:
- `subjects[].isCore` — feeds the 4-core + best-2 aggregate
- `school.logoUrl` — read from SchoolSetting `branding.logoUrl` (same
  source as the terminal-bills letterhead; School has no logoUrl column)

## Verification (browser, live — JHS 3 (B9), First Term 2026/2027)
- Weighted: badge + `Term 1 | Academic Year: 2026/2027` rendered, 14 head
  cells (corner + 11 subjects + Total + Position), 13 rows — first learner
  Boateng Kojo Bernard, Total 791, Position 2 (matches the API exactly)
- Raw score: heads end `… | Raw Score | Aggregate | Position in Class`,
  first row `341 | 4 | 2` — hand-verified: all 11 subjects are core → best 4
  (Social Studies 89/A1, French 87/A1, English 85/A1, RME 80/A1) → 341, Σ=4
- Modern toggle: the wave-33 grid returns intact (Learner table present,
  .ci3-tab gone); zero console errors, zero page errors
- `bun run lint` clean; dev.log shows tabulation 200 with no errors

## Gotchas
- `School` model has NO logoUrl column (first attempt 500'd) — the logo is
  a SchoolSetting (`branding.logoUrl`), same as the bills letterhead
- the CI3 `@media Print` block (capital P) never applied — a latent bug in
  the original; not ported, the popup's 13px body font is the operative style
- the raw sheet's "Raw Score" is NOT the grand total — it is the sum of the
  4 core + best-2 picked marks (easy to get wrong; verified by hand)

## Files
- src/components/legacy-prints.tsx (LegacyTabulationSheet + CI3 helpers)
- src/app/api/results/tabulation/route.ts (isCore + logoUrl, additive)
- src/components/modules/results.tsx (Tabulation tab: Legacy/Modern toggle,
  Weighted/Raw-score variant picker, landscape print for legacy)

Screenshots: agent-ctx/w80-{tab-weighted,tab-raw,modern-vs-legacy}.png
