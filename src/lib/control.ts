import { PrismaClient as ControlClient } from "@/generated/control";

/* ── Wave 111 · SaaS control plane client ────────────────────────────────
 * One PrismaClient against the platform's control database
 * (nyansapo_control): plans, tenants, the email→tenant login index. Lives
 * on globalThis like the main client so hot reloads keep a single instance.
 * ──────────────────────────────────────────────────────────────────── */

export const CONTROL_DB_URL =
  process.env.CONTROL_DATABASE_URL ?? "postgresql://nyansapo@127.0.0.1:5433/nyansapo_control?schema=public";

const globalForControl = globalThis as unknown as { control: ControlClient | undefined };

export const control: ControlClient =
  globalForControl.control ??
  new ControlClient({
    datasources: { db: { url: CONTROL_DB_URL } },
    log: ["error", "warn"],
  });

if (process.env.NODE_ENV !== "production") globalForControl.control = control;

export type PlanLite = {
  code: string;
  name: string;
  description: string;
  pricePerStudentPerTermCents: number;
  maxStudents: number | null;
  trialDays: number;
  moduleCodes: string[];
  features: string[];
};

/** Parse a Plan row into its typed shape (moduleCodes/features are JSON strings). */
export function parsePlan(p: {
  code: string;
  name: string;
  description: string;
  pricePerStudentPerTermCents: number;
  maxStudents: number | null;
  trialDays: number;
  moduleCodes: string;
  features: string;
}): PlanLite {
  const list = (raw: string): string[] => {
    try {
      const v = JSON.parse(raw);
      return Array.isArray(v) ? v.map(String) : [];
    } catch {
      return [];
    }
  };
  return {
    code: p.code,
    name: p.name,
    description: p.description,
    pricePerStudentPerTermCents: p.pricePerStudentPerTermCents,
    maxStudents: p.maxStudents,
    trialDays: p.trialDays,
    moduleCodes: list(p.moduleCodes),
    features: list(p.features),
  };
}
