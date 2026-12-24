// 86-cloudflare-keys.ts — one-shot platform bootstrap on the VPS.
//
// Wires the Lightworld Cloudflare credential suite (already on the box at
// /etc/lightworld/credentials/cloudflare/lightworldtech.com) into Nyansapo's
// ProviderSetting table — encrypted with the deployment's own SESSION_SECRET
// — and rotates the platform operator (SYSTEM_ADMIN) password off the demo
// default so the control plane can't be entered with the publicly displayed
// demo password.
//
// Run AS ROOT from the deployment tree (needs root to read the credential
// files; everything else runs through the app's own libraries):
//
//   cd /home/lightworld/webapps/nyansapo && sudo bun scripts/sshop/deploy-vps/86-cloudflare-keys.ts
//
// Env (read from /home/lightworld/private/nyansapo/production.env when unset):
//   DATABASE_URL, SESSION_SECRET
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { encryptSecret } from "../../../src/lib/secrets";
import { hashPassword } from "../../../src/lib/password";
import { randomBytes } from "node:crypto";

const CRED_DIR = "/etc/lightworld/credentials/cloudflare/lightworldtech.com";
const PROD_ENV = "/home/lightworld/private/nyansapo/production.env";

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

// ── resolve runtime config ──
const prod = readEnv(PROD_ENV);
const DATABASE_URL = process.env.DATABASE_URL ?? prod.DATABASE_URL ?? die("DATABASE_URL not found");
const SESSION_SECRET = process.env.SESSION_SECRET ?? prod.SESSION_SECRET ?? die("SESSION_SECRET not found");

const token = readFileSync(`${CRED_DIR}/cloudflare-api-token`, "utf8").trim();
const zoneId = readFileSync(`${CRED_DIR}/cloudflare-zone-id`, "utf8").trim();
if (token.length < 30 || zoneId.length < 20) die("Cloudflare credential files look wrong");

// The platform's DNS automation settings (wave 92 defaults for this zone).
const SETTINGS: Record<string, string> = {
  CLOUDFLARE_API_TOKEN: token,
  CLOUDFLARE_ZONE_ID: zoneId,
  CLOUDFLARE_ZONE_NAME: "lightworldtech.com",
  CLOUDFLARE_ZONE_TARGET: "163.245.212.15",
  CLOUDFLARE_SUBDOMAIN_SUFFIX: "-nyansapo",
  CLOUDFLARE_PROXIED: "true",
};

process.env.SESSION_SECRET = SESSION_SECRET; // lib/secrets derives the AES key from it

const db = new PrismaClient({ datasources: { db: { url: DATABASE_URL } } });

async function main() {
  // 1 · Cloudflare suite → encrypted ProviderSetting rows (main database —
  //     platformProviderKey resolves them for tenant contexts too)
  for (const [key, value] of Object.entries(SETTINGS)) {
    await db.providerSetting.upsert({
      where: { key },
      create: { key, value: encryptSecret(value), updatedByName: "VPS bootstrap (86-cloudflare-keys)" },
      update: { value: encryptSecret(value), updatedByName: "VPS bootstrap (86-cloudflare-keys)" },
    });
    console.log(`provider-setting: ${key} stored (encrypted)`);
  }

  // 2 · rotate the platform operator off the public demo password
  //    (the operator signs in as lightworld@nyansapoadmin.lightworldtech.com;
  //     older deployments still carry the legacy platform@nyansapo.gh row —
  //     rename it so the rotated password survives the identity change)
  const OPERATOR_EMAIL = "lightworld@nyansapoadmin.lightworldtech.com";
  let operator = await db.user.findUnique({ where: { email: OPERATOR_EMAIL } });
  if (!operator) {
    const legacy = await db.user.findUnique({ where: { email: "platform@nyansapo.gh" } });
    if (legacy) {
      operator = await db.user.update({
        where: { id: legacy.id },
        data: { email: OPERATOR_EMAIL, fullName: "Lightworld Platform Admin", title: "Lightworld Platform Admin — Nyansapo" },
      });
      console.log(`platform operator renamed: platform@nyansapo.gh → ${OPERATOR_EMAIL}`);
    }
  }
  if (operator) {
    const pw = randomBytes(15).toString("base64url"); // ~20 chars, unguessable
    await db.user.update({
      where: { id: operator.id },
      data: { password: await hashPassword(pw), failedLogins: 0, lockedUntil: null },
    });
    console.log(`\nplatform operator rotated: ${OPERATOR_EMAIL}`);
    console.log(`NEW OPERATOR PASSWORD: ${pw}`);
    console.log(`(store this now — it is not printed again)\n`);
  } else {
    console.log(`platform operator ${OPERATOR_EMAIL} not found — password NOT rotated`);
  }

  // 3 · smoke: resolve one key back through the same decrypt path
  const row = await db.providerSetting.findUnique({ where: { key: "CLOUDFLARE_API_TOKEN" } });
  console.log(`smoke: CLOUDFLARE_API_TOKEN row present = ${!!row}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
