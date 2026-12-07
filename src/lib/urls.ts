/* ── Wave 100 · Public URLs for guardian notifications ──────────────────────
 * Guardians receive reminders on WhatsApp/SMS and printed letters; when a
 * message can carry a link, it should point at the real statement — the
 * no-login public invoice page (CI3 Public_invoice parity, /invoice/{id}).
 *
 * Server-side rendering needs an absolute origin, which only exists once the
 * operator sets PUBLIC_APP_BASE_URL (the same seam the MoMo payment links
 * already use — HUBTEL_CALLBACK_BASE falls back to it). Without it we return
 * null and callers simply omit the link instead of printing a dead URL:
 * "no link" beats "broken link" every time.
 */
export function publicAppBase(): string | null {
  return (process.env.PUBLIC_APP_BASE_URL || process.env.HUBTEL_CALLBACK_BASE || "").replace(/\/$/, "") || null;
}

/** Absolute URL of the public invoice statement, or null when unconfigurable. */
export function publicInvoiceUrl(invoiceId: string): string | null {
  const base = publicAppBase();
  return base ? `${base}/invoice/${invoiceId}` : null;
}

/** Absolute URL of the per-LEARNER statement of account (all of the current
 *  term's invoices + payments + running balance), or null when unconfigurable. */
export function publicStatementUrl(token: string): string | null {
  const base = publicAppBase();
  return base ? `${base}/statement/${token}` : null;
}
