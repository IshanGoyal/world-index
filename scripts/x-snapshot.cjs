"use strict";
const fs=require("node:fs"), path=require("node:path");
const targets=require("./x-targets.cjs");
const root=path.resolve(__dirname,"..");
const day=86400000;
const post=url=>/^https:\/\/(?:www\.)?(?:x|twitter)\.com\/\w+\/status\/(\d{14,21})$/.exec(url)?.[1];

function summarize(rows,seed,observations,now=Date.now()){
  const mapping=new Map(rows.map(w=>[w.world_id,post(w.post_url)]));
  const history=new Map();
  for(const o of observations){
    const id=post(o.post_url), at=Date.parse(o.observed_at);
    if(!id || id!==mapping.get(o.world_id) || !Number.isSafeInteger(o.views) || o.views<0 ||
        !Number.isFinite(at) || !/(?:Z|[+-]\d\d:\d\d)$/.test(o.observed_at) || at>now)continue;
    if(!history.has(id))history.set(id,[]);
    history.get(id).push({at,views:o.views});
  }
  const output={};
  for(const [world,id] of mapping){
    if(!id)continue;
    const samples=(history.get(id)||[]).sort((a,b)=>b.at-a.at);
    const latest=samples[0];
    const total=latest?.views??seed[id];
    if(total==null)continue;
    // Import timestamps and post publication times are not observation times.
    // Compare two actual readings within 30 minutes of one day apart.
    const error=s=>Math.abs(latest.at-s.at-day);
    const prior=samples.filter(s=>error(s)<=1800000).sort((a,b)=>error(a)-error(b))[0];
    const delta=prior && now-latest.at<day+1800000 && total>=prior.views ? total-prior.views : null;
    output[world]={post:id,total,day:delta,at:latest?.at??null};
  }
  return output;
}
function write(file,contents){
  const temp=file+".tmp-"+process.pid;
  fs.writeFileSync(temp,contents);
  fs.renameSync(temp,file);
}
function build(){
  const seed=require("../tracking/baseline.json");
  const rows=targets(seed);
  const inbox=path.join(root,"tracking/inbox");
  const observations=[];
  if(fs.existsSync(inbox))for(const name of fs.readdirSync(inbox)){
    if(!/^[\w.-]+\.jsonl$/.test(name))continue;
    for(const line of fs.readFileSync(path.join(inbox,name),"utf8").split(/\r?\n/)){
      if(!line.trim())continue;
      try {const o=JSON.parse(line);if(o)observations.push(o);}
      catch {console.warn("Skipped incomplete observation in",name);}
    }
  }
  const metrics=summarize(rows,seed,observations);
  write(path.join(root,"tracking/worlds.json"),JSON.stringify(rows,null,2)+"\n");
  write(path.join(root,"tracking/missing.json"),JSON.stringify(rows.filter(w=>!metrics[w.world_id]),null,2)+"\n");
  const data=JSON.stringify(metrics);
  write(path.join(root,"data/x-views.json"),data);
  if(fs.existsSync(path.join(root,"dist/data")))write(path.join(root,"dist/data/x-views.json"),data);
  console.log({worlds:rows.length,linked:rows.filter(w=>w.post_url).length,views:Object.keys(metrics).length,
    observed:Object.values(metrics).filter(m=>m.at).length,trending:Object.values(metrics).filter(m=>m.day!=null).length});
}
module.exports={summarize,build};
if(require.main===module)build();
