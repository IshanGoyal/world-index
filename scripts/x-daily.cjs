"use strict";

// Only the reviewed mappings in the checkout determine what to fetch. The
// data branch contains no executable inputs and is never checked out.
const {setTimeout:delay}=require("node:timers/promises");
const {post,day,tolerance,gain,read}=require("./x-data.cjs");
const {firstDay}=require("../src/ranking.js");
const repo="IshanGoyal/world-index";
const branch="x-views";
const limited=Symbol("rate limited");
const collectionLimit=25*60_000;
const maxInFlight=4;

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

async function collect(rows,prior,seed,{clock=Date.now,fetchCount=lookup,pause=delay,covered=new Set(),scheduled=false,importOnly=false}={}){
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
  // A mid-day import would miss tomorrow's comparison if it kept its
  // original timestamp. Align it once without inventing a daily gain.
  const realign=r=>scheduled && r?.at && started-r.at>tolerance &&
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
  const due=importOnly?[]:Array.from(targets).filter(([id])=>{
    const last=known.get(id);
    return !covered.has(id) && (!last?.at || started-anchor(last,started).at>=day-tolerance || realign(last));
  }).sort((a,b)=>deadline(a)-deadline(b));
  let attempted=0, updated=0, failures=0, stopReason=null;
  async function measure(id,url){
    let total;
    try {total=await fetchCount(url);} catch {total=null;}
    if(total===limited){stopReason="rate limit";return;}
    // A missing counter occasionally comes through as zero. Keep the dated
    // reading so the next pass can retry without losing the comparison.
    if(total===null || (total===0 && known.get(id)?.total>0)){
      if(++failures>=8)stopReason??="consecutive failures";
      return;
    }
    failures=0;
    const latest={post:id,total,at:clock()};
    const last=known.get(id), previous=anchor(last,latest.at);
    const change=total<last?.total ? null : gain(latest,previous,latest.at);
    known.set(id,{...latest,day:change,previous});
    updated++;
  }
  // Space starts across the whole queue. A slow response can overlap later
  // requests, but each post is sampled only once and keeps its completion time.
  const pending=new Set();
  for(const [id,url] of due){
    if(pending.size>=maxInFlight)await Promise.race(pending);
    if(stopReason)break;
    await pause(650);
    if(stopReason)break;
    if(clock()-started>=collectionLimit){stopReason="time limit";break;}
    attempted++;
    const task=measure(id,url).finally(()=>pending.delete(task));
    pending.add(task);
  }
  // Even after a stop, save successful requests that were already in flight.
  await Promise.all(pending);
  const entries={};
  for(const w of rows){
    const record=known.get(post(w.post_url));
    if(record)entries[w.world_id]=record;
  }
  // Preserve readings on partial outages and drop stale deltas on retry.
  const metrics=read(JSON.stringify(entries),clock(),true);
  return {metrics,attempted,updated,stopped:!!stopReason,stopReason,due:due.length,posts:targets.size};
}

// Check the published measurements, never the private bot queue. Only
// reviewed post IDs from this checkout can become lookup destinations.
async function coverage(request,now=Date.now()){
  try{
    const res=await request("https://tabtourist.com/api/x-views",{
      redirect:"error",credentials:"omit",signal:AbortSignal.timeout(6000)
    });
    if(!res.ok)return new Set();
    const rows=read(await res.text(),now);
    return new Set(Object.values(rows).filter(r=>r.at && now-r.at<tolerance).map(r=>r.post));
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
  const importOnly=env.GITHUB_EVENT_NAME==="push";
  const covered=importOnly?new Set():await coverage(request);
  // Retain historical readings for retired games without polling their posts.
  const retired=new Set(require("../src/tour-picks.js").arcade);
  const active=new Set(rows.filter(w=>!retired.has(w.world_id)).map(w=>post(w.post_url)));
  for(const w of rows){
    const id=post(w.post_url);
    if(id&&!active.has(id))covered.add(id);
  }
  const scheduled=env.GITHUB_EVENT_NAME==="schedule";
  const {metrics,attempted,updated,stopReason,due,posts}=await collect(rows,prior,seed,{fetchCount,covered,scheduled,importOnly});
  const items=Object.values(metrics);
  console.log({worlds:rows.length,measured:items.length,posts,due,attempted,updated,
    unavailable:attempted-updated,unattempted:due-attempted,stopReason,
    trending:items.filter(m=>m.day!==null).length,missing:rows.length-items.length});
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
  if(stopReason || (due>=10 && updated<due*0.8))
    throw Error("Incomplete public X refresh ("+(stopReason||"below 80% coverage")+")");
}
module.exports={collect,lookup,run,limited,coverage};
if(require.main===module)run(process.env).catch(error=>{
  console.error(error.message);
  process.exitCode=1;
});
