"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {summarize}=require("../scripts/x-snapshot.cjs");
const pid="2113177383658561721";
const post_url="https://x.com/mrdoob/status/"+pid;
const rows=[{world_id:"a",post_url},{world_id:"b",post_url:""}];
const now=Date.UTC(2026,11,27,20);
const sample=(hours,views)=>({...rows[0],observed_at:new Date(now-hours*3600000).toISOString(),views});
const result=(...obs)=>summarize(rows,{[pid]:100},obs,now);
test("untimed Grok totals never become 24 hour counts",()=>{
  assert.equal(result().a.total,100);
  assert.equal(result(sample(0,160)).a.day,null);
  assert.equal(result().b,undefined);
});
test("X view changes need the same post one day apart",()=>{
  assert.equal(result(sample(0,155),sample(24,101)).a.day,54);
  assert.equal(result(sample(24,0),sample(0,0)).a.day,0);
  for(const old of [sample(1,10),sample(48,10),sample(24,170),sample(24,-1),
    {...sample(24,50),post_url:post_url+"1"},{...sample(24,50),world_id:"b"}]){
    assert.equal(result(sample(0,155),old).a.day,null);
  }
  assert.equal(result(sample(60,50),sample(36,70)).a.day,null);
});

const {collect,lookup,limited,run}=require("../scripts/x-daily.cjs");
const {read,day,tolerance}=require("../scripts/x-data.cjs");
const ranking=require("../src/ranking.js");
test("24h includes first-day posts only when all measured views fall in the snapshot window",()=>{
  const snowflake=ms=>String((BigInt(ms)-1288834974657n)<<22n);
  const first={post:snowflake(now-day+1),at:now,total:37,day:null};
  const count=(changes={},clock=now)=>ranking.prepare({w:{...first,...changes}},clock).w.day;
  assert.equal(count(),37);
  assert.equal(count({total:0}),0);
  assert.equal(count({day:11}),11);
  assert.equal(count({post:snowflake(now-day)}),null);
  assert.equal(count({post:snowflake(now+1)}),null);
  assert.equal(count({post:"bad-id"}),null);
  assert.equal(count({at:null}),null);
  assert.equal(count({at:now+1}),null);
  assert.equal(count({},now+day+tolerance),null);
});
test("daily ranking mixes actual deltas and new posts, preserves zero and expires on outage",async()=>{
  const a={post:"2137204191105777756",at:now,total:40,day:null};
  const b={post:pid,at:now,total:8800,day:9};
  const readings={a,b,c:{...b,day:0},d:{...b,day:null,total:99999}};
  let clock=now;
  const fetch=async()=>clock===now?Response.json(readings):Response.error();
  const view=require("node:vm").runInNewContext(
    require("node:fs").readFileSync(require.resolve("../src/ranking.js"),"utf8")+";WorldRanking.create()",
    {window:{fetch},fetch,location:{hostname:"localhost"},Date:{now:()=>clock}});
  await view.refresh(()=>{});
  const worlds=["d","c","b","a"].map(id=>({id,name:id}));
  const ranked=worlds.filter(w=>view.count(w,"day")!=null);
  view.sort(ranked,"day");
  assert.deepEqual(ranked.map(w=>view.count(w,"day")),[40,9,0]);
  assert.equal(view.count(worlds[0],"total"),99999);
  clock+=day+tolerance;
  await view.refresh(()=>{});
  assert.equal(view.count({id:"a"},"day"),null);
  assert.equal(view.count({id:"a"},"total"),40);
});
const id="00000000000a", same="00000000000b";
const batch=[{world_id:id,post_url},{world_id:same,post_url}];
const prior={[id]:{post:pid,at:now-day,total:111,day:10}};
const options={clock:()=>now,pause:async()=>{},fetchCount:async()=>125};
test("one public measurement covers shared posts, retries do not erase growth",async()=>{
  const a=await collect(batch,prior,{},options);
  assert.equal(a.updated,1);
  assert.equal(a.metrics[id].day,14);
  assert.deepEqual(a.metrics[same],a.metrics[id]);
  const b=await collect(batch,a.metrics,prior,options);
  assert.equal(b.due,0);
  assert.deepEqual(b.metrics,a.metrics);
  const remapped=await collect([{world_id:id,post_url:post_url+"1"}],prior,{},options);
  assert.equal(remapped.metrics[id].day,null);
  assert.equal(remapped.metrics[id].total,125);
});
test("missed days, provider corrections, failures and rate limits",async()=>{
  const missing=await collect(batch,prior,{}, {...options,fetchCount:async()=>null});
  assert.equal(missing.metrics[id].total,111);
  const partial=await collect(batch,prior,{}, {...options,fetchCount:async()=>limited});
  assert.equal(partial.stopped,true);
  assert.equal(partial.updated,0);
  const late=await collect(batch,prior,{}, {...options,clock:()=>now+tolerance+1});
  assert.equal(late.metrics[id].day,null);
  const correction=await collect(batch,prior,{}, {...options,fetchCount:async()=>101});
  assert.equal(correction.metrics[id].day,null);
  assert.equal(read(JSON.stringify(prior),now+tolerance)[id].day,null);
});
test("only correct public X post IDs and unrounded integer counts are admitted",async()=>{
  const fake=(tweet,status=200)=>async(url,opts)=>{
    assert.equal(url,"https://api.fxtwitter.com/mrdoob/status/"+pid);
    assert.equal(opts.redirect,"error");
    assert.equal(opts.headers,undefined);
    return Response.json({tweet},{status});
  };
  assert.equal(await lookup(post_url,fake({id:pid,views:0})),0);
  assert.equal(await lookup(post_url,fake({},429)),limited);
  assert.equal(await lookup("https://example.com/"+pid,fake({})),null);
  for(const tweet of [{id:pid+"1",views:12},{id:pid,views:-1},{id:pid,views:"10K"},{id:pid,likes:99}])
    assert.equal(await lookup(post_url,fake(tweet)),null);
  for(const input of [[],{},null,{bad:prior[id]},{[id]:{...prior[id],at:now+1}},
    {[id]:{...prior[id],total:"x"}},{[id]:{...prior[id],day:999}}])
    assert.throws(()=>read(JSON.stringify(input),now));
});
test("endpoint rejects writes, drops extra fields and coalesces concurrent reads",async t=>{
  const handler=require("../api/x-views.js");
  let requests=0;
  t.mock.method(globalThis,"fetch",async(url,options)=>{
    assert.match(url,/^https:\/\/raw\.githubusercontent\.com\/IshanGoyal\/world-index\/x-views\/views\.json\?v=\d+$/);
    assert.equal(options.redirect,"error");
    requests++;
    return Response.json({[id]:{...prior[id],at:Date.now()-10000,extra:"ignored"}});
  });
  const get=async method=>{
    const res={setHeader(){},end(body){this.body=body;}};
    await handler({method,url:"/api/x-views?target=ignored"},res);
    return res;
  };
  assert.equal((await get("POST")).statusCode,405);
  const [a,b]=await Promise.all([get("GET"),get("HEAD")]);
  assert.equal(a.statusCode,200);
  assert.equal(b.body,undefined);
  assert.equal(JSON.parse(a.body)[id].extra,undefined);
  assert.equal(requests,1);
});
test("concurrent misses share the full ranking read and recover after a failed batch",async t=>{
  const handler=require("../api/x-views.js");
  let reads=0;
  t.mock.method(require("../scripts/grok-store.cjs"),"snapshot",async()=>{
    if(++reads===1)throw Error("offline");
    return {[id]:{post:pid,total:reads,at:Date.now()}};
  });
  async function get(method){
    const res={setHeader(){},end(body){this.body=body;}};
    await handler({method},res);
    return res;
  }
  const batch=()=>Promise.all(Array.from({length:12},(_,i)=>get(i===0?"HEAD":"GET")));
  const failed=await batch();
  assert.equal(reads,1);
  assert(failed.every(r=>r.statusCode===503));
  const fresh=await batch();
  assert.equal(reads,2);
  assert(fresh.every(r=>r.statusCode===200));
  assert.equal(fresh[0].body,undefined);
  assert(fresh.slice(1).every(r=>JSON.parse(r.body)[id].total===2));
  assert.equal(JSON.parse((await get("GET")).body)[id].total,3);
});
test("writer refuses branch and pull request contexts",async()=>{
  for(const env of [{GITHUB_REF:"refs/heads/demo",GITHUB_EVENT_NAME:"schedule"},
    {GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"pull_request"}])
    await assert.rejects(run({...env,GITHUB_TOKEN:"test",GITHUB_REPOSITORY:"IshanGoyal/world-index",
      GITHUB_SHA:"a".repeat(40)}),/Invalid refresh context/);
});
test("ranking prefers daily data, keeps it on outages and expires stale growth",async()=>{
  let clock=now, online=false;
  const paths=[];
  const fetch=async path=>{
    paths.push(path);
    if(path.startsWith("/api/"))return online?Response.json({[id]:{...prior[id],at:now,total:129,day:18}}):Response.error();
    return Response.json({[id]:{...prior[id],day:null}});
  };
  const ranking=require("node:vm").runInNewContext(
    require("node:fs").readFileSync(require.resolve("../src/ranking.js"),"utf8")+";WorldRanking.create()",
    {window:{fetch},fetch,location:{hostname:"tabtourist.com"},AbortSignal,Date:{now:()=>clock}});
  const update=()=>{};
  await ranking.refresh(update);
  assert.equal(ranking.count({id},"total"),111);
  clock+=14999;
  await ranking.refresh(update);
  assert.deepEqual(paths,["/api/x-views","/data/x-views.json"]);
  online=true;
  clock++;
  await ranking.refresh(update);
  assert.equal(ranking.count({id},"day"),18);
  online=false;
  clock+=3600000;
  await ranking.refresh(update);
  assert.equal(ranking.count({id},"total"),129);
  clock+=day;
  await ranking.refresh(update);
  assert.equal(ranking.count({id},"day"),null);
  assert.equal(paths.filter(p=>p.startsWith("/data/")).length,1);
});
test("the release snapshot is tied to the reviewed public post IDs",()=>{
  const targets=require("../scripts/x-targets.cjs")(require("../tracking/baseline.json"));
  const data=read(JSON.stringify(require("../data/x-views.json")));
  for(const w of targets){
    if(data[w.world_id])assert.equal(require("../scripts/x-data.cjs").post(w.post_url),data[w.world_id].post);
  }
});

