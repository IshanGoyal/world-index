"use strict";
// Private review queue only. A passive browser observation can request a
// control test. It is never a game approval, device pass or renewal.
const fs=require("node:fs");
const path=require("node:path");
const {createHash}=require("node:crypto");
const {launch}=require("./discovery-extra.cjs");
const picks=require("../src/tour-picks.js");
const {unavailable}=require("../src/hosted.js");
const devices=["desktop","touch"];
const key=s=>s?.toLowerCase().replace(/^https:\/\/www\./,"https://").replace(/\/(index\.html?)?$/,"");
const digest=s=>createHash("sha256").update(s).digest("hex").slice(0,12);

// Keep the same four lead slots. Reserve two for GitHub and two for
// additional public feeds, with unused slots filled by the other source.
// Reconstruct each lead from the validated URL, never from its metadata.
function leads(suggestions,additional,inventory,week){
  const seen=new Set(inventory.flatMap(w=>[w.id,key(w.url),key(w.hostedUrl),key(w.repo)]).filter(Boolean));
  const github=[],feeds=[];
  function add(pool,link,repo){
    const url=launch(link);
    if(!url || unavailable(url,Infinity))return;
    const id=digest(url);
    const keys=[id,key(url),typeof repo==="string"&&key(repo)].filter(Boolean);
    if(keys.some(k=>seen.has(k)))return;
    keys.forEach(k=>seen.add(k));
    pool.push({id,url,lead:true});
  }
  for(const row of suggestions)add(github,row.link,row.repo);
  for(const row of additional)add(feeds,row?.url,row?.repo);
  function rotate(rows,n){
    if(!rows.length)return [];
    const offset=week*n%rows.length;
    return rows.slice(offset).concat(rows.slice(0,offset));
  }
  const count=Math.min(4,Math.max(2,4-feeds.length),github.length);
  return [...rotate(github,count).slice(0,count),...rotate(feeds,4-count).slice(0,4-count)];
}

function supplemental(file="test-results/new-destinations.json"){
  // The extra feed task is optional. Fall back to the screened snapshot
  // if no feeds were available, without treating stale entries as fresh.
  try{
    const data=JSON.parse(fs.readFileSync(file,"utf8"));
    if(data.verified===false && Array.isArray(data.candidates) && data.candidates.length)
      return {source:"feed",rows:data.candidates};
  }catch{}
  return {source:"snapshot",rows:require("../review/candidates-dec27.json")};
}

function assess(rows,game,device){
  if(rows.length!==1)return {outcome:rows.length?"duplicate":"missing",next:"retry"};
  const row=rows[0];
  const outcome=require("./verify-intake.cjs").outcome(row);
  if(["redirect","http-error","frame-policy","account","blocked","held","changed"].includes(outcome))
    return {outcome,next:"check-host"};
  if(!Number.isInteger(row.http)||row.http<200||row.http>=300||!row.document||row.incomplete||row.timedOut)
    return {outcome,next:"retry"};
  if(outcome==="control-confirmed" && game.known && !game.lead && game.url===game.hostedUrl && !game.mirrorOnly)
    return {outcome,next:picks[device].includes(game.id)?"retain":"review-control"};
  if(outcome==="scene-only" || outcome==="control-confirmed")
    return {outcome:"scene-only",next:"test-control"};
  return {outcome,next:"retry"};
}

function reconcile(batch,rows,renewals=[]){
  const checks=[];
  for(const game of batch){
    for(const device of devices){
      const matches=rows.filter(row=>row.id===game.id&&row.device===device);
      const result=assess(matches,game,device);
      checks.push({id:game.id,device,...result});
    }
  }
  const order=["review-control","test-control","retry","check-host","retain"];
  checks.sort((a,b)=>order.indexOf(a.next)-order.indexOf(b.next));
  const counts=Object.fromEntries(order.map(action=>[action,checks.filter(r=>r.next===action).length]));
  const unexpected=rows.filter(row=>!devices.includes(row.device)||!batch.some(g=>g.id===row.id)).length;
  return {renewals,checks,counts,unexpected};
}

// Match both intake reports to the submitted destinations and original
// line numbers. Missing jobs remain explicit, never skipped or inferred.
function intake(text,reports){
  const {jobs}=require("./verify-intake.cjs").plan(text);
  const rows=devices.flatMap(device=>(reports[device]||[]).map(row=>{
    const job=jobs.find(j=>j.game.id===row.id);
    if(row.device!==device||!job||JSON.stringify(row.lines)!==JSON.stringify(job.lines))
      throw Error("Intake report does not match submission and device");
    return row;
  }));
  const result=reconcile(jobs.map(j=>j.game),rows);
  for(const entry of result.checks)entry.lines=jobs.find(j=>j.game.id===entry.id).lines;
  return result;
}

module.exports={leads,supplemental,reconcile,intake};
if(require.main===module){
  const [, ,submission,folder="test-results"]=process.argv;
  if(!submission)throw Error("Supply a batch path and optionally the extracted intake reports folder");
  const reports={};
  for(const device of devices){
    const file=path.join(folder,"intake-"+device+".jsonl");
    if(fs.existsSync(file))reports[device]=fs.readFileSync(file,"utf8").split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));
  }
  const result=intake(fs.readFileSync(submission,"utf8"),reports);
  console.log(JSON.stringify(result,null,2));
}
