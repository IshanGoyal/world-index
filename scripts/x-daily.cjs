"use strict";

// Only the reviewed mappings in the checkout determine what to fetch. The
// data branch contains no executable inputs and is never checked out.
const {setTimeout:delay}=require("node:timers/promises");
const {post,day,tolerance,gain,read}=require("./x-data.cjs");
const {firstDay}=require("../src/ranking.js");
const repo="IshanGoyal/world-index";
const branch="x-views";
const limited=Symbol("rate limited");

async function lookup(url,request=fetch){
  const id=post(url);
  if(!id)return null;
  const user=new URL(url).pathname.split("/")[1];
  const res=await request("https://api.fxtwitter.com/"+user+"/status/"+id,{
    redirect:"error",credentials:"omit",signal:AbortSignal.timeout(10000)
  });
  if(res.status===429)return limited;
  if(!res.ok || Number(res.headers.get("content-length"))>2000000)return null;
  const tweet=(await res.json()).tweet;
  if(tweet?.id!==id || !Number.isSafeInteger(tweet.views) || tweet.views<0)return null;
  return tweet.views;
}

async function collect(rows,prior,seed,{clock=Date.now,fetchCount=lookup,pause=delay,covered=new Set(),finalPass=false}={}){
  const known=new Map(), targets=new Map();
  for(const r of [...Object.values(seed),...Object.values(prior)]){
    const old=known.get(r.post);
    if(!old){known.set(r.post,r);continue;}
    const [latest,earlier]=r.at>=old.at?[r,old]:[old,r];
    // A newly imported total can be newer than the scheduled observation.
    // Keep that observation available across retries, including a deploy.
    if(!latest.previous && earlier.at && earlier.at<latest.at)
      known.set(r.post,{...latest,previous:{post:r.post,at:earlier.at,total:earlier.total}});
    else known.set(r.post,latest);
  }
  for(const w of rows){
    const id=post(w.post_url);
    if(id)targets.set(id,w.post_url);
  }
  // Collect the pairs nearest to expiry before new or already overdue baselines.
  const started=clock();
  // The last scheduled retry is followed by a long gap until 23:36 UTC.
  // A post first measured on a mid-day push would otherwise skip tomorrow.
  // Use this pass to establish a baseline only if no scheduled run can pair
  // with it. Never replace an active daily measurement or a first-day count.
  const nextStart=started-started%day+(23*60+36)*60000;
  const realign=r=>finalPass && r?.at && nextStart-r.at>day+tolerance &&
    r.day==null && !firstDay(r);
  // Compare against the earlier observation when a same-day refresh falls
  // between it and its next slot. Never revisit a completed pair.
  function anchor(r,at){
    const prev=r?.previous;
    return prev && prev.post===r.post && r.day==null && r.at-prev.at<day-tolerance &&
      at-r.at<day-tolerance && Math.abs(at-prev.at-day)<=tolerance ? prev : r;
  }
  const deadline=([id])=>{
    const last=anchor(known.get(id),started)?.at;
    return last && Math.abs(started-last-day)<=tolerance ? last+day+tolerance : Number.MAX_SAFE_INTEGER;
  };
  const due=Array.from(targets).filter(([id])=>{
    const last=known.get(id);
    return !covered.has(id) && (!last?.at || started-anchor(last,started).at>=day-tolerance || realign(last));
  }).sort((a,b)=>deadline(a)-deadline(b));
  let updated=0, failures=0, stopped=false;
  for(const [id,url] of due){
    // Reserve time to validate and publish partial results before the 18 minute
    // runner timeout. A later pass will skip all successfully measured posts.
    if(clock()-started>=15*60000){stopped=true;break;}
    await pause(650);
    const total=await fetchCount(url).catch(()=>null);
    if(total===limited){stopped=true;break;}
    // A missing counter occasionally comes through as zero. Keep the dated
    // reading so the next pass can retry without losing the comparison.
    if(total===null || (total===0 && known.get(id)?.total>0)){
      if(++failures>=8){stopped=true;break;}
      continue;
    }
    failures=0;
    const latest={post:id,total,at:clock()};
    const last=known.get(id), previous=anchor(last,latest.at);
    const change=total<last?.total ? null : gain(latest,previous,latest.at);
    known.set(id,{...latest,day:change,previous});
    updated++;
  }
  const entries={};
  for(const w of rows){
    const record=known.get(post(w.post_url));
    if(record)entries[w.world_id]=record;
  }
  // Preserve readings on partial outages and drop stale deltas on retry.
  const metrics=read(JSON.stringify(entries),clock(),true);
  return {metrics,updated,stopped,due:due.length,posts:targets.size};
}

