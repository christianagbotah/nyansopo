// 87-rename-operator.ts — one-shot identity migration: the platform operator
// account becomes lightworld@nyansapoadmin.lightworldtech.com (username
// "lightworld" at the platform console host). The rotated password survives.
// Run with DATABASE_URL set (VPS: from /home/lightworld/private/nyansapo/production.env).
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const NEW = "lightworld@nyansapoadmin.lightworldtech.com";
const OLD = "platform@nyansapo.gh";
async function main() {
  const legacy = await db.user.findUnique({ where: { email: OLD } });
  if (legacy) {
    await db.user.update({ where: { id: legacy.id }, data: { email: NEW, fullName: "Lightworld Platform Admin", title: "Lightworld Platform Admin — Nyansapo" } });
    console.log(`renamed: ${OLD} → ${NEW} (password preserved)`);
    return;
  }
  const existing = await db.user.findUnique({ where: { email: NEW } });
  console.log(existing ? `already migrated: ${NEW} (role=${existing.role})` : "no operator account found in this DB");
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
