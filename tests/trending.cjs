"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {aggregate}=require("../api/trending.js");
const at=Date.UTC(2026,11,27,21);
const id="abcdef012345";
const row={"eventData/world":id,count:11,visitors:5};

test("opens use the last complete 24 hours and omit visitor details",async()=>{
  const result=await aggregate(at,"test",async url=>{
    const q=new URL(url).searchParams;
    assert.equal(+q.get("until"),at-1);
    assert.equal(+q.get("since"),at-86400000);
    assert.equal(q.get("filter"),"eventName in ('tour_stop','world_open','random_original')");
    return Response.json({data:[row]});
  });
  assert.deepEqual(result,{at,counts:{[id]:11}});
  await assert.rejects(aggregate(at,"test",async()=>Response.json({data:[{...row,count:-1}]})));
});
test("split truncated analytics results and never treat failed fragments as zero",async()=>{
  const result=await aggregate(at,"test",async url=>{
    const filter=new URL(url).searchParams.get("filter");
    return Response.json({data:!filter.includes("startswith")?Array(100).fill(row):
      filter.includes("'a'")?[row]:[]});
  });
  assert.deepEqual(result.counts,{[id]:11});
  await assert.rejects(aggregate(at,"test",async()=>Response.json({data:Array(100).fill(row)})));
});
test("every world stays in Trending and failed reads do not create false zeroes",async()=>{
  const fetch=async path=>path.startsWith("/api/")?Response.error():Response.json({at,counts:{[id]:11}});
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