// Use only the timestamps of reviewed posts. No data from the public
// manifest can tell the runner where to send a request or what count to save.
async function coverage(request,now=Date.now()){
  try{
    const res=await request("https://tabtourist.com/api/grok-views",{
      redirect:"error",credentials:"omit",signal:AbortSignal.timeout(6000)
    });
    if(!res.ok)return new Set();
    const data=await res.json();
    if(!data.enabled || !data.paired || !Array.isArray(data.targets))return new Set();
    return new Set(data.targets.filter(t=>t && typeof t.post==="string" &&
      Number.isSafeInteger(t.last) && t.last<=now && now-t.last<tolerance).map(t=>t.post));
  }catch{return new Set();}
}

async function run(env,request=fetch){
  if(env.GITHUB_REPOSITORY!==repo || env.GITHUB_REF!=="refs/heads/main" ||
     !["schedule","workflow_dispatch","push"].includes(env.GITHUB_EVENT_NAME) ||
     !env.GITHUB_TOKEN || !/^[0-9a-f]{40}$/.test(env.GITHUB_SHA))throw Error("Invalid refresh context");
  async function github(path,body){
    const res=await request("https://api.github.com/repos/"+repo+"/"+path,{
      method:body?"PUT":"GET", redirect:"error",signal:AbortSignal.timeout(20000),
      headers:{Authorization:"Bearer "+env.GITHUB_TOKEN,Accept:"application/vnd.github+json",
        "Content-Type":"application/json"},
      body:body?JSON.stringify(body):undefined
    });
    if(!res.ok)throw Error("GitHub "+res.status+" for "+path);
    return res.json();
  }
  const file=await github("contents/views.json?ref="+branch);
  if(file.type!=="file" || file.encoding!=="base64" || !/^[0-9a-f]{40}$/.test(file.sha))
    throw Error("Invalid X views branch");
  const original=Buffer.from(file.content,"base64").toString("utf8");
  const prior=read(original,Date.now(),true);
  const seed=read(JSON.stringify(require("../data/x-views.json")));
  const rows=require("./x-targets.cjs")(require("../tracking/baseline.json"));
  if(!rows.length)throw Error("Empty world catalog");
  const fetchCount=url=>lookup(url,request);
  const covered=await coverage(request);
  // Retain historical readings for retired games without polling their posts.
  const retired=new Set(require("../src/tour-picks.js").arcade);
  const active=new Set(rows.filter(w=>!retired.has(w.world_id)).map(w=>post(w.post_url)));
  for(const w of rows){
    const id=post(w.post_url);
    if(id&&!active.has(id))covered.add(id);
  }
  const finalPass=env.GITHUB_EVENT_NAME==="schedule" && env.X_REFRESH_SCHEDULE==="33 1 * * *";
  const {metrics,updated,stopped,due,posts}=await collect(rows,prior,seed,{fetchCount,covered,finalPass});
  const items=Object.values(metrics);
  console.log({worlds:rows.length,measured:items.length,posts,due,updated,
    trending:items.filter(m=>m.day!==null).length,missing:rows.length-items.length});
  // On installation check that the hosted runner can read the provider
  // without replacing today's timestamped baseline with a same-day sample.
  if(!due && env.GITHUB_EVENT_NAME==="push" && ![...covered].some(id=>active.has(id))){
    const probe=rows.find(w=>post(w.post_url) && metrics[w.world_id]?.at);
    if(!probe || !Number.isSafeInteger(await fetchCount(probe.post_url)))
      throw Error("Hosted X lookup failed");
    console.log("Public X lookup verified");
  }
  const json=JSON.stringify(metrics);
  if(json!==original){
    const main=await github("git/ref/heads/main");
    if(main.object.sha!==env.GITHUB_SHA)throw Error("Superseded checkout, retry on main");
    // A changed blob SHA rejects competing updates. Don't overwrite conflicts.
    await github("contents/views.json",{branch,sha:file.sha,
      message:"Refresh public X view snapshot",content:Buffer.from(json).toString("base64")});
    console.log("Published X views");
  }
  if(updated<due)console.warn("::warning::"+(due-updated)+" post readings unavailable. Last totals retained.");
  if(stopped || (due>=10 && updated<due*0.8))throw Error("Incomplete public X refresh");
}
module.exports={collect,lookup,run,limited,coverage};
if(require.main===module)run(process.env).catch(error=>{
  console.error(error.message);
  process.exitCode=1;
});
