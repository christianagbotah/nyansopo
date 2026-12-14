import { NextResponse } from "next/server";
import { z } from "zod";

/* ── Production readiness · API response + body-validation helpers ───────
 * One error shape for the whole API ({ error: string } — the client's
 * src/lib/api.ts reads body.error), and one zod gate for request bodies so
 * malformed JSON / wrong types fail with 400 instead of an unhandled 500.
 *
 * Adoption: public/unauthenticated routes FIRST (auth, onboard) — they face
 * the open internet. Internal tenant routes can adopt incrementally.
 * ────────────────────────────────────────────────────────────────────── */

export function jsonError(error: string, status = 400, headers?: Record<string, string>) {
  return NextResponse.json({ error }, { status, headers });
}

/** Parse + validate a JSON request body against a zod schema.
 *  Returns { ok: true, data } or { ok: false, res } where res is a ready
 *  400 response whose `error` joins all problems with ". " (the copy the
 *  signup UI already renders). */
export async function parseJsonBody<S extends z.ZodType>(
  req: Request,
  schema: S
): Promise<{ ok: true; data: z.infer<S> } | { ok: false; res: NextResponse }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { ok: false, res: jsonError("Invalid request body", 400) };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => i.message).filter(Boolean);
    return { ok: false, res: jsonError(problems.join(". ") || "Invalid request", 400) };
  }
  return { ok: true, data: parsed.data };
}
