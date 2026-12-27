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

// Each visit has a deadline. Bound each worker independently so a slow
// first page cannot consume the time reserved for the rest of a large import.
function batches(list) {
  const groups=[];
  for(let i=0;i<list.length;i+=20)groups.push(list.slice(i,i+20));
  return groups;
}

// Revisit a rotating slice of recent titles, without re-requesting reviewed
// covers. Start a new rotation automatically when the latest batch changes.
function retry(catalog,week) {
  if(!catalog.latest)return [];
  const pending=catalog.worlds.filter(w=>w.added===catalog.latest &&
    !art.path(w,catalog.featured) && !w.contentAdvisory && !w.interstitial &&
    !w.unconfirmed && (!w.status || w.status==="published"));
  return pending.slice(0,8).map((_,i)=>{
    const w=pending[(week*8+i)%pending.length];
    return {id:w.id,url:w.url,missing:true,probe:false,slow:true};
  });
}

async function main() {
  const read = file => parseCatalog(fs.readFileSync(path.resolve(__dirname,"..",file),"utf8"));
  const after=read("data/catalog.js");
  const weekly=process.env.GITHUB_EVENT_NAME==="schedule";
  const list=weekly?retry(after,Math.floor(Date.now()/604800000)):
    delta(read("test-results/baseline/data/catalog.js"),after);
  const groups=batches(list);
  if(process.argv[2]==="--count"){
    console.log("count="+list.length);
    console.log("batches="+JSON.stringify(groups.map((_,i)=>i)));
    return;
  }
  if(process.argv[2]==="--batch"){
    const index=Number(process.argv[3]);
    if(!Number.isInteger(index) || !groups[index])throw Error("Unknown capture batch");
    return capture(groups[index],420000);
  }
  if(list.length)await capture(list);
}
module.exports = {parseCatalog, delta, batches, retry};
if (require.main === module) main().catch(()=>{
  console.error("Unable to compare the two catalogs or run the capture job.");
  process.exitCode = 1;
});
