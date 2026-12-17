/* ── Wave 140 · Staff appraisal core — the GES seven criteria ───────────
 * One shared definition so the API, the console UI, the staff-hub
 * self-service tab and the seed all score the same way:
 *   preparation (15) · competence (20) · punctuality (15) · learner
 *   performance (15) · professional development (10) · conduct (15) ·
 *   school-community life (10)  →  weighted mean 1.00–5.00 → band.
 * Auto-signals (biometric punctuality/attendance, NTC CPD points) are
 * computed from live data — they inform the head's judgement, they
 * never replace it.
 * ─────────────────────────────────────────────────────────── */

export type CriterionKey =
  | "preparation" | "competence" | "punctuality" | "learners"
  | "development" | "conduct" | "community";

export type ScoreMap = Partial<Record<CriterionKey, number>>;

export const APPRAISAL_CRITERIA: { key: CriterionKey; label: string; weight: number; hint: string }[] = [
  { key: "preparation", label: "Preparation & planning", weight: 15, hint: "Schemes of work, lesson notes, records of work kept current" },
  { key: "competence", label: "Professional competence", weight: 20, hint: "Subject mastery, delivery, assessment practices" },
  { key: "punctuality", label: "Punctuality & attendance", weight: 15, hint: "On post by 08:00 — biometric signals assist" },
  { key: "learners", label: "Learner performance", weight: 15, hint: "Learners' progress and outcomes in the subjects taught" },
  { key: "development", label: "Professional development", weight: 10, hint: "CPD activities and NTC points — the CPD log assists" },
  { key: "conduct", label: "Conduct & relationships", weight: 15, hint: "With learners, colleagues, parents and management" },
  { key: "community", label: "School community life", weight: 10, hint: "Extra-curricular work, duties, committees" },
];

export const APPRAISAL_STATUSES = ["DRAFT", "SUBMITTED", "REVIEWED", "ACKNOWLEDGED"] as const;
export type AppraisalStatus = (typeof APPRAISAL_STATUSES)[number];

/** Human labels for statuses (chips, print form). */
export const STATUS_LABEL: Record<string, string> = {
  DRAFT: "Self-assessment pending",
  SUBMITTED: "Awaiting head's review",
  REVIEWED: "Reviewed — awaiting sign-off",
  ACKNOWLEDGED: "Signed off",
};

/** Parse a stored JSON score string into a safe ScoreMap (1–5 ints only). */
export function parseScores(raw: string | null | undefined): ScoreMap {
  if (!raw) return {};
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>;
    const out: ScoreMap = {};
    for (const c of APPRAISAL_CRITERIA) {
      const v = Number(obj[c.key]);
      if (Number.isFinite(v) && v >= 1 && v <= 5) out[c.key] = Math.round(v);
    }
    return out;
  } catch {
    return {};
  }
}

/** All seven criteria scored? (self-assessment may be submitted) */
export function scoresComplete(scores: ScoreMap): boolean {
  return APPRAISAL_CRITERIA.every((c) => scores[c.key] != null);
}

/** Weighted overall rating 1.00–5.00 — 2dp. */
export function weightedRating(scores: ScoreMap): number | null {
  if (!scoresComplete(scores)) return null;
  const total = APPRAISAL_CRITERIA.reduce((s, c) => s + (scores[c.key] ?? 0) * c.weight, 0);
  return Math.round((total / 100) * 100) / 100;
}

export type Band = "OUTSTANDING" | "VERY_GOOD" | "GOOD" | "AVERAGE" | "NEEDS_IMPROVEMENT";

export const BAND_LABEL: Record<Band, string> = {
  OUTSTANDING: "Outstanding",
  VERY_GOOD: "Very good",
  GOOD: "Good",
  AVERAGE: "Average",
  NEEDS_IMPROVEMENT: "Needs improvement",
};

export function bandFor(rating: number | null): Band | null {
  if (rating == null) return null;
  if (rating >= 4.5) return "OUTSTANDING";
  if (rating >= 3.5) return "VERY_GOOD";
  if (rating >= 2.5) return "GOOD";
  if (rating >= 1.5) return "AVERAGE";
  return "NEEDS_IMPROVEMENT";
}
