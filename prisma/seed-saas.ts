/* ── Wave 90 · SaaS seed — billing plans + platform operator account ───────
 * Run: bun run seed:saas   (idempotent — upserts only)
 * ──────────────────────────────────────────────────────────────────────── */
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";

const db = new PrismaClient();

const PLAN_BULLETS: Record<string, string[]> = {
  starter: ["Full school management suite", "Attendance, grades & report sheets", "Fee invoicing & receipts (up to 300 students)", "Parent portal + SMS", "Email support"],
  growth: ["Everything in Starter", "Unlimited students & branches", "MoMo / Paystack / Flutterwave live collections", "AI assistant, exam studio & office suite", "Siren bell system + offline sync", "Priority WhatsApp support"],
  association: ["Everything in Growth", "Association / network console", "Multi-school analytics & compliance radar", "Onboarding & data migration for member schools", "Dedicated account manager"],
};

async function main() {
  const plans = [
    { code: "starter", name: "Starter", description: "Single school getting started", price: 600, trialDays: 30, max: 300, order: 1 },
    { code: "growth", name: "Growth", description: "The full Nyansapo, unlimited", price: 1200, trialDays: 30, max: null, order: 2 },
    { code: "association", name: "Association", description: "School groups & networks", price: 2500, trialDays: 45, max: null, order: 3 },
  ];
  for (const p of plans) {
    await db.saasPlan.upsert({
      where: { code: p.code },
      create: {
        code: p.code, name: p.name, description: p.description,
        pricePerStudentPerTermCents: p.price, trialDays: p.trialDays, maxStudents: p.max,
        features: JSON.stringify(PLAN_BULLETS[p.code] ?? []), sortOrder: p.order,
      },
      update: { name: p.name, description: p.description, pricePerStudentPerTermCents: p.price, trialDays: p.trialDays, features: JSON.stringify(PLAN_BULLETS[p.code] ?? []) },
    });
    console.log(`plan ready: ${p.code} — ₵${(p.price / 100).toFixed(2)}/student/term`);
  }

  // The platform operator — username "lightworld" at the dedicated platform
  // console host (nyansapoadmin.lightworldtech.com). Deployments seeded before
  // the rename still carry platform@nyansapo.gh: rename that row in place so
  // its (already rotated) password survives.
  const OPERATOR_EMAIL = "lightworld@nyansapoadmin.lightworldtech.com";
  const OPERATOR_NAME = "Lightworld Platform Admin";
  const LEGACY_EMAIL = "platform@nyansapo.gh";
  const legacy = await db.user.findUnique({ where: { email: LEGACY_EMAIL } });
  if (legacy) {
    await db.user.update({
      where: { id: legacy.id },
      data: { email: OPERATOR_EMAIL, fullName: OPERATOR_NAME, title: "Lightworld Platform Admin — Nyansapo" },
    });
    console.log(`platform operator renamed: ${LEGACY_EMAIL} → ${OPERATOR_EMAIL}`);
  }
  const existing = await db.user.findUnique({ where: { email: OPERATOR_EMAIL } });
  if (!existing) {
    await db.user.create({
      data: {
        email: OPERATOR_EMAIL,
        password: await hashPassword("nyansapo"),
        fullName: OPERATOR_NAME,
        phone: "+233 24 000 9000",
        role: "SYSTEM_ADMIN",
        title: "Lightworld Platform Admin — Nyansapo",
      },
    });
    console.log(`platform operator: ${OPERATOR_EMAIL} / nyansapo`);
  } else {
    console.log("platform operator exists");
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
