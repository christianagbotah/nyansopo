// native-module smoke test for the VPS checkout (run with `bun load-test.js`).
// ESM imports on purpose — the repo lints require() out and this file must
// stay require-free while still exercising the native entry points.
import Database from "better-sqlite3";
import sharp from "sharp";

const d = new Database(":memory:");
d.exec("select 1");
await sharp({ create: { width: 4, height: 4, channels: 3, background: "red" } })
  .png()
  .toBuffer();
console.log("SQLITE3-PREBUILD-LOADS-OK");
console.log("SHARP-LOADS-OK");
process.exit(0);
