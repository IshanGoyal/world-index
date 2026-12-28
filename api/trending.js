"use strict";
// Fixed public aggregate. No visitor fields or caller-supplied filters leave this route.
const hour=3600000;
const events="eventName in ('tour_stop','world_open','random_original')";
async function aggregate(at,token,request=fetch){
  const counts={};
  async function group(prefix){
    const params=new URLSearchParams({
      projectId:"world-index",slug:"ishans-projects-1c32dd24",
      since:String(at-24*hour),until:String(at-1),by:"eventData/world",limit:"100",
      filter:events+(prefix?" and startswith(eventData/world,'"+prefix+"')":"")
    });
    const response=await request("https://api.vercel.com/v1/query/web-analytics/events/aggregate?"+params,{
      headers:{Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(5000)
    });
    if(!response.ok)throw Error("Analytics unavailable");
    const {data}=await response.json();
    if(!Array.isArray(data))throw Error("Missing counts");
    // A truncated group cannot establish zero for the remaining worlds.
    if(data.length>=100 || data.some(row=>row["eventData/world"]==="Others")){
      if(prefix)throw Error("Incomplete counts");
      await Promise.all([..."0123456789abcdef"].map(group));
      return;
    }
    for(const row of data){
      const id=row["eventData/world"];
      if(!/^[a-f0-9]{12}$/.test(id) || !id.startsWith(prefix) ||
         !Number.isSafeInteger(row.count) || row.count<0)throw Error("Invalid count");
      counts[id]=row.count;
    }
  }
  await group("");
  return {at,counts};
}
const release=require("../data/trending.json");
let cached,pending;
module.exports=async function trending(req,res){
  res.setHeader("Content-Type","application/json");
  res.setHeader("Cache-Control","no-store");
  if(!["GET","HEAD"].includes(req.method)){
    res.statusCode=405;
    res.setHeader("Allow","GET, HEAD");
    return res.end();
  }
  const at=Math.floor(Date.now()/hour)*hour;
  const token=process.env.TRENDING_ANALYTICS_TOKEN;
  if(token && cached?.at!==at){
    try{
      pending??=aggregate(at,token).finally(()=>{pending=null;});
      cached=await pending;
    }catch{
      // Retain the last complete interval, including its original timestamp.
    }
  }
  const snapshot=cached && cached.at>=release.at ? cached : release;
  res.setHeader("X-Trending-Source",snapshot===release?"release":"analytics");
  res.setHeader("Vercel-CDN-Cache-Control","public, s-maxage=300");
  res.statusCode=200;
  res.end(req.method==="HEAD"?undefined:JSON.stringify(snapshot));
};
module.exports.aggregate=aggregate;
