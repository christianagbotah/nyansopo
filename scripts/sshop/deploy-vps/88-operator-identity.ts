// 88-operator-identity.ts — one-shot identity migration (supersedes
// 87-rename-operator.ts): the platform operator account becomes
// nyansapo@lightworldtech.com, reachable at the platform console by BOTH the
// bare username "lightworld" (a control-plane OperatorAlias) and the email.
// The already-rotated password survives — only the identity is remapped.
//
// Run with DATABASE_URL + CONTROL_DATABASE_URL set
// (VPS: both from /home/lightworld/private/nyansapo/production.env, cwd =
// /home/lightworld/webapps/nyansapo, after `prisma generate` for BOTH
// schemas so src/generated/control knows the OperatorAlias model).
import { PrismaClient } from "@prisma/client";
import { PrismaClient as ControlClient } from "../../../src/generated/control";

const db = new PrismaClient();
const control = new ControlClient();
const NEW = "nyansapo@lightworldtech.com";
const LEGACY = ["platform@nyansapo.gh", "lightworld@nyansapoadmin.lightworldtech.com"];

async function main() {
  for (const old of LEGACY) {
    const legacy = await db.user.findUnique({ where: { email: old } });
    if (legacy) {
      await db.user.update({
        where: { id: legacy.id },
        data: { email: NEW, fullName: "Lightworld Platform Admin", title: "Lightworld Platform Admin — Nyansapo" },
      });
      console.log(`renamed: ${old} → ${NEW} (password preserved)`);
    }
  }
  const existing = await db.user.findUnique({ where: { email: NEW } });
  console.log(existing ? `operator ok: ${NEW} (role=${existing.role})` : `WARN: no operator account at ${NEW}`);

  await control.operatorAlias.upsert({
    where: { username: "lightworld" },
    create: { username: "lightworld", email: NEW, name: "Lightworld Platform Admin" },
    update: { email: NEW, name: "Lightworld Platform Admin" },
  });
  console.log("operator alias ok: lightworld → " + NEW);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await db.$disconnect(); await control.$disconnect(); });
