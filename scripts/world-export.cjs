"use strict";
const {readFileSync}=require("node:fs");
const {parseCatalog}=require("./capture.cjs");
const picks=require("../src/tour-picks.js");
const passes=require("../src/device-passes.js");
const retired=new Set(picks.arcade);
const keep=row=>!retired.has(row.id??row);
function publicCatalog(){
  const catalog=parseCatalog(readFileSync(require.resolve("../data/catalog.js"),"utf8"));
  catalog.worlds=catalog.worlds.filter(keep);
  catalog.featured=catalog.featured.filter(keep);
  return catalog;
}
function publicFiles(){
  const catalog=publicCatalog();
  const worlds=require("../src/hosted-list.js").filter(keep);
  // Only possible share targets belong in the common payload. Other
  // entries carry their own ID and path on their static page.
  const {slugs}=require("./world-links.cjs").worldLinks(catalog,retired);
  const links=Object.fromEntries(worlds.filter(w=>slugs[w.id]).map(w=>[w.id,slugs[w.id]]));
  const policy={};
  for(const device of ["desktop","touch"]){
    if(!picks[device].every(keep))throw Error("Retired listing in shuffle");
    policy[device]=Object.fromEntries(Object.entries(passes[device]).filter(([id])=>keep(id)));
  }
  const js=(name,value)=>'"use strict";\nconst '+name+' = '+JSON.stringify(value)+';\n';
  return new Map([
    ["data/catalog.js",js("catalog",catalog)],
    ["src/hosted-list.js",js("HostedList",worlds)],
    ["src/tour-picks.js",js("TourPicks",{desktop:picks.desktop,touch:picks.touch,links})],
    ["src/device-passes.js",js("DevicePasses",policy)]
  ]);
}
module.exports={publicCatalog,publicFiles,retired};
