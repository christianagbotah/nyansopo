// Remote exec over SSH (userspace ssh2; the sandbox has no openssh client).
// Usage: bun scripts/sshop/ssh.ts <user@host> "<command>"
// Key: .zscripts/sshop/id_ed25519.openssh (see keygen.ts; escrow in cron).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "ssh2";

const KEY_PATH = join(import.meta.dir, "..", "..", ".zscripts", "sshop", "id_ed25519.openssh");

const [target, ...cmd] = process.argv.slice(2);
if (!target || cmd.length === 0) {
  console.error('usage: bun scripts/sshop/ssh.ts <user@host> "<command>"');
  process.exit(2);
}
const [user, host] = target.includes("@") ? target.split("@") : ["root", target];
const privateKey = readFileSync(KEY_PATH, "utf8");

const conn = new Client();
const kill = setTimeout(() => {
  console.error("TIMEOUT after 120s");
  process.exit(3);
}, 120000);

conn
  .on("ready", () => {
    conn.exec(cmd.join(" "), { pty: false }, (err, stream) => {
      if (err) {
        console.error("exec error:", err.message);
        process.exit(1);
      }
      let out = "";
      let errOut = "";
      stream
        .on("data", (d: Buffer) => (out += d))
        .stderr.on("data", (d: Buffer) => (errOut += d));
      stream.on("close", (code: number) => {
        clearTimeout(kill);
        if (out) process.stdout.write(out);
        if (errOut) process.stderr.write(errOut);
        conn.end();
        process.exit(code === 0 ? 0 : 1);
      });
    });
  })
  .on("error", (e: Error) => {
    console.error("ssh error:", e.message);
    clearTimeout(kill);
    process.exit(1);
  })
  .connect({ host, port: 22, username: user, privateKey, readyTimeout: 20000 });