test("24h X rankings retain unmeasured worlds and separate real zeroes from unknowns",async()=>{
  let clock=now;
  const values={
    a:{post:pid,total:8,day:0,at:now},
    b:{post:pid,total:90,day:7,at:now-300000},
    c:{post:pid,total:99999,day:null,at:now},
    d:{post:pid,total:800,day:6,at:now-day-tolerance},
    e:{post:pid,total:80,day:7,at:now+1},
    f:{post:pid,total:13,day:16,at:now},
  };
  const fetch=async path=>{
    assert.equal(path,"/api/x-views");
    return Response.json(values);
  };
  const view=require("node:vm").runInNewContext(
    require("node:fs").readFileSync(require.resolve("../src/ranking.js"),"utf8")+";WorldRanking.create()",
    {window:{fetch},fetch,location:{hostname:"tabtourist.com"},Date:class extends Date {static now(){return clock;}}});
  assert.equal(view.ready(),false);
  await view.refresh(()=>{});
  assert.equal(view.ready(),true);
  const list=["a","d","g","c","f","b","e"].map(id=>({id,name:id}));
  view.sort(list,"day",false);
  assert.deepEqual(list.map(w=>w.id),["b","a","c","d","e","f","g"]);
  assert.deepEqual(list.map(w=>view.count(w,"day")),[7,0,null,null,null,null,null]);
  assert.match(view.note("day",list),/X views.*24h.*updated/i);
  assert.match(view.note("day"),/X views.*24h/i);
  assert.match(view.description(list.at(-1),"day"),/No 24h X measurement/);
  view.sort(list,"total",false);
  assert.equal(list[0].id,"c");
});

