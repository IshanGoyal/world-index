"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {readSnapshot}=require("../api/trending.js");
const at=require("../data/trending.json").at+3600000;
const id="abcdef012345";
const valid={at,counts:{[id]:11},total:11};

test("read only the public aggregate and check its complete interval",async()=>{
  const result=await readSnapshot(at,async (url,options)=>{
    assert.equal(url,"https://raw.githubusercontent.com/IshanGoyal/world-index/world-opens/trending.json?v="+at/60000);
    assert.equal(options.credentials,"omit");
    return Response.json({...valid,visitors:5});
  });
  assert.deepEqual(result,{at,counts:valid.counts});
  for(const change of [{at:at+3600000},{at:at-1},{total:12},{total:null},
    {counts:[]},{counts:{bad:11}},{counts:{[id]:-1},total:-1},{counts:{[id]:1.5}}]){
    await assert.rejects(readSnapshot(at,async()=>Response.json({...valid,...change})));
  }
});
test("shared reads retain the latest complete snapshot on rollback or outage",async t=>{
  delete require.cache[require.resolve("../api/trending.js")];
  const handler=require("../api/trending.js");
  let now=at+3600000,calls=0;
  t.mock.method(Date,"now",()=>now);
  t.mock.method(globalThis,"fetch",async()=>[Response.json(valid),
    Response.json({...valid,at:at-3600000}),Response.error()][calls++]);
  async function get(){
    const res={setHeader(k,v){this[k]=v;},end(body){this.body=body;}};
    await handler({method:"GET"},res);
    assert.equal(res["X-Trending-Source"],"github");
    assert.equal(JSON.parse(res.body).at,at);
  }
  await Promise.all([get(),get()]);
  assert.equal(calls,1);
  now+=61000;
  await get();
  now+=61000;
  await get();
  assert.equal(calls,3);
});
test("every world stays in Trending and failed reads do not create false zeroes",async()=>{
  const fetch=async path=>path.startsWith("/api/")?Response.error():Response.json({at:Date.now()-3600000,counts:{[id]:11}});
  const ranking=require("node:vm").runInNewContext(
    require("node:fs").readFileSync(require.resolve("../src/ranking.js"),"utf8")+";WorldRanking.create()",
    {window:{fetch},fetch,location:{hostname:"tabtourist.com"},AbortSignal,Date});
  const rows=[{id:"000000000001",name:"A"},{id,name:"B"}];
  assert.equal(ranking.count(rows[0],"opens"),null);
  await ranking.refreshActivity(()=>{});
  ranking.sort(rows,"opens",false);
  assert.deepEqual(rows.map(w=>ranking.count(w,"opens")),[11,0]);
  assert.equal(ranking.count(rows[0],"total"),null);
});
test("an outage serves the dated release and rejects writes", async t=>{
  delete require.cache[require.resolve("../api/trending.js")];
  const handler=require("../api/trending.js");
  t.mock.method(globalThis,"fetch",async()=>Response.error());
  const get=async method=>{
    const res={setHeader(k,v){this[k]=v;},end(body){this.body=body;}};
    await handler({method},res);
    return res;
  };
  assert.equal((await get("POST")).statusCode,405);
  assert.equal((await get("HEAD")).body,undefined);
  const response=await get("GET");
  assert.equal(response["X-Trending-Source"],"release");
  assert.deepEqual(JSON.parse(response.body),require("../data/trending.json"));
});
