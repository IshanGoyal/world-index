"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {createHash,webcrypto}=require("node:crypto");
const {runInNewContext}=require("node:vm");
const {pack}=require("../scripts/mirror.cjs");
const {gzipSync}=require("node:zlib");
const client=readFileSync(require.resolve("../src/creator-mirror.js"),"utf8");

function transport(metadata={}){
  const bytes=Buffer.from("<!doctype html>"+"visible play ".repeat(3000));
  const {id:packed,data}=pack(bytes);
  const build={...metadata,bytes:bytes.length,hash:"c".repeat(40),packed,
    sha256:createHash("sha256").update(bytes).digest("hex")};
  const calls=[],ctx={crypto:webcrypto,TextDecoder,AbortController,setTimeout,clearTimeout,DecompressionStream,
    fetch:async(url,opts)=>{
      calls.push({url,opts});
      return new Response(url.includes(packed)?ctx.packed:ctx.raw);
    },packed:data,raw:bytes};
  const api=runInNewContext(client.replace("/*verified-creator-builds*/{}",JSON.stringify({game:build}))+"\nCreatorMirror",ctx);
  return {ctx,calls,build,bytes,api};
}

test("creator mirrors transfer packed bytes at low priority and verify the original before play",async()=>{
  const {api,bytes,calls,build,ctx}=transport();
  assert.equal(await api.document("game",undefined,true),bytes.toString());
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,"/_worlds/"+build.packed+".bin");
  assert.equal(calls[0].opts.priority,"low");
  assert.equal(calls[0].opts.mode,"same-origin");
  assert.equal(calls[0].opts.credentials,"omit");
  assert.equal(calls[0].opts.redirect,"error");
  ctx.DecompressionStream=undefined;
  assert.equal(await api.document("game"),bytes.toString());
  assert.equal(calls[1].url,"/_worlds/"+build.hash+".bin");
  assert.equal(calls[1].opts.priority,"high");
});

test("progress extends only the active transfer's idle window, never a stalled or speculative read",async()=>{
  for(const mode of ["progress","stalled","background"]){
    const {api,ctx,bytes,build}=transport();
    let now=0, requests=0, expired=false;
    const timers=new Map();
    ctx.setTimeout=(fn,ms)=>{timers.set(fn,now+ms);return fn;};
    ctx.clearTimeout=fn=>timers.delete(fn);
    const advance=ms=>{
      now+=ms;
      for(const [fn,due] of timers)if(due<=now){timers.delete(fn);fn();}
    };
    // Use a controlled stream so network progress and the deadline share
    // the same clock, independent of the machine running the test.
    ctx.fetch=async (url,{signal})=>{
      requests++;
      if(url.endsWith(build.hash+".bin"))return new Response(bytes);
      const chunks=[bytes.subarray(0,100),bytes.subarray(100,200),bytes.subarray(200)];
      let part=0;
      const reader={
        async read(){
          if(part===chunks.length)return {done:true};
          advance(part===2?3000:2000);
          if(signal.aborted){expired=true;throw Error("idle deadline");}
          const empty=mode==="stalled" && part!==0;
          const value=empty?new Uint8Array():chunks[part];
          part++;
          return {done:false,value};
        }
      };
      return {status:200,body:{pipeThrough:()=>({getReader:()=>reader})}};
    };
    assert.equal(await api.document("game",undefined,mode==="background"),bytes.toString());
    assert.equal(requests,mode==="progress"?1:2,mode);
    assert.equal(expired,mode!=="progress",mode);
    assert.equal(timers.size,0);
  }
});

test("corrupt or oversized transport can only fall back to verified originals; cancellation never retries",async()=>{
  const {api,ctx,calls,bytes}=transport();
  for(const bad of [Buffer.from("not gzip"),gzipSync(Buffer.alloc(bytes.length)),gzipSync(Buffer.alloc(bytes.length+1))]){
    ctx.packed=bad;
    calls.length=0;
    assert.equal(await api.document("game"),bytes.toString());
    assert.equal(calls.length,2);
  }
  ctx.raw=Buffer.alloc(bytes.length);
  await assert.rejects(api.document("game"),/Unverified/);
  calls.length=0;
  await assert.rejects(api.document("game",AbortSignal.abort()),/canceled/);
  assert.equal(calls.length,0);
  const controller=new AbortController();
  ctx.fetch=async url=>{calls.push(url);controller.abort();return new Response("invalid");};
  await assert.rejects(api.document("game",controller.signal));
  assert.equal(calls.length,1);
});

function opener(dates={checked:0,expires:Number.MAX_SAFE_INTEGER}) {
  const t=transport(dates);
  Object.assign(t.ctx,{
    document:new EventTarget(),window:{navigator:{},matchMedia:()=>({matches:false})},
    Travel:{isFeatured:(id,phone)=>id==="game" && !phone}
  });
  return t;
}

test("only the selected eligible local creator can overlap startup and reuse a single verified download",async()=>{
  const {api,ctx,calls,bytes,build}=opener();
  api.prime("unknown");
  assert.equal(calls.length,0);
  api.prime("game");
  api.prime("game");
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,"/_worlds/"+build.packed+".bin");
  assert.equal(calls[0].opts.priority,"high");
  assert.equal(await api.document("game"),bytes.toString());
  assert.equal(calls.length,1);
  // An opening reservation cannot supply the next session.
  ctx.packed=ctx.raw=Buffer.from("corrupt");
  await assert.rejects(api.document("game"),/Incomplete/);
  assert.equal(calls.length,3);
});

test("opening mirror checks device, review window, privacy and connection before fetching",()=>{
  for(const dates of [{},{checked:0,expires:10},{checked:Date.now()+86400000,expires:Number.MAX_SAFE_INTEGER}]){
    const {api,calls}=opener(dates);
    api.prime("game");
    assert.equal(calls.length,0);
  }
  const {api,ctx,calls}=opener();
  for(const nav of [{connection:{saveData:true}},{connection:{effectiveType:"3g"}},{onLine:false},
      {hardwareConcurrency:2},{deviceMemory:2},{doNotTrack:"1"},{globalPrivacyControl:true}]){
    ctx.window.navigator=nav;
    api.prime("game");
  }
  ctx.window.navigator={};
  ctx.window.doNotTrack="1";
  api.prime("game");
  ctx.window.doNotTrack="0";
  ctx.document.hidden=true;
  api.prime("game");
  ctx.document.hidden=false;
  ctx.window.matchMedia=()=>({matches:true});
  api.prime("game");
  assert.equal(calls.length,0);
});

test("abandoning an opening mirror cancels its transfer before or after foreground adoption",async()=>{
  for(const claimed of [false,true]){
    const {api,ctx}=opener();
    const controller=new AbortController();
    let network;
    ctx.fetch=async (url,{signal})=>{
      network=signal;
      return new Promise((_,reject)=>signal.addEventListener("abort",()=>reject(Error("canceled"))));
    };
    api.prime("game");
    assert(!network.aborted);
    if(claimed){
      const result=api.document("game",controller.signal);
      controller.abort();
      await assert.rejects(result,/canceled/);
    }else ctx.document.dispatchEvent(new Event("visibilitychange"));
    assert(network.aborted);
  }
});
