"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {createHash,webcrypto}=require("node:crypto");
const {runInNewContext}=require("node:vm");
const {pack}=require("../scripts/mirror.cjs");
const {gzipSync}=require("node:zlib");
const client=readFileSync(require.resolve("../src/creator-mirror.js"),"utf8");

function transport(){
  const bytes=Buffer.from("<!doctype html>"+"visible play ".repeat(3000));
  const {id:packed,data}=pack(bytes);
  const build={bytes:bytes.length,hash:"c".repeat(40),packed,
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
