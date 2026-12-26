"use strict";

const fs = require("node:fs");
const path = require("node:path");
const art = require("../play/art.js");

const {parseCatalog, capture} = require("./capture.cjs");

function delta(before, after) {
  const old = new Map(before.worlds.map(w => [w.id, new URL(w.url).href]));
  const changes = [];
  for (const w of after.worlds) {
    if (old.get(w.id) === new URL(w.url).href) continue;
    const missing = !art.path(w,after.featured);
    // An old approved cover stays live until the new scene has passed review.
    if (old.has(w.id) || missing)
      changes.push({id:w.id, url:w.url, missing, refresh:!missing, probe:false});
  }
  return changes;
}

async function main() {
  const read = file => parseCatalog(fs.readFileSync(path.resolve(__dirname,"..",file),"utf8"));
  const list = delta(read("test-results/baseline/data/catalog.js"), read("data/catalog.js"));
  if (process.argv[2] === "--count") return console.log("count="+list.length);
  if (!list.length) return;
  await capture(list);
}
module.exports = {parseCatalog, delta};
if (require.main === module) main().catch(()=>{
  console.error("Unable to compare the two catalogs or run the capture job.");
  process.exitCode = 1;
});