test("a 24h change expires within a cache period without fetching again",async()=>{
  let clock=now,requests=0,updates=0;
  const fetch=async()=>{
    requests++;
    return Response.json({[id]:{post:pid,total:90,day:7,at:now-day-tolerance+1000}});
  };
  const view=require("node:vm").runInNewContext(
    require("node:fs").readFileSync(require.resolve("../src/ranking.js"),"utf8")+";WorldRanking.create()",
    {window:{fetch},fetch,location:{hostname:"tabtourist.com"},Date:{now:()=>clock}});
  const update=()=>updates++;
  await view.refresh(update);
  assert.equal(view.count({id},"day"),7);
  clock+=1000;
  assert.equal(view.count({id},"day"),null);
  await view.refresh(update);
  await view.refresh(update);
  assert.equal(view.count({id},"total"),90);
  assert.equal(requests,1);
  assert.equal(updates,2);
});

test("a late retry supplies a baseline for the same slot tomorrow without inventing a gain",async()=>{
  const late=now+3*3600000;
  const attempt=(prior,at,total)=>collect(batch,prior,{},{
    ...options,clock:()=>at,fetchCount:async()=>total
  });
  const first=await attempt(prior,late,137);
  assert.equal(first.metrics[id].day,null);
  const early=await attempt(first.metrics,now+day,150);
  assert.equal(early.due,0);
  assert.equal(early.metrics[id].at,late);
  const next=await attempt(early.metrics,late+day,156);
  assert.equal(next.metrics[id].day,19);
});

