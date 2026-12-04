# 87-d3 — Four workflow-gap fixes (payroll, admissions, transport, notifications)

## Files changed

| File | Summary |
|---|---|
| `src/components/modules/payroll.tsx` | Fix 1: "Pay via MoMo" renamed to "Mark run as paid" + honesty dialog (payment reference + date, default today); extracted `PayslipSheet` from the single-slip dialog and added `BulkPayslipsDialog` ("Print all payslips" on PAID runs, one sheet per page via existing `.print-sheet` page-break CSS, results.tsx pattern). |
| `src/app/api/school/[id]/ops/payroll/route.ts` | `pay-run` now accepts `paymentDate` (stored on the existing `paidAt` column) and `paymentReference`; PayrollRun has no reference/marked-by columns so the reference + acting user ride the response as an `audit` object (no schema change). |
| `src/components/modules/admissions.tsx` | Fix 2: Inquiries tab gained per-inquiry "Start admission" (deep-links to the Admit tab with a highlighted inquiry card) and "Decline" (confirm dialog -> decline endpoint -> toast). Fix 3b: transfer decline now opens a reason dialog (Textarea) and sends the reason in the API's `note` field. |
| `src/app/api/admissions/[resource]/route.ts` | Hardened the existing `decline` action with a 404 check + `canOperateSchool` school-scope guard (was an unscoped update-by-id). |
| `src/components/modules/transport.tsx` | Fix 3a: Delete button (destructive ghost) on each route card + `DeleteRouteDialog` confirm; surfaces the API's 400 guard message via toast. |
| `src/app/api/school/[id]/ops/transport/route.ts` | New `delete-route` action: 400-blocked while any ACTIVE rider assignment exists; otherwise clears boardings/trips/assignments/stops then deletes the route (school-scoped). |
| `prisma/schema.prisma` | ONE additive column: `User.notificationsLastReadAt DateTime?` (Fix 4a). |
| `src/app/api/notifications/route.ts` | GET now returns `lastReadAt` from `User.notificationsLastReadAt`; new POST persists the signed-in user's read baseline (same getUser auth pattern). |
| `src/components/notification-bell.tsx` | Fix 4c: keeps a `serverRead` baseline from GET (falls back to localStorage offline), `readBaseline = max(serverRead, lastRead)`, POSTs the timestamp on open (when unread) and on mark-read; localStorage + offline behavior intact. |

## Adaptations / notes

- **Payroll schema untouched**: PayrollRun has no payment-reference or marked-by column, so per the brief the reference + actor are returned in the response (`audit`) and echoed in the toast instead of a schema change. `paidAt` (existing column) carries the chosen payment date.
- **"Start admission" is a deep-link, not wizard prefill**: `AdmissionWizard` accepts only `{ schoolId, onAdmitted }` and admission-wizard.tsx is outside this task's file scope, so the button switches to the Admit tab and pins a highlighted inquiry card (name/class/guardian/phone) above the wizard with a Dismiss button.
- **Inquiry delete skipped**: the admissions API has no delete action for inquiries, so per the brief no delete UI was added.
- **Read baseline is max(server, local)**: the server value participates whenever present (cross-device sync); a newer local value only wins when this device marked items read offline before the sync landed.
- `bun run db:push` applied (User.notificationsLastReadAt). `bun run lint` clean; `tsc --noEmit` shows zero errors in the touched files (49 pre-existing errors in unrelated files: counsel, portal, siren, waec, app-shell).
