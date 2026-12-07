# Wave 105 — recovery + guardians can finally act on their fees (work record)

Session opened on recycle #5 (deep rollback: .git rewound to wave-62 `54839ac`
while the working tree held a mixed older state; origin had moved ahead to
`231a08c` with the parallel session's wave-104 type-gate work). Recovery:
zero-loss proven by blob-reachability (all 59 tree-vs-origin differing files
carry ancestor content already on origin/main), backups preserved, hard reset
to origin/main, full safety-net chain green
(`PG=up DEPS=ok SEEDED=restored BK=ok(16.8MB) COMMIT=19a48c9 PUSH=ok
LOCAL==ORIGIN SERVER=up TSC=ok`).

## 1. Hydration mismatch on every signed-in reload — fixed at the root
`page.tsx` branched on the zustand persisted store; `persist` rehydrates
synchronously at store creation, so the first client render already held a
session while SSR rendered the landing → React logged a hydration-mismatch and
re-rendered the whole tree on EVERY signed-in reload. Page now renders a
brand-stable boot screen (wordmark + spinner, zero browser reads) for the
server AND first client paint, then swaps in the real tree. Gate implemented
with `useSyncExternalStore` (server false / client true) — the
`react-hooks/set-state-in-effect` lint rule rejects the old mounted-gate.
Verified: signed-in reload → zero console errors, zero hydration warnings.

## 2. Floating copilot no longer covers the AI Center
Opening the AI Assistant module with the Ask-Nyansapo floating panel up left
TWO stacked AI surfaces (panel occluded the module's own full-page chat —
confirmed desktop + 360px). `AiCopilot` closes itself when the `ai` module
mounts; the shell skips rendering it (panel + launcher) while
`module === "ai"`.

## 3. The public fees statement is now actionable (parents' #1 channel)
The shareable `/invoice/[id]` page (what schools send guardians over
WhatsApp) ended at a dead stop. New no-login action bar: Print / Save PDF
(print CSS strips the bar + footer, flattens the card to A4), forward on
WhatsApp (Web Share sheet when available, wa.me chooser fallback — prefilled
school/learner/invoice/balance message, "fully settled, medaase!" when
settled), Copy link. Payments table → flex rows (the 4-col table squeezed
badly at 360px). Verified: wa.me message URL exact, copy-link flips state,
360px overflow 0.

## 4. Per-learner statement of account + links riding every fee reminder
New `/statement/{token}` — the aggregated view (ALL current-term invoices
with per-invoice paid/balance, term payment history, running balance,
how-to-pay, share bar). `Student.statementToken` (unique 64-bit hex,
get-or-created on first share; `POST /ops/statement` action:"rotate" revokes;
audit-trailed; school-scoped — a token never reveals another tenant's
learner). Public page is rate-limited (30/min/IP).
- AI collections campaigns gained "Attach each family's statement link"
  (default on): the link line rides INSIDE the one-SMS budget — the AI prompt
  and the deterministic fallback compose into 155 minus the link line, so a
  school never pays double segments. Compact template variants added so
  linked messages read complete (no ellipsis-trim).
- Chase-list rows gained a one-tap "Link" button (copy the private URL;
  graceful "not configured" toast when `PUBLIC_APP_BASE_URL` unset — the
  MoMo-link contract "no link beats broken link").
- Verified live end-to-end: token issued via ops endpoint; statement page
  renders real aggregated figures (INV-2026-0005 PART PAYMENT ₵1,149.92 +
  2 payments); AI outreach drafted 10 messages 150–153/155 each ending with
  `Statement: http://…/statement/{token}`; a single SMS SENT with the link
  intact in the DB row.
- Sandbox `.env` + safety-net env-repair baseline now include
  `PUBLIC_APP_BASE_URL=http://localhost:3000` (harmless locally, required in
  production; repair only rewrites the single-var stub so operator envs are
  never clobbered).

## 5. Deep links survive a fresh sign-in — fixed
`?module=fees&tab=arrears` opened while signed out was silently lost: after
the auth POST, `login.tsx` stamped the role's landing page over the deep link
the root page had just applied. `DEEPLINK_MODULES` moved to `lib/rbac.ts`
(shared), and sign-in now honours a valid `?module=&tab=&class=` — verified:
fresh sign-in on the arrears deep link lands on "Arrears chase-list" active.

## 6. Chase-list 360px regression closed
The new "Link" button pushed the row action cluster past 360px (non-wrapping
flex item, 320px max-content in a ~290px container → 32px overflow). Cluster
now flex-wraps internally (amount + badge + Receive / Link + Flag on a second
line). Verified overflow 0 at 360px, desktop unchanged.

## Ops notes for later agents
- The sandbox OOM wall (~3GB kernel kill) is aggressive this session: Turbopack
  compiles of `/`, `/statement/[token]`, `/invoice/[id]` repeatedly OOM-killed
  next-server whenever Chromium was resident. Pattern that works: kill
  Chromium → restart dev → wait UP → reopen browser → navigate (compile cache
  makes retries lighter). `rm -rf .next` needed once for a stale chunk
  (`headers().get` served from an old chunk after the fix — wave-103's
  documented cache-across-revivals issue).
- Next 16 async APIs: `headers()` must be awaited in server components.
- Tool-output gotcha seen twice this session: the literal sequence `[m`
  disappears from displayed shell/Read output (ANSI-stripping artifact) —
  `[msgs` shows as `sgs`, `PAYMENT_LABELS[m.method]` shows as
  `PAYMENT_LABELS.method]`. Files were actually correct (tsc/lint/run all
  green); verify with a byte dump before treating displayed mangling as real.
- `rg -rn` is NOT recursive+numbered: `-r` is `--replace` and replaced matches
  with "n" in displayed output.

## Verification summary
- lint clean on every unit; full-project `tsc` = ok (0 errors) via
  `.zscripts/typecheck.sh`; all units committed+pushed at
  `a802eec…bd3f554`.
- Browser-verified: boot screen → workspace (no hydration error), AI Center
  unoccluded, statement + invoice pages at 1280/360, AI outreach draft+send
  with links, chase-list rows at 360px, deep-link-through-login.
- Commits: a802eec (hydration) → 75f7262 (lint-clean gate) → 46d6349
  (copilot/AI-Center) → 6b680e5 (invoice share bar) → bc60285 (statement
  links + deep-link fix) → bd3f554 (360px row wrap).
