/* ── Production readiness · boot-time env gate ──────────────────────────
 * Next.js instrumentation hook: runs once when the server process boots,
 * before serving traffic (nodejs runtime only — no edge bundling).
 *
 * Production: fatal env issues abort the boot with an actionable message
 * (fail fast — never serve a school's data with a weak session key).
 * Development: issues are warnings so the sandbox preview keeps working.
 * ────────────────────────────────────────────────────────────────────── */

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { collectEnvIssues } = await import("@/lib/env");
  const issues = collectEnvIssues();

  for (const issue of issues) {
    const line = `[nyansapo:env] ${issue.level.toUpperCase()} ${issue.name}: ${issue.msg}`;
    if (issue.level === "fatal") console.error(line);
    else console.warn(line);
  }

  if (process.env.NODE_ENV === "production") {
    const fatal = issues.filter((i) => i.level === "fatal");
    if (fatal.length) {
      throw new Error(
        `Nyansapo refuses to boot in production — fix ${fatal.length} env issue(s):\n` +
          fatal.map((f) => `  - ${f.name}: ${f.msg}`).join("\n")
      );
    }
  }
}
