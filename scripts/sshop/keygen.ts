// Generate the ed25519 VPS deploy keypair (OpenSSH private key format).
// Private -> .zscripts/sshop/id_ed25519.openssh (600, git-ignored).
// Prints the authorized_keys line to add on the VPS.
// Refuses to overwrite an existing key unless you delete it first.
import { generateKeyPairSync } from "node:crypto";
import { writeFileSync, chmodSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";

const KEY_PATH = join(import.meta.dir, "..", "..", ".zscripts", "sshop", "id_ed25519.openssh");
if (existsSync(KEY_PATH)) {
  console.error("refusing to overwrite existing key:", KEY_PATH);
  console.error("delete it first if you really want a NEW key (then re-add the public line on the VPS)");
  process.exit(1);
}

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const pubDer = publicKey.export({ format: "der", type: "spki" }) as Buffer;
const pub = pubDer.subarray(pubDer.length - 32);
const privPkcs8 = privateKey.export({ format: "der", type: "pkcs8" }) as Buffer;
const seed = privPkcs8.subarray(privPkcs8.length - 32);
if (pub.length !== 32 || seed.length !== 32) throw new Error("unexpected ed25519 DER sizes");

// ssh wire helpers
const sshString = (b: Buffer | string) => {
  const buf = Buffer.isBuffer(b) ? b : Buffer.from(b);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(buf.length);
  return Buffer.concat([len, buf]);
};
const u32 = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
const pubBlob = Buffer.concat([sshString("ssh-ed25519"), sshString(pub)]);

// private section (unencrypted, cipher/kdf "none") — RFC 8709 / PROTOCOL.key
const check = Buffer.alloc(4);
check.writeUInt32BE(Math.floor(Math.random() * 0xffffffff));
const priv64 = Buffer.concat([seed, pub]);
let inner = Buffer.concat([
  check,
  check,
  sshString("ssh-ed25519"),
  sshString(pub),
  sshString(priv64),
  sshString("nyansapo-deploy"),
]);
const padLen = 8 - (inner.length % 8) || 8;
inner = Buffer.concat([inner, Buffer.from(Array.from({ length: padLen }, (_, i) => i + 1))]);

const openssh = Buffer.concat([
  Buffer.from("openssh-key-v1\0"),
  sshString("none"),
  sshString("none"),
  sshString(Buffer.alloc(0)),
  u32(1),
  sshString(pubBlob),
  sshString(inner),
]);
const body = openssh.toString("base64").replace(/(.{70})/g, "$1\n");
const pem = `-----BEGIN OPENSSH PRIVATE KEY-----\n${body}\n-----END OPENSSH PRIVATE KEY-----\n`;

mkdirSync(dirname(KEY_PATH), { recursive: true });
writeFileSync(KEY_PATH, pem, { mode: 0o600 });
chmodSync(KEY_PATH, 0o600);

console.log("key written:", KEY_PATH);
console.log(`ssh-ed25519 ${pubBlob.toString("base64")} nyansapo-deploy`);