function distinctPosts(count){
  return Array.from({length:count},(_,i)=>({
    world_id:i.toString(16).padStart(12,"0"),
    post_url:"https://x.com/creator/status/"+(BigInt(pid)+BigInt(i))
  }));
}

test("806 slow lookups finish inside the budget with globally spaced starts",async()=>{
  const rows=distinctPosts(806);
  let time=now,active=0,peak=0;
  const events=[],starts=[];
  const wait=ms=>new Promise(resolve=>events.push({at:time+ms,resolve}));
  const result=collect(rows,{},{},{
    scheduled:true,clock:()=>time,pause:wait,
    fetchCount:async()=>{
      starts.push(time);
      peak=Math.max(peak,++active);
      await wait(5000);
      active--;
      return 125;
    }
  });
  // Advance the simulated clock one timer at a time, including slow responses.
  while(events.length){
    events.sort((a,b)=>a.at-b.at);
    const next=events.shift();
    time=next.at;
    next.resolve();
    await new Promise(setImmediate);
  }
  const run=await result;
  assert.equal(run.attempted,rows.length);
  assert.equal(run.updated,rows.length);
  assert.equal(run.stopped,false);
  assert.equal(peak,4);
  assert.equal(active,0);
  assert(time-now>15*60000 && time-now<25*60000);
  for(const [i,row] of rows.entries()){
    if(i)assert(starts[i]-starts[i-1]>=650);
    assert.equal(run.metrics[row.world_id].at,starts[i]+5000);
  }
});

test("rate limits stop new requests and outstanding successes keep their own timestamps",async()=>{
  const rows=distinctPosts(10),pending=[];
  let time=now;
  const result=collect(rows,{},{},{
    ...options,clock:()=>time,fetchCount:()=>new Promise(resolve=>pending.push(resolve))
  });
  await new Promise(setImmediate);
  assert.equal(pending.length,4);
  pending[2](limited);
  await new Promise(setImmediate);
  pending[3](33);
  await new Promise(setImmediate);
  time+=700;
  pending[1](22);
  pending[0](11);
  const run=await result;
  assert.equal(run.stopReason,"rate limit");
  assert.equal(run.attempted,4);
  assert.equal(run.updated,3);
  assert.equal(run.metrics[rows[3].world_id].at,now);
  assert.equal(run.metrics[rows[0].world_id].at,time);
  assert.equal(run.metrics[rows[0].world_id].total,11);
  assert.equal(run.metrics[rows[2].world_id],undefined);
});

test("repeated lookup errors stop the queue and preserve the last known total",async()=>{
  const rows=distinctPosts(20);
  const old={[rows[0].world_id]:prior[id]};
  const run=await collect(rows,old,{},{...options,fetchCount:async()=>{throw Error("unavailable");}});
  assert.equal(run.stopReason,"consecutive failures");
  assert.equal(run.attempted,8);
  assert.equal(run.updated,0);
  assert.equal(run.metrics[rows[0].world_id].total,111);
});

test("urgent X pairs are saved before timeout and the next pass collects only outstanding posts",async()=>{
  let time=now;
  const rows=[{world_id:same,post_url:post_url+"1"},batch[0]];
  const requests=[];
  const timed={...options,clock:()=>time,fetchCount:async url=>{
    requests.push(url);
    time+=25*60000;
    return 125;
  }};
  const partial=await collect(rows,prior,{},timed);
  assert.equal(partial.stopped,true);
  assert.equal(partial.stopReason,"time limit");
  assert.equal(partial.attempted,1);
  assert.equal(partial.metrics[id].day,14);
  assert.deepEqual(requests,[post_url]);
  const resumed=await collect(rows,partial.metrics,{},timed);
  assert.equal(resumed.stopped,false);
  assert.equal(resumed.metrics[id].day,14);
  assert.equal(resumed.metrics[same].day,null);
  assert.deepEqual(requests,[post_url,post_url+"1"]);
});

