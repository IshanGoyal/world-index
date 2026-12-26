"use strict";
const fs=require("node:fs");
const path=require("node:path");
const {capture,parseCatalog,urlFor}=require("./capture.cjs");
const art=require("../play/art.js");

function select(catalog,selected,batch) {
  if(!Number.isInteger(batch) || batch<0 || batch>=6 || !Array.isArray(selected) || selected.length>54)throw Error("Invalid review selection");
  const ids=selected.map(w=>typeof w==="string"?w:w.id);
  if(new Set(ids).size!==ids.length)throw Error("Repeated review ID");
  const byID=new Map(catalog.worlds.map(w=>[w.id,w]));
  return ids.filter((_,i)=>i%6===batch).map(id=>{
    const world=byID.get(id);
    if(!world)throw Error("Unknown review ID");
    const missing=!art.path(world,catalog.featured);
    return {id, url:urlFor(world.url).href,missing,probe:!missing,slow:true};
  });
}
async function main(){
  const file=relative=>fs.readFileSync(path.resolve(__dirname,"..",relative),"utf8");
  const list=select(parseCatalog(file("data/catalog.js")),JSON.parse(file("review/retry.json")),Number(process.argv[2]));
  if(!list.length)return;
  await capture(list,375000);
}
module.exports={select};
if(require.main===module)main().catch(()=>{console.error("Selected review failed");process.exitCode=1;});
