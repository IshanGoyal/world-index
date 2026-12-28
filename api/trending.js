"use strict";
// Fixed public aggregate. No visitor fields or caller-supplied filters leave this route.
const hour=3600000;
const source="https://raw.githubusercontent.com/IshanGoyal/world-index/world-opens/trending.json";
const release=require("../data/trending.json");
let cached=release,pending,retryAt=0;

async function readSnapshot(now,request=fetch){
  const response=await request(source+"?v="+Math.floor(now/60000),{
    redirect:"error",credentials:"omit",signal:AbortSignal.timeout(4000)
  });
  if(!response.ok || Number(response.headers.get("content-length"))>131072)
    throw Error("Unavailable snapshot");
  const body=await response.text();
  if(body.length>131072)throw Error("Oversized snapshot");
  const {at,counts,total}=JSON.parse(body);
  if(!Number.isSafeInteger(at) || at%hour || at>now || at<release.at ||
     !counts || typeof counts!=="object" || Array.isArray(counts) ||
     !Number.isSafeInteger(total))throw Error("Invalid snapshot");
  let sum=0;
  for(const [id,count] of Object.entries(counts)){
    if(!/^[a-f0-9]{12}$/.test(id) || !Number.isSafeInteger(count) || count<0)
      throw Error("Invalid count");
    sum+=count;
  }
  if(sum!==total)throw Error("Incomplete snapshot");
  return {at,counts};
}

module.exports=async function trending(req,res){
  res.setHeader("Content-Type","application/json");
  res.setHeader("Cache-Control","no-store");
  if(!["GET","HEAD"].includes(req.method)){
    res.statusCode=405;
    res.setHeader("Allow","GET, HEAD");
    return res.end();
  }
  const now=Date.now();
  if(pending || (now>=retryAt && (cached===release || cached.at<Math.floor(now/hour)*hour))){
    pending??=readSnapshot(now).then(snapshot=>{
      if(snapshot.at>=cached.at)cached=snapshot;
    }).catch(()=>{
      // Keep the last complete window and its original timestamp.
    }).finally(()=>{
      retryAt=Date.now()+60000;
      pending=null;
    });
    await pending;
  }
  const snapshot=cached;
  res.setHeader("X-Trending-Source",snapshot===release?"release":"github");
  res.setHeader("Vercel-CDN-Cache-Control","public, s-maxage=60");
  res.statusCode=200;
  res.end(req.method==="HEAD"?undefined:JSON.stringify(snapshot));
};
module.exports.readSnapshot=readSnapshot;
