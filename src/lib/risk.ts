// Fee-default & disengagement risk engine (deterministic, explainable).
// wave 83 — extended with discipline incidents and term-over-term grade drop,
// and the recommendation is now factor-aware (dominant signal drives the
// action) instead of level-only boilerplate.
export type RiskFactors = {
  arrearsRatio: number;      // outstanding / billed this term
  attendanceRate: number;    // 0..1 (excused/sick days excluded from denominator)
  activeFlags: number;
  academicAvg?: number;      // current-term mean %
  priorTransfers: number;
  disciplineIncidents?: number; // wave 83 — INCIDENT cases in the last 30 days
  gradeDrop?: number;           // wave 83 — prior-term avg minus current-term avg (points)
};

export function computeRiskScore(f: RiskFactors): { score: number; level: "LOW" | "MODERATE" | "HIGH" | "CRITICAL"; recommendation: string } {
  const feePart = Math.min(55, f.arrearsRatio * 55);
  const attPart = Math.min(25, (1 - f.attendanceRate) * 120);
  const flagPart = Math.min(12, f.activeFlags * 8);
  const acadPart = f.academicAvg !== undefined ? Math.min(8, Math.max(0, (60 - f.academicAvg) / 8)) : 2;
  const transferPart = Math.min(5, f.priorTransfers * 2.5);
  const conductPart = Math.min(8, (f.disciplineIncidents ?? 0) * 4);
  const trendPart = Math.min(7, Math.max(0, f.gradeDrop ?? 0) / 3);
  const score = Math.round(Math.min(100, feePart + attPart + flagPart + acadPart + transferPart + conductPart + trendPart));
  const level = score >= 75 ? "CRITICAL" : score >= 50 ? "HIGH" : score >= 25 ? "MODERATE" : "LOW";
  return { score, level, recommendation: factorRecommendation(level, f) };
}

/** Dominant-signal, factor-aware guidance (wave 83): the strongest driver
 *  dictates the first action, secondary drivers are appended. Deterministic —
 *  the AI layer may rephrase but the radar never depends on it. */
export function factorRecommendation(level: string, f: RiskFactors): string {
  const drivers: { weight: number; text: string }[] = [];
  if (f.arrearsRatio >= 0.5) drivers.push({ weight: 60 * f.arrearsRatio, text: "agree a signed payment plan with the guardian and log follow-ups" });
  else if (f.arrearsRatio > 0.05) drivers.push({ weight: 30 * f.arrearsRatio, text: "send a friendly fee reminder and confirm the payment intention" });
  if (f.attendanceRate < 0.75) drivers.push({ weight: 45 * (1 - f.attendanceRate), text: "phone the guardian about the attendance pattern today and monitor the register daily" });
  else if (f.attendanceRate < 0.9) drivers.push({ weight: 20 * (1 - f.attendanceRate), text: "watch the register over the next two weeks" });
  if ((f.gradeDrop ?? 0) >= 10) drivers.push({ weight: 25 + (f.gradeDrop ?? 0), text: "arrange remedial support — the term average has slipped well below last term" });
  if (f.academicAvg !== undefined && f.academicAvg < 50) drivers.push({ weight: 20 + (60 - f.academicAvg) / 2, text: "pair the learner with a subject teacher for extra tuition" });
  if ((f.disciplineIncidents ?? 0) >= 2) drivers.push({ weight: 15 + (f.disciplineIncidents ?? 0) * 5, text: "loop in the guidance & counselling desk on the recent conduct cases" });
  if (f.activeFlags > 0) drivers.push({ weight: 10 + f.activeFlags * 4, text: "review the active flags with the head before the next staff meeting" });

  drivers.sort((a, b) => b.weight - a.weight);
  const lead = drivers.slice(0, 2).map((d) => d.text);
  const opener =
    level === "CRITICAL" ? "Immediate guardian conference required —"
    : level === "HIGH" ? "Contact the guardian this week —"
    : level === "MODERATE" ? "Put on the watch list —"
    : "No action needed — keep encouraging the learner.";
  if (!lead.length) return opener;
  return level === "LOW" ? opener : `${opener} ${lead.join("; ")}.`;
}

export const RISK_COLORS: Record<string, string> = {
  LOW: "#16a34a",
  MODERATE: "#d9a521",
  HIGH: "#ea580c",
  CRITICAL: "#dc2626",
};
