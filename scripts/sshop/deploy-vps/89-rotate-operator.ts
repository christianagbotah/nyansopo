// 89-rotate-operator.ts — one-shot: rotate the platform operator password.
//
// The 2026-12-24 bootstrap (86-cloudflare-keys.ts) rotated the operator off
// the demo password with a random value that was printed once and never
// escrowed — it is unrecoverable. This script rotates it AGAIN to a fresh
// random value and escrows it root-only on the box
// (/etc/lightworld/credentials/nyansapo-operator-password, mode 600).
// Delete that file once the operator has signed in and set their own
// password from Profile & Security.
//
// Run AS ROOT from the deployment tree:
//   cd /home/lightworld/webapps/nyansapo && sudo bun scripts/sshop/deploy-vps/89-rotate-operator.ts
//
// Env (read from /home/lightworld/private/nyansapo/production.env when unset):
//   DATABASE_URL
import { readFileSync, writeFileSync, chmodSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../../../src/lib/password";
import { randomBytes } from "node:crypto";

const PROD_ENV = "/home/lightworld/private/nyansapo/production.env";
const ESCROW = "/etc/lightworld/credentials/nyansapo-operator-password";
const OPERATOR_EMAIL = "nyansapo@lightworldtech.com"; // alias `lightworld` in the control DB

function readEnv(path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m) out[m[1]] = m[2];
  }
  return out;
}

function die(msg: string): never {
  console.error(`FATAL: ${msg}`);
  process.exit(1);
}

const prod = readEnv(PROD_ENV);
const DATABASE_URL = process.env.DATABASE_URL ?? prod.DATABASE_URL ?? die("DATABASE_URL not found");

const db = new PrismaClient({ datasources: { db: { url: DATABASE_URL } } });

async function main() {
  const operator = await db.user.findUnique({ where: { email: OPERATOR_EMAIL } });
  if (!operator || operator.role !== "SYSTEM_ADMIN") die(`platform operator ${OPERATOR_EMAIL} (SYSTEM_ADMIN) not found`);

  const pw = randomBytes(15).toString("base64url"); // ~20 chars, unguessable
  await db.user.update({
    where: { id: operator.id },
    data: { password: await hashPassword(pw), failedLogins: 0, lockedUntil: null },
  });

  writeFileSync(ESCROW, `${pw}\n`, { mode: 0o600 });
  chmodSync(ESCROW, 0o600); // umask-proof the escrow file

  console.log("platform operator rotated:", OPERATOR_EMAIL);
  console.log("alias: lightworld (nyansapoadmin.lightworldtech.com accepts username or email)");
  console.log(`NEW OPERATOR PASSWORD: ${pw}`);
  console.log(`(escrowed root-only at ${ESCROW} — delete it once the operator sets their own)`);
}

main()
  .catch((e) => die(e.message))
  .finally(() => db.$disconnect());
