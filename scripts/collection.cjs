"use strict";
// Inventory is built from the same sources as the directory. A response from
// the original site is never sufficient to qualify an in-page launch.
const fs=require("node:fs");
const https=require("node:https");
const {parseCatalog,resolveHost,urlFor,publicIP}=require("./capture.cjs");
const art=require("../play/art.js");
const hosted=require("../src/hosted.js");
const devices=require("../src/device-passes.js");
const pins=require("../src/player.js").lineup;
const inventory=parseCatalog(fs.readFileSync(require.resolve("../data/catalog.js"),"utf8"));

function collection(now=Date.now()){
  const rows=inventory.worlds.slice();
  hosted.extend(rows,now);
  const own=new Map(pins.filter(p=>!p.disabled).map(p=>[p.id,p]));
  const reviews=new Map(hosted.approvals.map(a=>[a.id,a]));
  return rows.map(w=>{
    const review=reviews.get(w.id);
    const period=review && hosted.validity(review);
    const published=!w.status || w.status==="published";
    const internal=!!(published && !w.unconfirmed && !w.interstitial &&
      (own.has(w.id) || (period && review.url===w.url && period.checked<=now && now<period.expires)));
    return {
      id:w.id,name:w.name,maker:w.maker,place:w.place,url:w.url,modes:w.modes,
      preview:art.path(w,inventory.featured)||null,
      route:!published?"paused":internal?"in-page":"original",
      desktop:internal && !!devices.desktop[w.id],
      touch:internal && !!devices.touch[w.id],
      originalPhone:w.phone||"unknown",
      renewal:period?new Date(period.expires).toISOString():null
    };
  });
}

function classify(status){
  if(status===404||status===410)return "missing";
  if(status>=300&&status<400)return "redirect";
  if(status===401||status===403||status===429)return "restricted";
  return status>=200&&status<300?"responded":"review";
}

// Read only the response headers. No redirects, cookies, page execution or
// third-party assets. Pin the approved public IP for this specific TLS request.
async function check(url,depth=0){
  let site;
  try{site=urlFor(url)}catch{return {state:"unsupported"}}
  const rule=await resolveHost(site.hostname);
  const ip=rule.split(" ")[2];
  if(!publicIP(ip))return {state:"dns"};
  return new Promise(resolve=>{
    const request=https.get(site,{
      agent:false,family:4,lookup:(_host,_options,done)=>done(null,ip,4),
      headers:{"User-Agent":"TabTourist-LinkReview/1.0 (+https://tabtourist.com/)",Accept:"text/html"},
      signal:AbortSignal.timeout(7500)
    },res=>{
      const status=res.statusCode;
      const location=res.headers.location;
      res.destroy();
      if(depth<4 && status>=300 && status<400 && location){
        try{
          const next=urlFor(new URL(location,site).href);
          if(next.href!==site.href){
            check(next.href,depth+1).then(r=>resolve({...r,via:depth===0?status:r.via})).catch(()=>resolve({state:"inconclusive"}));
            return;
          }
        }catch{resolve({state:"unverified"});return}
      }
      resolve({state:classify(status),status,hops:depth});
    });
    request.on("error",()=>resolve({state:"inconclusive"}));
  });
}

async function review(rows,probe=check){
  // One outstanding request per creator host, at most six hosts at once.
  const hosts=new Map();
  for(const row of rows){
    const key=new URL(row.url).hostname;
    if(!hosts.has(key))hosts.set(key,[]);
    hosts.get(key).push(row);
  }
  const queue=hosts.values();
  async function worker(){
    for(const group of queue)for(const row of group){
      row.link=await probe(row.url);
    }
  }
  await Promise.all(Array.from({length:6},worker));
  return rows;
}

async function main(){
  const at=new Date();
  const rows=await review(collection(at.getTime()).filter(w=>["6b5ba14a343e","e4b6f8ba5cf7","949c4bf69c9a","332eaaee488d","487182739510","2c712eb426d9","565487b53578","2e0878690df1"].includes(w.id)));console.log("RECHECK "+JSON.stringify(rows.map(w=>[w.id,w.link])));
  const count=f=>rows.filter(f).length;
  const states={};
  for(const row of rows){
    const key=row.link.state;
    states[key]=(states[key]||0)+1;
    if(key!=="responded")console.log("CHECK",row.id,key,row.link.status||0);
  }
  const summary={total:rows.length,playHere:count(r=>r.route==="in-page"),
    desktop:count(r=>r.desktop),touch:count(r=>r.touch),previews:count(r=>r.preview),states};
  fs.mkdirSync("test-results",{recursive:true});
  fs.writeFileSync("test-results/collection.json",JSON.stringify({at,summary,rows},null,2)+"\n");
  console.log("COLLECTION",JSON.stringify(summary));
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    "### Collection review\n\n"+summary.total+" titles, "+summary.playHere+" in-page listings and "+
    summary.previews+" approved previews. "+(states.missing||0)+" original links returned 404 or 410. "+
    "Check collection.json before changing any listing. A response does not establish playability.\n");
  if(!rows.length)throw Error("No reachable sites. Check the runner.");
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={collection,classify,review};
