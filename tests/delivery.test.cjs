"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const inventory = require("../scripts/live-worlds.json");
const { routes } = require("../vercel.json");
const endpoint = require.resolve("../api/world-health.js");
const { project } = require(endpoint);
const [a,b,c] = inventory;
const held = ref => ({ref, paused:true, failures:2, passes:0, at:1});
const state = { version:1, lastRun:"", manual:[a.id,"ffffffffffff"], automatic:{
  [b.id]: held(b.ref), [c.id]: held(a.ref),
  eeeeeeeeeeee:held(c.ref)
} };

test("only current automatic holds and known manual IDs reach the player", () => {
  assert.deepEqual(project(state), [a.id,b.id]);
  assert.throws(()=>project({ ...state, version:2 }));
  assert.throws(()=>project({ ...state, manual:[{id:a.id}] }));
  assert.throws(()=>project({ ...state, automatic:null }));
  assert.throws(()=>project({ ...state, automatic:{fake:held(a.ref)} }));
  assert.throws(()=>project({ ...state, automatic:{[b.id]:held("invalid")} }));
  assert.throws(()=>project({ ...state, automatic:{[b.id]:{...held(b.ref), paused:"true"}} }));
  assert.deepEqual(project({ version:1, lastRun:"", manual:[], automatic:{} }),[]);
});

function invoke(method = "GET") {
  return new Promise((resolve,reject)=>{
    const headers={};
    const out = { setHeader(k,v){headers[k]=v;}, end(body){resolve({status:this.statusCode,headers,body});} };
    require(endpoint)({ method, url:"/api/world-health?target=ignored" },out).catch(reject);
  });
}

test("single fixed read coalesces misses, reveals no private data and rejects writes", async t => {
  delete require.cache[endpoint];
  const request = t.mock.method(globalThis,"fetch",async (url,options)=>{
    assert.match(url,/^https:\/\/raw\.githubusercontent\.com\/IshanGoyal\/world-index\/tour-health\/state\.json\?v=\d+$/);
    assert.equal(options.credentials,"omit");
    assert.equal(options.redirect,"error");
    return Response.json(state);
  });
  assert.equal((await invoke("POST")).status,405);
  assert.equal(request.mock.callCount(),0);
  const [r,head]=await Promise.all([invoke(),invoke("HEAD")]);
  assert.equal(r.status,200);
  assert.equal(head.body,undefined);
  assert.deepEqual(JSON.parse(r.body),{paused:[a.id,b.id],manual:[a.id]});
  assert.equal(r.headers["Cache-Control"],"no-store");
  assert.match(r.headers["Vercel-CDN-Cache-Control"], /s-maxage=10/);
  assert.equal(request.mock.callCount(),1);
});

test("an unreachable or invalid health branch never reports a healthy state", async t => {
  for (const response of [new Response("",{status:404}),new Response("bad json"),Response.json({paused:[]})]) {
    delete require.cache[endpoint];
    t.mock.method(globalThis,"fetch",async()=>response);
    const r=await invoke();
    assert.equal(r.status,503);
    assert.deepEqual(JSON.parse(r.body),{unavailable:true});
    assert.equal(r.headers["Cache-Control"],"no-store");
    t.mock.restoreAll();
  }
});

test("only content-addressed binaries are immutable, sandboxed attachments", () => {
  const match=path=>Object.assign({},...routes.filter(rule=>new RegExp("^"+rule.src+"$").test(path)).map(rule=>rule.headers));
  const file=match("/_worlds/"+a.files[0][1]+".bin");
  assert.equal(file["Content-Type"],"application/octet-stream");
  assert.equal(file["Content-Disposition"],"attachment");
  assert.match(file["Content-Security-Policy"],/sandbox/);
  assert.equal(file["X-Content-Type-Options"],"nosniff");
  assert.match(file["Cache-Control"],/immutable/);
  assert.equal(match("/_worlds/manifest.json")["Cache-Control"],"no-cache");
  for (const route of ["/", "/_worlds/index.html", "/_worlds/invalid.bin", "/api/world-health"])
    assert(!match(route)["Cache-Control"]);
});
