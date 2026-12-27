"use strict";
const {read}=require("../scripts/x-data.cjs");
const ranking=require("../src/ranking.js");
const source="https://raw.githubusercontent.com/IshanGoyal/world-index/x-views/views.json";

let pending, cache;
async function snapshot(){
  const now=Date.now();
  if(cache && cache.until>now)return cache.body;
  if(!pending)pending=(async()=>{
    const response=await fetch(source+"?v="+Math.floor(now/300000),{
      redirect:"error",credentials:"omit",signal:AbortSignal.timeout(4000)
    });
    if(!response.ok || Number(response.headers.get("content-length"))>524288)
      throw Error("Unavailable X snapshot");
    const body=JSON.stringify(ranking.prepare(read(await response.text())));
    cache={body,until:Date.now()+60000};
    return body;
  })().finally(()=>{pending=null;});
  return pending;
}

module.exports=async function handler(req,res){
  res.setHeader("Content-Type","application/json; charset=utf-8");
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="GET" && req.method!=="HEAD"){
    res.setHeader("Allow","GET, HEAD");
    res.statusCode=405;
    return res.end();
  }
  try {
    const body=await snapshot();
    res.setHeader("Vercel-CDN-Cache-Control","public, s-maxage=300, stale-while-revalidate=60");
    res.statusCode=200;
    res.end(req.method==="HEAD"?undefined:body);
  } catch {
    res.statusCode=503;
    res.end(req.method==="HEAD"?undefined:"{}");
  }
};
