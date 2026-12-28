"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {join}=require("node:path");
const fs=require("node:fs");
const {tmpdir}=require("node:os");
const vm=require("node:vm");
const {createHash,webcrypto}=require("node:crypto");
const {mirrorCreators,releases,review,assemble}=require("../scripts/creator-mirror.cjs");
test("the lunar alternative requires two current controls on the exact build and both creator passes",()=>{
  const r=require("../data/regolith-candidate.json"),passes=require("../src/device-passes.js");
  const proof=require("../review/regolith-controls.json"),{alternate}=require("../scripts/regolith.cjs");
  const day=Date.parse(proof.checked);
  assert.equal(alternate(r,proof,passes,day),day+31*86400000);
  for(const delta of [{sha256:"x"},{touch:null},{desktop:{...proof.desktop,colors:4}},
      {touch:{...proof.touch,sha256:"x"}},{method:null},{url:"https://example.com/"}])
    assert.equal(alternate(r,{...proof,...delta},passes,day),null);
  assert.equal(alternate(r,proof,{...passes,touch:{}},day),null);
  assert.equal(alternate(r,proof,passes,day+31*86400000),null);
  assert.equal(alternate(r,proof,passes,day-1),null);
  assert.throws(()=>review({...r,modules:r.modules.slice(1)}));
  assert.throws(()=>review({...r,notices:r.notices.slice(1)}));
});
const client=fs.readFileSync(require.resolve("../src/creator-mirror.js"),"utf8");

test("creator hosting requires reviewed source, all notices and a pinned output",()=>{
  assert.deepEqual(releases.map(r=>r.id).sort(),["5792634e6849","973a4e308ee5","9e2b7fa1b098","b34a5e54cfd5"]);
  for(const r of releases){
    review(r);
    for(const change of [{id:"constructor"},{ref:"a".repeat(40)},{notices:r.notices.slice(1)},
      {sha256:""},{hostedUrl:"https://unknown.example/"},{entry:["../index.html",r.entry[1]]}])
      assert.throws(()=>review({...r,...change}));
  }
});

test("an unavailable source or expired review publishes no executable fallback",async t=>{
  const out=fs.mkdtempSync(join(tmpdir(),"creator-test-"));
  t.after(()=>fs.rmSync(out,{recursive:true,force:true}));
  fs.mkdirSync(join(out,"_worlds"));fs.mkdirSync(join(out,"src"));
  fs.writeFileSync(join(out,"src","creator-mirror.js"),client);
  let calls=0;
  const report=await mirrorCreators(out,{now:Math.max(...releases.map(r=>review(r).checked)),
    request:async(url,opts)=>{
      calls++;
      assert.equal(opts.redirect,"error");assert.equal(opts.credentials,"omit");
      return new Response("corrupt");
    }});
  assert.equal(calls,releases.length*2);
  assert.equal(report.worlds,0);
  assert.equal(report.unavailable.length,releases.length);
  assert.deepEqual(fs.readdirSync(join(out,"_worlds")),[]);
  assert(!require("../src/creator-mirror.js").has("toString"));
});

test("browser enforces same-origin fetch, size, SHA-256 and cancellation before returning HTML",async()=>{
  const r=releases[0], html="<!doctype html><html><head></head><body></body></html>";
  const files=new Map([[r.entry[1],Buffer.from(html)],...r.notices.map(f=>[f[1],Buffer.from("notice")])]);
  const {bytes,meta}=assemble(r,files);
  assert.match(bytes.toString(),/connect-src 'none'/);
  assert.match(bytes.toString(),/Recycling Sorter by Jared Friedman/);
  assert.equal(createHash("sha256").update(bytes).digest("hex"),meta.sha256);
  let data=bytes,calls=0;
  const ctx={crypto:webcrypto,TextDecoder,AbortController,setTimeout,clearTimeout,
    fetch:async(url,opts)=>{
      assert.equal(url,"/_worlds/"+meta.hash+".bin");
      assert.equal(opts.mode,"same-origin");
      assert.equal(opts.credentials,"omit");
      assert.equal(opts.redirect,"error");
      calls++;
      return new Response(data);
    }};
  const browser=vm.runInNewContext(client.replace("/*verified-creator-builds*/{}",JSON.stringify({[r.id]:meta}))+"\nCreatorMirror",ctx);
  await assert.rejects(browser.document("unknown"));
  await assert.rejects(browser.document(r.id,AbortSignal.abort()));
  assert.equal(calls,0);
  assert.equal(await browser.document(r.id),bytes.toString());
  for(data of [Buffer.alloc(bytes.length),bytes.subarray(2),Buffer.concat([bytes,bytes])])
    await assert.rejects(browser.document(r.id));
});

test("Black Hole Square keeps supporter checks and starts without a supporter entitlement",()=>{
  const r=releases.find(r=>r.id==="5792634e6849");
  const demo='z.Z.save("payed",!0);';
  const sample=`<html><head><link rel="manifest" href="manifest.json"><link rel="icon" type="image/png" href="icon.png"><link rel="apple-touch-icon" href="icon.png"><meta name="monetization" content="$ilp.uphold.com/N3GyWXpENLq4"></head><body>
  5378:(e,t,a)=>{stub},2272:(e,t,a)=>{},d={bass:[]};let m=!1;
  ${demo}z.Z.load("payed")?levels.wm:levels.sequence;
  localStorage.getItem(r.u2+" Data"),localStorage.setItem(r.u2+" Data",JSON.stringify(s))
  ,"serviceWorker"in navigator&&window.addEventListener("load",(e=>{navigator.serviceWorker.register("./sw.js").then((e=>{}),(e=>{}))}))
  </body></html>`;
  const build=html=>assemble(r,new Map([[r.entry[1],Buffer.from(html)],[r.notices[0][1],Buffer.from("license")]]));
  const result=build(sample).bytes.toString();
  assert(result.includes('z.Z.load("payed")?levels.wm:levels.sequence'));
  assert(!/save\("payed"|localStorage|serviceWorker|playSong|bass:/.test(result));
  assert.throws(()=>build(sample.replace(demo,demo+demo)),/Unexpected game markup/);
});

test("Potkukelkka uses only pinned procedural graphics, gameplay and both MIT notices",()=>{
  const r=releases.find(r=>r.id==="9e2b7fa1b098");
  review(r);
  assert.equal(r.modules.length,6);
  assert(r.modules.every(([file])=>!file.includes("audio")));
  for(const change of [{modules:r.modules.slice(1)}, {modules:r.modules.concat([["public/audio.js","f".repeat(40)]])},
      {sha256:"f".repeat(64)}, {entry:[r.entry[0],"0".repeat(40)]}, {notices:r.notices.slice(0,1)}])
    assert.throws(()=>review({...r,...change}));
  assert.throws(()=>assemble(r,new Map()),/three.core.js/);
});
