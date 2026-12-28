"use strict";
const {readFileSync}=require("node:fs");
const {parseCatalog}=require("./capture.cjs");
const picks=require("../src/tour-picks.js");
const passes=require("../src/device-passes.js");
const retired=new Set(picks.arcade);
function publicFiles(){
  const catalog=parseCatalog(readFileSync(require.resolve("../data/catalog.js"),"utf8"));
  const keep=row=>!retired.has(row.id??row);
  catalog.worlds=catalog.worlds.filter(keep);
  catalog.featured=catalog.featured.filter(keep);
  const worlds=require("../src/hosted-list.js").filter(keep);
  const policy={};
  for(const device of ["desktop","touch"]){
    if(!picks[device].every(keep))throw Error("Retired listing in shuffle");
    policy[device]=Object.fromEntries(Object.entries(passes[device]).filter(([id])=>keep(id)));
  }
  const js=(name,value)=>'"use strict";\nconst '+name+' = '+JSON.stringify(value)+';\n';
  return new Map([
    ["data/catalog.js",js("catalog",catalog)],
    ["src/hosted-list.js",js("HostedList",worlds)],
    ["src/tour-picks.js",js("TourPicks",{desktop:picks.desktop,touch:picks.touch})],
    ["src/device-passes.js",js("DevicePasses",policy)]
  ]);
}
module.exports={publicFiles,retired};
