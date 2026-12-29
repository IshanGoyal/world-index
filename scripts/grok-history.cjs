"use strict";
const {post,day,tolerance}=require("./x-data.cjs");
const ranking=require("../src/ranking.js");
const seed=require("../data/x-views.json");
// Storage resolution only. Validation still rejects readings over 30 minutes old.
const slot=900000;
const age=2*day+tolerance;
function buildTargets(rows,picks){
  const desktop=new Set(picks.desktop),touch=new Set(picks.touch),retired=new Set(picks.arcade);
  const targets=new Map();
  for(const w of rows){
    const id=post(w.post_url);
    if(!id||retired.has(w.world_id))continue;
    if(!targets.has(id))targets.set(id,{post:id,url:w.post_url,worlds:[]});
    targets.get(id).worlds.push({id:w.world_id,desktop:desktop.has(w.world_id),touch:touch.has(w.world_id)});
  }
  return targets;
}
// Discovery never writes to the ranking allowlist. Return published identities
// only, in a stable order so the daily search can resume where it stopped.
function missing(){
  const picks=require("../src/tour-picks.js");
  const retired=new Set(picks.arcade),shuffle=new Set([...picks.desktop,...picks.touch]);
  const rows=require("./x-targets.cjs")(require("../tracking/baseline.json"));
  return rows.filter(w=>!retired.has(w.world_id) && !post(w.post_url))
    .map(({world_id:id,title,maker,launch_url:url})=>({id,title,maker,url,shuffle:shuffle.has(id)}))
    .sort((a,b)=>Number(b.shuffle)-Number(a.shuffle)||a.id.localeCompare(b.id));
}
let current;
function targets(){
  if(!current)current=buildTargets(require("./x-targets.cjs")(require("../tracking/baseline.json")),
    require("../src/tour-picks.js"));
  return current;
}
function initial(){return {v:1,history:{},last:null};}
function point(series,time,total){
  if(!Number.isSafeInteger(time)||!Number.isSafeInteger(total)||total<0)return;
  const old=series.findIndex(p=>Math.floor(p[0]/slot)===Math.floor(time/slot));
  if(old<0)series.push([time,total]);
  else if(series[old][0]<time)series[old]=[time,total];
}
// The bot is allowed to supply exact observations only. URLs, labels, scores,
// deltas, grouping and world IDs are never trusted as inputs.
function ingest(state,items,now,allowed=targets(),baseline=seed){
  if(!Array.isArray(items)||!items.length||items.length>512)throw Error("Invalid batch");
  const seen=new Set(),accepted=[];
  for(const r of items){
    if(!r||typeof r.post!=="string"||!allowed.has(r.post)||seen.has(r.post)||
      !Number.isSafeInteger(r.views)||r.views<0||typeof r.at!=="string"||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(r.at))throw Error("Invalid reading");
    seen.add(r.post);
    const time=Date.parse(r.at);
    if(!Number.isFinite(time)||time>now||time<now-2*slot||
        new Date(time).toISOString().slice(0,19)!==r.at.slice(0,19)||
        Number(BigInt(r.post)>>22n)+1288834974657>time)throw Error("Invalid timestamp");
    const prior=state.history[r.post]?.at(-1);
    if(prior&&time<=prior[0])continue;
    const worlds=allowed.get(r.post).worlds;
    const base=worlds.map(w=>baseline[w.id]).find(v=>v?.post===r.post);
    if(base?.at>=time)continue;
    // An absent counter or the provider's placeholder zero must never erase a reading.
    if(r.views===0 && (prior?.[1]||base?.total))continue;
    accepted.push([r.post,time,r.views]);
  }
  if(!accepted.length)return 0;
  for(const [id,time,total] of accepted){
    const series=state.history[id]??=[];
    point(series,time,total);
  }
  for(const [id,series] of Object.entries(state.history)){
    const recent=series.filter(p=>p[0]>=now-age);
    if(!allowed.has(id))delete state.history[id];
    else state.history[id]=recent.length?recent:[series.at(-1)];
  }
  state.last={at:now,posts:accepted.length};
  return accepted.length;
}
// Match the closest real observation of the same post one day earlier.
// Preserve the daily collector's valid measurement when no newer pair exists.
function combine(daily,state,now,allowed=targets(),baseline=seed){
  const out=Object.fromEntries(Object.entries(daily).map(([id,{previous,...row}])=>[id,row]));
  for(const [id,points] of Object.entries(state.history)){
    const target=allowed.get(id);
    if(!target||!points.length)continue;
    for(const {id:world} of target.worlds){
      const fallback=daily[world];
      if(fallback&&fallback.post!==id)continue;
      const series=points.slice();
      for(const v of [baseline[world],fallback?.previous,fallback]){
        if(v?.post===id && v.at && v.at<=now && !series.some(p=>p[0]===v.at))
          series.push([v.at,v.total]);
      }
      series.sort((a,b)=>a[0]-b[0]);
      const last=series.at(-1);
      if(!last||last[0]>now)continue;
      if(fallback?.at>=last[0]&&fallback.day!=null)continue;
      let delta=null;
      // Do not discard a still-fresh rolling window while waiting for a missed slot.
      let measuredAt=null;
      for(let i=series.length-1;i>=0 && series[i][0]>now-day-tolerance;i--){
        const [end,total]=series[i];
        if(fallback?.at>=end && fallback.day!=null){
          delta=fallback.day;measuredAt=fallback.at;break;
        }
        if(ranking.firstDay({post:id,at:end})){
          delta=total;measuredAt=end;break;
        }
        let best=null,error=Infinity;
        for(let j=0;j<i;j++){
          const gap=Math.abs(end-day-series[j][0]);
          if(gap<=tolerance&&gap<error){best=series[j];error=gap;}
        }
        if(best){
          if(total>=best[1]){delta=total-best[1];measuredAt=end;}
          break;
        }
      }
      if(delta>last[1])delta=null;
      out[world]={post:id,total:last[1],at:last[0],day:delta};
      if(delta!=null&&measuredAt!==last[0])out[world].dayAt=measuredAt;
    }
  }
  return out;
}
function manifest(state,daily,now,allowed=targets()){
  const readings=ranking.prepare(combine(daily,state,now,allowed),now);
  const rows=[];
  for(const t of allowed.values()){
    const matches=t.worlds.map(w=>readings[w.id]).filter(r=>r?.post===t.post);
    const both=t.worlds.some(w=>w.desktop&&w.touch);
    const shuffle=t.worlds.some(w=>w.desktop||w.touch);
    const latest=Math.max(0,...matches.map(r=>r.at||0));
    const growth=Math.max(0,...matches.map(r=>r.day||0));
    rows.push({post:t.post,url:t.url,shuffle,tabFriendly:both,nonplayable:!shuffle,
      trending:growth>0,last:state.history[t.post]?.at(-1)?.[0]||0,latest,growth});
  }
  // Repeat each small sample on two consecutive UTC dates for a comparable
  // pair. Move to the next set every other day without changing tour order.
  const pair=Math.floor(now/(2*day));
  function rotate(pool,stride){
    pool.sort((a,b)=>a.post.localeCompare(b.post));
    if(!pool.length)return pool;
    const offset=(pair*stride)%pool.length;
    return pool.slice(offset).concat(pool.slice(0,offset));
  }
  const pools=[rows.filter(r=>r.trending).sort((a,b)=>b.growth-a.growth||a.last-b.last),
    rotate(rows.filter(r=>r.shuffle&&!r.tabFriendly),2),rotate(rows.filter(r=>r.tabFriendly),4),
    rotate(rows.filter(r=>r.nonplayable),16)];
  const ordered=new Set();
  // Per 24 readings, reserve 16 for the expanded external catalog,
  // four for both devices, two for one device and two for current movers.
  const cursor=[0,0,0,0];
  while(ordered.size<rows.length){
    for(const index of [0,1,2,3,3,3,3,2,3,3,3,3]){
      const pool=pools[index];
      while(cursor[index]<pool.length && ordered.has(pool[cursor[index]]))cursor[index]++;
      if(cursor[index]<pool.length)ordered.add(pool[cursor[index]++]);
    }
  }
  const groups={};
  for(const name of ["trending","shuffle","nonplayable","tabFriendly"]){
    const pool=rows.filter(r=>r[name]);
    groups[name]={tracked:pool.length,fresh:pool.filter(r=>r.last>now-day).length};
  }
  return {intervalMinutes:1440,paired:!!state.owner,lastBatch:state.last,tracked:ordered.size,
    fresh:rows.filter(r=>r.last>now-day).length,groups,targets:[...ordered]};
}
module.exports={buildTargets,targets,initial,ingest,combine,manifest,missing,slot};
