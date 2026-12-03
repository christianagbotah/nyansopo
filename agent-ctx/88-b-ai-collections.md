# Task 88-b — AI fee-collections campaign (bursar outreach)

## Scope respected
- Did NOT touch `src/components/modules/parent-portal.tsx` or `src/app/api/school/[id]/ops/portal/route.ts` (parallel agent owns those).
- Only changed: NEW `src/app/api/school/[id]/ops/ai-collections/route.ts`, `src/components/modules/fees.tsx` (arrears tab + one appended dialog component + 3 small additions: Sparkles icon import, `arrearsFamilies` memo, `aiOutreachOpen` state, dialog mount).

## Files changed
1. **`src/app/api/school/[id]/ops/ai-collections/route.ts`** (NEW, ~270 lines)
   - POST-only, two actions, pattern copied from `ops/early-warning/route.ts`.
   - `draft`: auth `opsAuth(req, schoolId, "POST", { perms: ["fees.view"] })`; rate-limited `rateLimit(`ai-collections:${userId}`, 10, 60_000)` with 429 + Retry-After. Body `{ studentIds: string[] }` deduped, capped 20. Loads schoolId-scoped verified facts (student via `enrollments: { some: { schoolId, status: "ACTIVE" } }`; invoices of the term excluding WRITTEN_OFF → balance = totalCents − discountCents − paidCents; oldest unpaid dueDate → daysOverdue, future due dates → null; last non-voided payment on the term's invoices with amount/method; school name). ONE batched `zai()` chat call, `thinking: { type: "disabled" }`, STRICT-JSON system prompt (Ghanaian basic-school bursar, GHS, warm/respectful, "kindly", never "pay up", ≤155 chars, must offer office/MoMo, only verified numbers). `parseJsonLoose`; per-draft validation: studentId membership + trimmed body 1..155 chars. Anything missing/garbled → deterministic `templateDraft()` built from the same numbers (progressive-variant ladder that always fits ≤155). AI outage → all templates, never a dead-end. Returns `{ term, schoolName, drafts: [{ studentId, name, classroom, guardianPhone, balanceCents, daysOverdue, body, source: "ai"|"template" }] }`.
   - `send`: auth `opsAuth(..., { perms: ["sms.send", "fees.view"] })` (any-of, matching the codebase's opsAuth convention). Body `{ messages: [{ studentId, body }] }` capped 20, duplicates silently deduped. Re-verifies each learner belongs to schoolId and has a guardian phone; body trimmed + capped 320. Calls `sendSms({ ... category: "ARREARS", sentByName: user.fullName })` per family (credits/history/errors handled by the helper). Returns `{ sent, failed: [{ studentId, reason }] }`.
   - `SmsMessage.category` is a free string in the schema (values elsewhere: FEES/ANNOUNCEMENT/ATTENDANCE/RESULTS/PAYMENT/STAFF) → used `"ARREARS"` per task instruction.
2. **`src/components/modules/fees.tsx`** (arrears tab only + appended component)
   - `arrearsFamilies` memo: `overdue` invoices rolled up to one row per family (summed balance, oldest dueDate), sorted by balance desc — feeds the picker.
   - Toolbar: "AI outreach" button (Sparkles icon, gated on `canAny(perms, ["sms.send","fees.view"])`, disabled when no arrears) beside the existing CSV-import button in the arrears card header.
   - `AiOutreachDialog` (appended at end of file): Step 1 pick (checkbox list w/ name, class, balance, days overdue, phone warning; default top-10 by balance; Top 20/Clear helpers; >20 blocks drafting); Step 2 review (one editable Textarea per family prefilled with the AI draft or fallback, char count n/155 with over-limit warning + "will send as 2 SMS", AI/template + no-phone badges, loading spinner + inline error state); Step 3 send ("Send N SMS" → toast `X SMS sent, Y failed` with per-family failure reasons → close → `load(termId ?? undefined)` reload, matching the tab's existing pattern). Dialog content `max-h-[85vh] overflow-y-auto nice-scroll`, inner lists `max-h-80`/`max-h-[55vh]` scrollable. Only shadcn pieces already imported in fees.tsx (Dialog, Checkbox, Textarea, Button, Badge, Loader2, Send) + one new lucide icon (Sparkles).

## Adaptations / decisions
- **Optional `termId` on draft** (defaults to current term): the fees tab has a term selector; passing the tab's term keeps the drafts' numbers identical to the chase-list on screen. The termId is re-verified school-side (`academicYear: { schoolId }`); a foreign id simply falls back to balance 0 facts.
- **Send perms are any-of** (`["sms.send","fees.view"]`) because `opsAuth.perms` is documented any-of and every other ops route passes multi-perm lists the same way; implemented exactly as the task prescribed the call.
- Days-overdue only counted for unpaid invoices with a past due date (0/future → null) so the AI never says "0 days overdue"; template drops the overdue clause when null.
- "GHS 246.00" spelling (per the task's template example) instead of fmtCedi's "₵246.00" — clearer in SMS text.
- Draft silently drops studentIds that don't resolve to an ACTIVE enrollment in the school (send re-verifies anyway and reports a reason per failure).

## Verification
- `bun run lint` — clean, zero findings.
- `bunx tsc --noEmit` — clean (whole project).
- dev.log tail healthy (GET / 200). Could not curl port 3000 from the build shell (dev server runs outside this shell's netns) — relied on tsc + eslint.
- No tests written (per instructions).
