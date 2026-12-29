"use strict";
const {readFileSync}=require("node:fs");
const {parseCatalog}=require("./capture.cjs");
const picks=require("../src/tour-picks.js");
const passes=require("../src/device-passes.js");
const ranked=require("../tracking/verified-posts.json");
const references=require("../tracking/reference-posts.json");
const retired=new Set(picks.arcade);

// Join by stable ID at export. A secondary post supplies attribution only.
// It must never change the selected ranking post, launch URL or review.
function withCreatorPosts(world){
  const urls=[ranked[world.id],references[world.id]];
  const posts=[...new Set(urls.filter(url=>url && url!==world.post && url!==world.evidence?.url))];
  return posts.length ? {...world,creatorPosts:posts} : world;
}
// Keep editorial credits outside the signed-off launch and renewal records.
const hostedModels=require("../tracking/hosted-models.json");
function supplement(world){
  const credit=hostedModels[world.id];
  if(!credit || credit.url!==world.url)return withCreatorPosts(world);
  return {...withCreatorPosts(world),model:credit.model,modelSource:credit.source,
    sources:[...new Set([...(world.sources||[]),credit.source])]};
}
const keep=row=>!retired.has(row.id??row);
function publicCatalog(){
  const catalog=parseCatalog(readFileSync(require.resolve("../data/catalog.js"),"utf8"));
  catalog.worlds=catalog.worlds.filter(keep).map(withCreatorPosts);
  catalog.featured=catalog.featured.filter(keep);
  return catalog;
}
function publicFiles(){
  const catalog=publicCatalog();
  const worlds=require("../src/hosted-list.js").filter(keep).map(game=>
    game.supplement ? {...game,supplement:supplement(game.supplement)} : game
  );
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