test("reviewed posts are searchable without changing attribution, ranking or eligibility",()=>{
  const {publicFiles,retired}=require("../scripts/world-export.cjs");
  const files=publicFiles();
  const parse=s=>JSON.parse(s.slice(s.indexOf(" = ")+3).trim().slice(0,-1));
  const full=parse(files.get("data/catalog.js")).worlds;
  const slim=parse(require("../scripts/player-catalog.cjs").playerCatalog(files.get("data/catalog.js"))).worlds;
  const player=require("node:vm").runInNewContext([files.get("src/tour-picks.js"),files.get("src/hosted-list.js"),
    require("node:fs").readFileSync(require.resolve("../src/hosted.js"),"utf8"),"HostedPlayer"].join("\n"),{URL});
  const rows=[...slim];
  player.extend(rows,Math.max(...player.approvals.map(a=>player.validity(a).checked)),true);
  const scope=new Set(rows);
  const index=require("../src/search.js").build(rows);
  const byId=new Map(rows.map(w=>[w.id,w]));
  const ranked=require("../tracking/verified-posts.json");
  const references=require("../tracking/reference-posts.json");
  const targets=require("../scripts/x-targets.cjs")(require("../tracking/baseline.json"));
  const target=new Map(targets.map(w=>[w.world_id,w.post_url]));
  for(const [id,url] of [...Object.entries(ranked),...Object.entries(references)]){
    assert.match(url,/^https:\/\/x\.com\/\w+\/status\/\d{14,21}$/);
    if(retired.has(id)){
      assert(!byId.has(id));
      continue;
    }
    const world=byId.get(id);
    assert(world,id);
    for(const query of [url,"@"+url.split("/")[3]])
      assert(index.query(query,scope).scores?.has(world),query);
    if(references[id]===url)assert.notEqual(target.get(id),url);
  }
  const ride=full.find(w=>w.id==="e6d305b251ab");
  assert.equal(ride.post,ride.evidence.url);
  assert.match(ride.post,/reddit\.com/);
  assert(ride.creatorPosts.includes(ranked[ride.id]));
  const vancouver="4c761d524cfd";
  assert.deepEqual(byId.get(vancouver).creatorPosts,[ranked[vancouver],references[vancouver]]);
  assert.equal(target.get(vancouver),ranked[vancouver]);
  const city="47990716abb4";
  assert(byId.get(city).creatorPosts.includes(references[city]));
  assert.equal(require("../data/x-views.json")[city],undefined);
});

test("daily retries retain the last pair, never replace a positive total with a missing counter",async()=>{
  const missing=await collect(batch,prior,{}, {...options,fetchCount:async()=>0});
  assert.equal(missing.updated,0);
  assert.equal(missing.metrics[id].total,111);
  const {metrics}=await collect(batch,missing.metrics,{},options);
  assert.deepEqual(metrics[id].previous,{post:pid,total:111,at:now-day});
  const json=JSON.stringify(metrics);
  assert.equal(read(json,now)[id].previous,undefined);
  assert.deepEqual(read(json,now,true),metrics);
  metrics[id].previous.post+="1";
  assert.equal(read(JSON.stringify(metrics),now,true)[id].previous,undefined);
});

test("the single daily run aligns imported baselines without losing a genuine window",async()=>{
  const lastRun=Date.UTC(2026,11,29,23,36);
  const late={...prior[id],at:Date.UTC(2026,11,29,4,56),day:null};
  const sample=(row,scheduled=true,covered=new Set())=>collect(batch,{[id]:row},{},{
    ...options,clock:()=>lastRun,scheduled,covered
  });
  assert.equal((await sample(late,false)).due,0);
  assert.equal((await sample(late,true,new Set([pid]))).due,0);
  assert.equal((await sample({...late,day:0})).due,0);
  assert.equal((await sample({...late,at:Date.UTC(2026,11,29,23,24)})).due,0);
  const retry=await sample(late);
  assert.equal(retry.updated,1);
  assert.equal(retry.metrics[id].day,null);
  assert.equal(retry.metrics[id].previous.at,late.at);
  const next=await collect(batch,retry.metrics,{},{
    ...options,clock:()=>lastRun+day,fetchCount:async()=>146
  });
  assert.equal(next.metrics[id].day,21);
});

