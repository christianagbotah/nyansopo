import { z } from "zod";

/* ── Production readiness · server env validation ───────────────────────
 * One authoritative pass over server-side env, shared by:
 *   · src/instrumentation.ts (fail-fast at server boot in production)
 *   · scripts/check-prod.mjs stays as the pre-deploy CLI gate — the two
 *     agree by construction because both read the issues returned here.
 *
 * Design rules:
 *   · NO secrets are logged or exported — only variable names + advice.
 *   · In production, fatal issues crash the boot with an actionable
 *     message (better than silently running with ephemeral session keys,
 *     which would log every user out on each restart).
 *   · In development the same issues are only warned (the sandbox dev
 *     script injects its own SESSION_SECRET, so nothing warns in practice).
 * ────────────────────────────────────────────────────────────────────── */

export type EnvIssue = { level: "fatal" | "warn"; name: string; msg: string };

const ProdServerEnv = z.object({
  DATABASE_URL: z
    .string()
    .regex(/^postgresql:\/\//, "must be a postgresql:// URL"),
  CONTROL_DATABASE_URL: z
    .string()
    .regex(/^postgresql:\/\//, "must be a postgresql:// URL — the SaaS control plane cannot fall back to the sandbox cluster"),
  SESSION_SECRET: z
    .string()
    .min(24, "must be a fresh 32+ char random secret (openssl rand -base64 32)")
    .refine((v) => !v.includes("sandbox-dev"), "is still the sandbox dev value"),
  AUTH_TRUST_HEADER: z.string().optional(),
  ALLOW_INSECURE_TRUST_HEADER: z.string().optional(),
  PUBLIC_APP_BASE_URL: z.string().optional(),
  SETTINGS_SECRET: z.string().optional(),
});

export function collectEnvIssues(
  env: Record<string, string | undefined> = process.env,
  nodeEnv: string | undefined = process.env.NODE_ENV
): EnvIssue[] {
  const issues: EnvIssue[] = [];
  const isProd = nodeEnv === "production";

  if (isProd) {
    const parsed = ProdServerEnv.safeParse({
      DATABASE_URL: env.DATABASE_URL,
      CONTROL_DATABASE_URL: env.CONTROL_DATABASE_URL,
      SESSION_SECRET: env.SESSION_SECRET,
      AUTH_TRUST_HEADER: env.AUTH_TRUST_HEADER,
      ALLOW_INSECURE_TRUST_HEADER: env.ALLOW_INSECURE_TRUST_HEADER,
      PUBLIC_APP_BASE_URL: env.PUBLIC_APP_BASE_URL,
      SETTINGS_SECRET: env.SETTINGS_SECRET,
    });
    if (!parsed.success) {
      for (const p of parsed.error.issues) {
        issues.push({
          level: "fatal",
          name: String(p.path[0] ?? "env"),
          msg: `SESSION/DATABASE check failed: ${p.message}`,
        });
      }
    }
    if (env.AUTH_TRUST_HEADER === "1" && env.ALLOW_INSECURE_TRUST_HEADER !== "1") {
      issues.push({
        level: "fatal",
        name: "AUTH_TRUST_HEADER",
        msg: "AUTH_TRUST_HEADER=1 lets any client impersonate any user — remove it behind a real reverse proxy",
      });
    }
    if (!env.PUBLIC_APP_BASE_URL) {
      issues.push({
        level: "warn",
        name: "PUBLIC_APP_BASE_URL",
        msg: "not set — SMS/portal deep links will fall back to relative paths",
      });
    }
  } else if (!env.DATABASE_URL?.startsWith("postgresql")) {
    issues.push({
      level: "warn",
      name: "DATABASE_URL",
      msg: "missing or not postgresql — the app cannot reach its database",
    });
  }

  return issues;
}
