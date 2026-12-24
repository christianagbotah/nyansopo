const D = require("better-sqlite3");
const d = new D(":memory:");
d.exec("select 1");
const sharp = require("sharp");
sharp({ create: { width: 4, height: 4, channels: 3, background: "red" } }).png().toBuffer().then((buf) => {
  console.log("SQLITE3-PREBUILD-LOADS-OK");
  console.log("SHARP-LOADS-OK");
  process.exit(0);
});
