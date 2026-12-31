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
function creatorPosts(world){
  const urls=[ranked[world.id],references[world.id]];
  return [...new Set(urls.filter(url=>url && url!==world.post && url!==world.evidence?.url))];
}
function withCreatorPosts(world){
  const posts=creatorPosts(world);
  return posts.length ? {...world,creatorPosts:posts} : world;
}
// A renewal hashes the complete approval, including the original supplement.
// Ship display-only fields beside the share links in the same roster bundle.
const hostedModels=require("../tracking/hosted-models.json");
function hostedCredits(worlds){
  const credits={};
  for(const {supplement:w} of worlds){
    if(!w)continue;
    const posts=creatorPosts(w), credit=hostedModels[w.id];
    if(posts.length)credits[w.id]={creatorPosts:posts};
    if(credit && credit.url===w.url){
      const {model, source:modelSource, modelCredit, modelSources, modelNote}=credit;
      credits[w.id]={...credits[w.id],model,modelSource,modelCredit,modelSources,...(modelNote ? {modelNote} : {}),
        sources:[...new Set([...(w.sources||[]),modelSource,...(modelSources||[])])]};
    }
  }
  return credits;
}
const keep=row=>!retired.has(row.id??row);
function publicCatalog(){
  const catalog=parseCatalog(readFileSync(require.resolve("../data/catalog.js"),"utf8"));
  catalog.worlds=catalog.worlds.filter(keep).map(withCreatorPosts);
  catalog.featured=catalog.featured.filter(keep);
  return catalog;
}
function publicDirectory(){
  const catalog=publicCatalog();
  const approvals=require("../src/hosted-list.js").filter(keep);
  const {worlds:listings,slugs}=require("./world-links.cjs").worldLinks(catalog,retired);
  // Publish the same validated additions on the detailed index and in List.
  // Keep display credits separate from the signed playback approvals.
  const credits=hostedCredits(approvals);
  const sources=new Map(approvals.map(a=>[a.id,a.creatorSource]));
  for(const w of listings.slice(catalog.worlds.length)){
    const url=sources.get(w.id);
    const kind=url===w.repo?"repo":url.startsWith("https://x.com/")?"post":
      url.startsWith("https://github.com/ivo/roamhere/")?"directory":"showcase";
    const credit=credits[w.id];
    catalog.worlds.push({...w,...credit,evidence:{kind,url},
      sources:[...new Set([url,w.repo,w.post,...(credit?.sources||[])].filter(Boolean))]});
  }
  return {catalog,slugs,approvals,credits};
}
function publicFiles(){
  const {catalog,slugs,approvals,credits}=publicDirectory();
  // Only possible share targets belong in the common payload. Other
  // entries carry their own ID and path on their static page.
  const links=Object.fromEntries(approvals.filter(w=>slugs[w.id]).map(w=>[w.id,slugs[w.id]]));
  const policy={};
  for(const device of ["desktop","touch"]){
    if(!picks[device].every(keep))throw Error("Retired listing in shuffle");
    policy[device]=Object.fromEntries(Object.entries(passes[device]).filter(([id])=>keep(id)));
  }
  const js=(name,value)=>'"use strict";\nconst '+name+' = '+JSON.stringify(value)+';\n';
  return new Map([
    ["data/catalog.js",js("catalog",catalog)],
    ["src/hosted-list.js",js("HostedList",approvals)],
    ["src/tour-picks.js",js("TourPicks",{desktop:picks.desktop,touch:picks.touch,links,credits})],
    ["src/device-passes.js",js("DevicePasses",policy)]
  ]);
}
module.exports={publicCatalog,publicDirectory,publicFiles,retired};
