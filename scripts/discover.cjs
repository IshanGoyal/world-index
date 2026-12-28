"use strict";
// Read-only discovery. Report metadata and possible launch links for review.
// No candidate links are fetched here or copied into a public build.
const fs=require("node:fs");
const {parseCatalog,urlFor}=require("./capture.cjs");
const catalog=parseCatalog(fs.readFileSync("data/catalog.js","utf8"));
const creators=require("../src/hosted-list.js");
const {validity,unavailable}=require("../src/hosted.js");
const pins=require("../src/player.js").lineup;
const renewals=require("../api/renewals.js");
const picks=require("../src/tour-picks.js");
function expiring(items,now=Date.now(),state){
  const horizon=now+10*86400000;
  // Only active tour devices can be renewed by the Wednesday job. Keep
  // both deadlines when one profile has a newer receipt than its peer.
  return items.flatMap(item=>{
    const due=["desktop","touch"].filter(d=>picks[d].includes(item.id))
      .map(device=>({device,at:renewals.expiry(item,device,state)}))
      .filter(r=>r.at<=horizon).sort((a,b)=>a.at-b.at);
    if(!due.length)return [];
    const devices=due.map(({device,at})=>({device,deadline:new Date(at).toISOString(),overdue:at<=now}));
    return [{id:item.id,deadline:devices[0].deadline,devices,source:item.proof.source}];
  }).sort((a,b)=>a.deadline.localeCompare(b.deadline));
}
// Arcade and manually selectable games can still lapse. Show them for
// manual review without raising an alert for the regular tour.
function manualExpiries(items,now=Date.now()){
  return items.filter(g=>!picks.desktop.includes(g.id)&&!picks.touch.includes(g.id))
    .map(g=>({id:g.id,deadline:validity(g).expires,source:g.proof.source}))
    .filter(r=>r.deadline<=now+10*86400000).sort((a,b)=>a.deadline-b.deadline)
    .map(r=>({...r,deadline:new Date(r.deadline).toISOString()}));
}
const index=[...catalog.worlds,...creators];
const key=s=>s?.toLowerCase().replace(/\/$/,"");
const git=/^https:\/\/github\.com\/([a-z0-9_.-]+\/[a-z0-9_.-]+)$/i;
function select(repos,inventory=index){
  const seen=new Set(inventory.flatMap(w=>[key(w.url),key(w.repo),key(w.hostedUrl)]));
  const queue=[];
  for(const r of repos){
    if(r.archived||r.disabled||r.fork||r.private||!Number.isSafeInteger(r.stargazers_count)||r.stargazers_count<25)continue;
    if(!git.test(r.html_url)||!r.homepage)continue;
    let url;
    try{url=urlFor(r.homepage)}catch{continue}
    if(url.search||url.hash||seen.has(key(url.href))||seen.has(key(r.html_url)))continue;
    queue.push({repo:r.html_url,link:url.href,stars:r.stargazers_count});
    seen.add(key(url.href));seen.add(key(r.html_url));
  }
  return queue;
}
async function api(path){
  const res=await fetch("https://api.github.com/"+path,{headers:{Accept:"application/vnd.github+json",
    ...(process.env.GITHUB_TOKEN?{Authorization:"Bearer "+process.env.GITHUB_TOKEN}:{})},
    signal:AbortSignal.timeout(10000),redirect:"error"});
  if(!res.ok)throw Error("GitHub status "+res.status);
  return res.json();
}
function externalCandidates() {
  const assigned=new Set([...creators,...pins].map(w=>w.id));
  return catalog.worlds.filter(w=>!assigned.has(w.id) && !w.contentAdvisory && !w.interstitial &&
    !w.unconfirmed && (!w.status || w.status==="published") && !unavailable(w.url));
}
function rotate(items,count,week){
  if(!items.length)return [];
  return Array.from({length:Math.min(count,items.length)},(_,i)=>items[(week*count+i)%items.length]);
}
async function main(){
  const incoming=externalCandidates();
  const week=Math.floor(Date.now()/604800000);
  const observations=[],repos=[];
  let missed=0;
  for(const w of rotate(incoming.filter(w=>git.test(w.repo)),40,week)){
    const match=git.exec(w.repo);
    if(!match)continue;
    try{
      const repo=await api("repos/"+match[1]);
      if(key(repo.html_url)!==key(w.repo)||repo.private||repo.archived)throw Error("identity");
      observations.push({id:w.id,stars:repo.stargazers_count});
    }catch{missed++}
  }
  const since=new Date(Date.now()-90*86400000).toISOString().slice(0,10);
  for(const topic of ["threejs-game","webgl-game","browser-game"]){
    const q="topic:"+topic+" stars:>=25 pushed:>="+since+" archived:false fork:false";
    try{repos.push(...(await api("search/repositories?sort=updated&per_page=50&q="+encodeURIComponent(q))).items)}
    catch{missed++}
  }
  const report={at:new Date().toISOString(),incoming:incoming.length,observations,suggestions:select(repos),renewals:expiring(creators,Date.now(),await renewals.read()),manualReviews:manualExpiries(creators),missed};
  fs.mkdirSync("test-results",{recursive:true});
  fs.writeFileSync("test-results/discovery.json",JSON.stringify(report,null,2)+"\n");
  if(report.renewals.length)console.log("::warning::"+report.renewals.length+" tour worlds need device renewal within ten days or are overdue. Check discovery.json before renewing.");
  console.log("Review inbox",report.incoming,observations.length,report.suggestions.length,missed);
  for(const row of observations.filter(x=>x.stars>=25))console.log("candidate",row.id,row.stars);
  for(const row of report.suggestions)console.log("suggest",row.repo,row.stars);
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    "### Discovery review\n\n"+report.renewals.length+" renewals due within ten days or overdue. "+report.incoming+" eligible external listings, "+observations.filter(v=>v.stars>=25).length+
    " meet the repository audience threshold. "+report.suggestions.length+" additional project leads. "+missed+" lookups incomplete. See the private discovery artifact for URLs. Check authorship, embedding and controls before release.\n");
  if(!repos.length&&!observations.length)throw Error("Discovery unavailable");
}
if(require.main===module)main().catch(()=>{console.error("Discovery incomplete");process.exitCode=1});
module.exports={select,expiring,manualExpiries,rotate,externalCandidates};
