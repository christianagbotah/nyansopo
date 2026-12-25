// vps-sql.ts — run SQL on the Nyansapo production Postgres (127.0.0.1:55470)
// without any shell-quoting pitfalls: the SQL is base64-encoded locally and
// decoded on the VPS into a temp file which psql -f consumes, so single
// quotes, dollar signs and backslashes in SQL never pass through a shell.
//
// Usage: bun scripts/sshop/vps-sql.ts <dbname> < sql-file
//   (SQL also accepted from argv[2] when no stdin is piped)
// DB credentials come from the DATABASE_URL/CONTROL_DATABASE_URL lines of
// /home/lightworld/private/nyansapo/production.env on the box itself.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const [dbName, inlineSql] = process.argv.slice(2);
if (!dbName) {
  console.error("usage: bun scripts/sshop/vps-sql.ts <nyansapo|nyansapo_control|nyansapo_t_xxx> [sql]");
  process.exit(2);
}

let sql = inlineSql ?? "";
if (!sql) {
  // read piped stdin
  try {
    sql = readFileSync(0, "utf8");
  } catch {
    sql = "";
  }
}
if (!sql.trim()) {
  console.error("no SQL provided (pipe a file or pass as argument)");
  process.exit(2);
}

const which = dbName === "nyansapo_control" ? "^CONTROL_DATABASE_URL=" : "^DATABASE_URL=";
const b64 = Buffer.from(sql, "utf8").toString("base64"); // = padding is shell-safe unquoted

// Only shell-safe tokens below (alnum, / , + , = , - , _ , . , quotes only
// around grep patterns). The SQL travels inside the base64 blob.
const remote = [
  `URL=$(grep -m1 "${which}" /home/lightworld/private/nyansapo/production.env | cut -d= -f2-)`,
  `PW=$(printf "%s" "$URL" | sed -n "s|postgresql://[^:]*:\\([^@]*\\)@.*|\\1|p")`,
  `export PGPASSWORD="$PW"`,
  `printf %s ${b64} | base64 -d > /tmp/.vps-sql.$$`,
  `psql -h 127.0.0.1 -p 55470 -U nyansapo -d ${dbName} -v ON_ERROR_STOP=1 -f /tmp/.vps-sql.$$`,
  `rc=$?; rm -f /tmp/.vps-sql.$$; exit $rc`,
].join(" && ");

const r = spawnSync("bun", [`${import.meta.dir}/ssh.ts`, "root@163.245.212.15", remote], {
  stdio: "inherit",
  timeout: 110_000,
});
process.exit(r.status ?? 1);
