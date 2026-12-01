# Wave 81 — Strict legacy CI3 ID cards

## What shipped
The school's learner ID cards now print from the OLD CI3 (iEduPro)
templates VERBATIM, continuing the wave 79/80 strict-port doctrine:

1. **Bulk ID cards** ← `views/backend/admin/print_bulk_id.php`
   `LegacyIdCardsSheet` (src/components/legacy-prints.tsx) — 6 cards per
   row in 200px cells (the PHP `#id_cards_table td { width: 200px }` +
   `.id-card-holder { margin-left: 60px }`), A4-landscape print.
2. **The card itself** ← `print_id.php` (single-card source of the same
   design) — `LegacyIdCard`:
   - 225px `.id-card-holder` with the 7px grey notch pseudo-tabs
     (top:105px, rounded outer corners)
   - white `.id-card` — 10px padding, radius 10px, 1px gray border,
     `box-shadow: 0 0 1.5px 0 #b9b9b9`
   - header: school logo (max 72px) + inline school-name line
   - 90px circular portrait with the 4-colour groove border
     (top/left #f360b8 pink, right/bottom #38c1ea cyan); initials
     fallback circle when no portrait is on file
   - `.bDesign` black band (border-top-radius 2000%) + `.cBody`
     **#bb1186e3 magenta** band (65% top radius), white text
   - `ID#: <Nyansapo Index>` h2 (15px) + hr + `#details` table (11px):
     Name / Parent / Class / Contact (guardian phone)
   - names print PHP `ucwords(strtolower(...))`
   - barcode block with the checkerboard backdrop
     (`linear-gradient(45deg,#eee…)` pair) — an SVG stand-in for
     `site_url('admin/create_barcode')`, deterministic from the code
   - compact variant scales the bands for the 200px bulk cell

Students ▸ ID cards defaults to **Legacy CI3** (same doctrine as
reports/receipts/bills/tabulation); the modern kente card stays one tap
away under "Modern".

## API (additive)
- students list (`/api/school/[id]/students`) now returns `photoUrl`
  (Student.photoUrl portrait) — one additive line
- the card logo is fetched client-side from the existing
  `GET /api/school/[id]/settings` → `branding.logoUrl` (same source as
  the terminal-bills letterhead)

## Verification (browser, live)
- KG 1 — Sunflower: 9 cards, 2 rows; first card `ID#: NY-2021-00001`
  Linda Owusu-Ansah, Parent Clement Lawson, Contact +233 54 656 3872 —
  all four details rows verbatim; barcode SVG present
- computed styles match the PHP exactly: photo border groove
  `rgb(243,96,184)` top/left + `rgb(56,193,234)` right/bottom,
  `.cBody` background `rgba(187,17,134,0.89)` (= #bb1186e3),
  border-top-radius 65%, `.bDesign` black, bulk holder 200px / card 188px
- JHS 3 (B9): 13 cards in 3 rows (6+6+1), first `ID#: NY-2011-00113`
- Modern toggle: kente card returns (ci3 DOM gone), 1 sheet — no regressions
- zero console errors, zero page errors; `bun run lint` clean

## Ops notes (sandbox)
- mid-verification the dev server was OOM-killed twice (Chrome +
  next-server on the 4 GB box — the known w79 pattern). Root cause of
  slow recovery: manually `nohup … &`-started servers/watchdogs are
  killed when the tool session's process group is cleaned; only
  `setsid nohup` (what safety-net.sh uses) survives. Re-ran
  safety-net.sh — it brought the server back, started the persistent
  watchdog loop (pid confirmed via pgrep), auto-committed the WIP, and
  reported all-green; verification then completed cleanly.

## Files
- src/components/legacy-prints.tsx (LegacyIdCard + LegacyIdCardsSheet
  + IDCARD_CSS verbatim port + ci3BarcodeSvg)
- src/components/modules/students.tsx (IdCardsTab: Legacy CI3/Modern
  toggle with legacy default, branding-logo fetch, legacy render branch;
  StudentRow.photoUrl)
- src/app/api/school/[id]/[resource]/route.ts (students list photoUrl)

Screenshots: agent-ctx/w81-{idcards-legacy,idcards-modern,idcards-jhs3}.png
