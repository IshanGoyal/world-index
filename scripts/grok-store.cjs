"use strict";
const {gzipSync,gunzipSync}=require("node:zlib");
const {initial,combine}=require("./grok-history.cjs");
const {read}=require("./x-data.cjs");
const seed=require("../data/x-views.json");
const source="https://raw.githubusercontent.com/IshanGoyal/world-index/x-views/views.json";
const path="trending/rolling-v1.json.gz";
function configured(){
  return process.env.VERCEL_ENV==="production" && !!process.env.BLOB_READ_WRITE_TOKEN &&
    !!process.env.TOURIST_GROK_KEY;
}
async function load(sdk=require("@vercel/blob")){
  const file=await sdk.get(path,{access:"private",useCache:false,abortSignal:AbortSignal.timeout(3000)});
  if(!file)return {state:initial()};
  if(!file.stream || !file.blob?.etag)throw Error("Missing version");
  const data=Buffer.from(await new Response(file.stream).arrayBuffer());
  const state=JSON.parse(gunzipSync(data,{maxOutputLength:8388608}));
  if(state.v!==1||!state.history||!state.owner)throw Error("Invalid state");
  return {state,etag:file.blob.etag};
}
async function save(state,etag,sdk=require("@vercel/blob")){
  return sdk.put(path,gzipSync(JSON.stringify(state)),{
    access:"private",addRandomSuffix:false,contentType:"application/gzip",
    allowOverwrite:!!etag,...(etag?{ifMatch:etag}:{}),cacheControlMaxAge:60,
    abortSignal:AbortSignal.timeout(5000)
  });
}
let pending,cache;
async function daily(){
  const now=Date.now();
  if(cache && cache.until>now)return cache.rows;
  if(!pending)pending=(async()=>{
    const response=await fetch(source+"?v="+Math.floor(now/300000),{
      redirect:"error",credentials:"omit",signal:AbortSignal.timeout(4000)
    });
    if(!response.ok || Number(response.headers.get("content-length"))>524288)
      throw Error("Unavailable X snapshot");
    const rows=read(await response.text(),Date.now(),true);
    cache={rows,until:Date.now()+300000};
    return rows;
  })().finally(()=>{pending=null;});
  return pending;
}
async function snapshot(){
  const [rows,privateData]=await Promise.all([daily().catch(()=>null),
    configured()?load().catch(()=>null):null]);
  if(!privateData?.state.last){
    if(!rows)throw Error("Unavailable X snapshot");
    return Object.fromEntries(Object.entries(rows).map(([id,{previous,...row}])=>[id,row]));
  }
  return combine(rows||seed,privateData.state,Date.now());
}
module.exports={configured,load,save,daily,snapshot};
