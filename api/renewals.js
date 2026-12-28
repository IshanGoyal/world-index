"use strict";
// Only reviewed deliveries in this deployment can receive a later control
// timestamp. No launch URL, device qualification or content comes from here.
const {roster,validate}=require("../scripts/renew.cjs");
const seed=require("../review/renewals.json");
const source="https://raw.githubusercontent.com/IshanGoyal/world-index/tour-health/renewals.json";
const games=roster(require("../src/hosted-list.js"),require("../src/tour-picks.js"));
const life=31*86400000;
function project(states,now=Date.now(),allowed=games) {
  const worlds={};
  for(const state of states){
    validate(state,now);
    for(const [id,r] of Object.entries(state.worlds)){
      const g=allowed.get(id);
      if(!g || g.hash!==r.hash)continue;
      for(const device of ["desktop","touch"]){
        const at=r[device];
        if(g[device] && at>now-life){
          const match=worlds[id]||={hash:r.hash};
          match[device]=Math.max(match[device]||0,at);
        }
      }
    }
  }
  return {version:1,worlds};
}

let pending,recent,lastGood;
async function read(){
  const now=Date.now();
  if(recent?.until>now)return recent.value;
  if(pending)return pending;
  pending=(async()=>{
    let value,ttl;
    try{
      const res=await fetch(source+"?v="+Math.floor(now/3600000),{
        credentials:"omit",redirect:"error",signal:AbortSignal.timeout(2000)
      });
      if(!res.ok||Number(res.headers.get("content-length"))>262144)throw Error();
      const raw=await res.text();
      if(Buffer.byteLength(raw)>262144)throw Error();
      const candidate=JSON.parse(raw);
      value=project([seed,candidate],now);
      lastGood=candidate;
      ttl=3600000;
    }catch{
      // A missing weekly report cannot push the last good date forward.
      value=project(lastGood?[seed,lastGood]:[seed],now);
      ttl=300000;
    }
    recent={value,until:now+ttl,degraded:ttl<3600000};
    return value;
  })();
  try{return await pending;}finally{pending=null;}
}

module.exports=async(req,res)=>{
  res.setHeader("Content-Type","application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Cache-Control","no-store");
  if(!["GET","HEAD"].includes(req.method)){
    res.setHeader("Allow","GET, HEAD");
    res.statusCode=405;
    return res.end();
  }
  const value=await read();
  const ttl=recent?.degraded?120:900;
  res.setHeader("Vercel-CDN-Cache-Control","public, s-maxage="+ttl);
  res.setHeader("Cache-Control","private, max-age="+ttl+", stale-if-error=3600");
  if(recent?.degraded)res.setHeader("X-Tour-Refresh","retry");
  res.statusCode=200;
  res.end(req.method==="HEAD"?undefined:JSON.stringify(value));
};
module.exports.project=project;
module.exports.read=read;
// Projected state has already passed device and digest checks.
module.exports.expiry=(g,device,state)=>{
  const {checked,expires}=require("../src/hosted.js").validity(g);
  const at=state?.worlds?.[g.id]?.[device];
  return Number.isSafeInteger(at)&&at>=checked ? Math.max(expires,at+life) : expires;
};
