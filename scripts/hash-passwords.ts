// ── wave 82: hash every legacy plaintext password in the users table ──
// Before wave 82 the login route compared passwords verbatim, so every
// stored password was plaintext. The login route now upgrades accounts
// transparently on their next good login; this script does the same
// conversion in bulk (idempotent — rows already carrying the `scrypt$`
// prefix are skipped) so no plaintext ever survives on disk.
//
// usage: DATABASE_URL='postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public' bun scripts/hash-passwords.ts
import { PrismaClient } from "@prisma/client";
import { hashPassword, isHashed } from "../src/lib/password";

const db = new PrismaClient();

async function main() {
  const users = await db.user.findMany({
    where: { password: { not: { startsWith: "scrypt$" } } },
    select: { id: true, email: true, password: true },
  });
  console.log(`legacy plaintext passwords to hash: ${users.length}`);
  let hashed = 0;
  for (const u of users) {
    if (isHashed(u.password)) continue; // raced with a live login upgrade
    await db.user.update({ where: { id: u.id }, data: { password: await hashPassword(u.password) } });
    hashed += 1;
  }
  const remaining = await db.user.count({ where: { password: { not: { startsWith: "scrypt$" } } } });
  console.log(`hashed ${hashed} password(s); remaining plaintext rows: ${remaining}`);
  if (remaining > 0) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