test("an imported midday reading keeps the scheduled comparison across runs",async()=>{
  const before={[id]:{...prior[id],day:null}};
  const extra={[id]:{post:pid,at:now-18*3600000,total:120,day:null}};
  const push=await collect(batch,before,extra,{...options,clock:()=>now-17*3600000});
  assert.equal(push.due,0);
  assert.equal(push.metrics[id].total,120);
  assert.equal(push.metrics[id].previous.at,now-day);
  const due=await collect(batch,push.metrics,extra,options);
  assert.equal(due.updated,1);
  assert.equal(due.metrics[id].total,125);
  assert.equal(due.metrics[id].day,14);
  assert.equal(due.metrics[id].previous.at,now-day);
  assert.equal((await collect(batch,due.metrics,extra,options)).due,0);
  const correction=await collect(batch,push.metrics,extra,{...options,fetchCount:async()=>119});
  assert.equal(correction.metrics[id].day,null);
  const late=await collect(batch,push.metrics,extra,{...options,clock:()=>now+tolerance+1});
  assert.equal(late.due,0);
  const retry=await collect(batch,push.metrics,extra,{...options,fetchCount:async()=>null});
  assert.equal(retry.metrics[id].previous.at,now-day);
  assert.equal((await collect(batch,retry.metrics,extra,options)).metrics[id].day,14);
});

test("newer totals keep a timed comparison until expiry without carrying it across posts",async()=>{
  let time=now;
  let row={post:pid,total:111,day:9,at:now-day};
  const fetch=async()=>Response.json({[id]:row});
  const view=require("node:vm").runInNewContext(
    require("node:fs").readFileSync(require.resolve("../src/ranking.js"),"utf8")+";WorldRanking.create()",
    {window:{fetch},fetch,location:{hostname:"localhost"},Date:class extends Date{static now(){return time;}}});
  const refresh=()=>view.refresh(()=>{});
  await refresh();
  row={...row,total:132,day:null,at:time};
  await refresh();
  assert.equal(view.count({id},"day"),9);
  assert.equal(view.count({id},"total"),132);
  time+=tolerance;
  await refresh();
  assert.equal(view.count({id},"day"),null);
  row={...row,day:22};
  await refresh();
  row={...row,day:null,post:pid+"1"};
  await refresh();
  assert.equal(view.count({id},"day"),null);
});

test("Grok totals without an exact observation time cannot start a 24h comparison",()=>{
  const seed=require("../tracking/baseline.json");
  const targets=require("../scripts/x-targets.cjs")(seed);
  const counts=summarize(targets,seed,[]);
  for(const [world,post,total] of [
    ["776ec4ebb554","2136974569982308699",6],
    ["bce6ef71780f","2136786496879292868",7],
    ["52d4ba3b77e4","2114815921403695196",17]
  ]){
    assert.deepEqual(counts[world],{post,total,day:null,at:null});
  }
  assert.equal(counts["47990716abb4"],undefined);
  assert.equal(require("../tracking/reference-posts.json")["52d4ba3b77e4"],
    "https://x.com/biko8/status/2122778315404836981");
});

test("one scheduled X collection with five minutes reserved for publishing",{
  skip:!!process.env.VERCEL && !require("node:fs").existsSync(".github/workflows/x-views.yml")
},()=>{
  const workflow=require("node:fs").readFileSync(".github/workflows/x-views.yml","utf8");
  assert.match(workflow,/^    timeout-minutes: 30$/m);
  assert.deepEqual([...workflow.matchAll(/- cron: '([^']+)'/g)].map(m=>m[1]),["36 23 * * *"]);
});

test("no network lookups on a snapshot import",async()=>{
  let calls=0;
  const next=await collect(batch,prior,{[id]:{post:pid,at:now-3600000,total:144,day:null}},
    {...options,importOnly:true,fetchCount:async()=>{calls++;return 999;}});
  assert.equal(calls,0);
  assert.equal(next.due,0);
  assert.equal(next.metrics[id].total,144);
  assert.equal(next.metrics[id].previous.at,now-day);
});
