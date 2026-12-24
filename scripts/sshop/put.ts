// Upload a file over SFTP (userspace ssh2).
// Usage: bun scripts/sshop/put.ts <user@host> <local-file> <remote-path>
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "ssh2";

const KEY_PATH = join(import.meta.dir, "..", "..", ".zscripts", "sshop", "id_ed25519.openssh");

const [target, local, remote] = process.argv.slice(2);
if (!target || !local || !remote) {
  console.error("usage: bun scripts/sshop/put.ts <user@host> <local-file> <remote-path>");
  process.exit(2);
}
const [user, host] = target.includes("@") ? target.split("@") : ["root", target];
const privateKey = readFileSync(KEY_PATH, "utf8");

const conn = new Client();
conn
  .on("ready", () => {
    conn.sftp((err, sftp) => {
      if (err) {
        console.error("sftp error:", err.message);
        process.exit(1);
      }
      sftp.fastPut(local, remote, (err2) => {
        if (err2) {
          console.error("upload failed:", err2.message);
          process.exit(1);
        }
        console.log(`uploaded: ${local} -> ${user}@${host}:${remote}`);
        conn.end();
      });
    });
  })
  .on("error", (e: Error) => {
    console.error("ssh error:", e.message);
    process.exit(1);
  })
  .connect({ host, port: 22, username: user, privateKey, readyTimeout: 20000 });
