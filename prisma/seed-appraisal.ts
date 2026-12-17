/* ── Wave 140 · Staff appraisal demo seed — the GES cycle in action ──────
 * Idempotent: seeds one appraisal period for the demo school with a
 * realistic spread — most staff reviewed and banded, a few submitted
 * awaiting the head's review, a few still drafting their self-assessment,
 * one acknowledged. Deterministic scores per staff (index-derived) keep
 * the demo data stable across reseeds.
 *
 * Run: bun prisma/seed-appraisal.ts   (also part of scripts/reseed-chain.sh) */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient({ datasources: { db: { url: "postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public" } } });

const PERIOD = "2026/27 — Annual";

/** deterministic 1–5 score from a seed + criterion salt */
const sc = (seed: number, salt: number) => 1 + ((seed * 7 + salt * 13) % 5);

function ratingOf(scores: number[], weights: number[]): number {
  const total = scores.reduce((s, v, i) => s + v * weights[i], 0);
  return Math.round((total / weights.reduce((a, b) => a + b, 0)) * 100) / 100;
}
function bandOf(r: number): string {
  if (r >= 4.5) return "OUTSTANDING";
  if (r >= 3.5) return "VERY_GOOD";
  if (r >= 2.5) return "GOOD";
  if (r >= 1.5) return "AVERAGE";
  return "NEEDS_IMPROVEMENT";
}

async function main() {
  const school = await db.school.findFirst({ where: { name: { contains: "Golden" } } });
  if (!school) { console.log("no demo school — skipping"); return; }

  const staff = await db.staff.findMany({
    where: { schoolId: school.id, active: true },
    orderBy: { fullName: "asc" },
  });
  if (!staff.length) { console.log("no staff — skipping"); return; }

  const n = staff.length;
  let created = 0, kept = 0;
  for (let i = 0; i < n; i++) {
    const s = staff[i];
    const existing = await db.staffAppraisal.findUnique({
      where: { schoolId_staffId_periodLabel: { schoolId: school.id, staffId: s.id, periodLabel: PERIOD } },
    });
    if (existing) { kept++; continue; }

    // distribution: first ~60% reviewed, next ~20% submitted, next ~15% draft, remainder acknowledged
    const p = i / n;
    const reviewed = p < 0.6;
    const submitted = !reviewed && p < 0.8;
    const acknowledged = !reviewed && !submitted && p >= 0.95;

    const selfScores = [0, 1, 2, 3, 4, 5, 6].map((k) => Math.min(5, sc(i + 3, k) + 1)); // staff grade themselves kindly (3–5)
    const headScores = [0, 1, 2, 3, 4, 5, 6].map((k) => sc(i, k)); // 1–5 across the spread
    const rating = ratingOf(headScores, [15, 20, 15, 15, 10, 15, 10]);
    const band = bandOf(rating);
    const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000);

    await db.staffAppraisal.create({
      data: {
        schoolId: school.id, staffId: s.id, periodLabel: PERIOD,
        status: acknowledged ? "ACKNOWLEDGED" : reviewed ? "REVIEWED" : submitted ? "SUBMITTED" : "DRAFT",
        selfScores: JSON.stringify(Object.fromEntries(
          ["preparation", "competence", "punctuality", "learners", "development", "conduct", "community"].map((key, k) => [key, selfScores[k]]),
        )),
        selfAchievements: i % 3 === 0 ? "Steady completion of the scheme of work; led remedial classes for struggling learners." : null,
        selfChallenges: i % 4 === 0 ? "Large class sizes and limited teaching and learning materials." : null,
        selfGoals: i % 2 === 0 ? "Complete an NTC-accredited workshop and improve continuous-assessment record keeping." : null,
        headScores: reviewed || acknowledged ? JSON.stringify(Object.fromEntries(
          ["preparation", "competence", "punctuality", "learners", "development", "conduct", "community"].map((key, k) => [key, headScores[k]]),
        )) : null,
        headComment: reviewed || acknowledged ? (rating >= 3.5 ? "A dependable member of staff — keep up the standard and share your practice with colleagues." : "Room to grow: agreed on targeted support and a follow-up review mid-term.") : null,
        rating: reviewed || acknowledged ? rating : null,
        band: reviewed || acknowledged ? band : null,
        attendanceRate: 80 + (i % 4) * 5,
        punctualityRate: 70 + (i % 5) * 6,
        cpdPoints: (i % 3) * 3.5,
        reviewedByName: reviewed || acknowledged ? "Head of School" : null,
        submittedAt: reviewed || submitted || acknowledged ? daysAgo(30 - (i % 10)) : null,
        reviewedAt: reviewed || acknowledged ? daysAgo(20 - (i % 8)) : null,
        acknowledgedAt: acknowledged ? daysAgo(10 - (i % 5)) : null,
      },
    });
    created++;
  }
  console.log(`Appraisal seed complete — ${created} created, ${kept} kept (period "${PERIOD}", ${n} staff) for ${school.name}`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
