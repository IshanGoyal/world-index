"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {createHmac}=require("node:crypto");
const {initial,buildTargets,targets,ingest,combine,manifest,slot}=require("../scripts/grok-history.cjs");
const {day,tolerance}=require("../scripts/x-data.cjs");
const store=require("../scripts/grok-store.cjs");
const {handler}=require("../api/grok-views.js");
const rank=require("../src/ranking.js");
const now=Date.UTC(2027,0,5,12),post="2137002722973171827";
const row=(time,views,id=post)=>({post:id,views,at:new Date(time).toISOString()});
const allowed=new Map([[post,{post,worlds:[{id:"w"},{id:"shared"}]}]]);
const measure=(s,t,n)=>ingest(s,[row(t,n)],t,allowed,{});
const read=(s,t,d={})=>rank.prepare(combine(d,s,t,allowed,{}),t);

test("manifest deduplicates posts and rotates groups including outside the shuffle",()=>{
  const ids=["1","2","3","4","5","6"].map(p=>post.slice(0,-1)+p);
  const rows=ids.concat(ids[0]).map((id,i)=>({post_url:"https://x.com/creator/status/"+id,world_id:String(i)}));
  const list=buildTargets(rows,{desktop:["0","1"],touch:["0","2"],arcade:["5"]});
  assert.equal(list.get(ids[0]).worlds.length,2);
  const state=initial(),daily={0:{post:ids[0],total:100,at:now,day:10}};
  const first=manifest(state,daily,now,list);
  assert.equal(first.tracked,5);
  assert.equal(first.groups.trending.tracked,1);
  assert.equal(first.groups.tabFriendly.tracked,1);
  assert.equal(first.groups.shuffle.tracked,3);
  assert.equal(first.groups.nonplayable.tracked,2);
  assert.equal(first.intervalMinutes,1440);
  assert.deepEqual(first.targets,manifest(state,daily,now+slot,list).targets);
  assert.equal(new Set(first.targets.map(t=>t.post)).size,5);
  ingest(state,[row(now,101,ids[0])],now,list,{});
  assert.equal(manifest(state,daily,now,list).groups.tabFriendly.fresh,1);
  assert.equal(manifest(state,daily,now+day-1,list).fresh,1);
  assert.equal(manifest(state,daily,now+day,list).fresh,0);
});
test("batch validation is atomic, never overwrites with placeholder zero or a replay",()=>{
  const s=initial();
  for(const bad of [row(now,-1),row(now,1.3),row(now+1,5),row(now-2*slot-1,8),
    row(now,9,"2137002722973171800"),row(now,"7"),{...row(now,1),at:"yesterday"}]){
    assert.throws(()=>ingest(s,[bad],now,allowed,{}));
  }
  assert.throws(()=>ingest(s,[row(now,2),row(now,3)],now,allowed,{}));
  assert.deepEqual(s,initial());
  assert.equal(measure(s,now,45),1);
  assert.equal(measure(s,now,86),0);
  assert.equal(measure(s,now+10,0),0);
  assert.equal(measure(s,now+20,48),1);
  assert.equal(s.history[post].length,1);
  assert.equal(read(s,now+20).shared.total,48);
  assert.equal(read(s,now+20).w.day,null);
});
test("multi-day simulation uses same-post 24h pairs, bounds state and handles corrections",()=>{
  const s=initial();
  for(let i=0;i<=300;i++)measure(s,now+i*slot,400+i);
  const end=now+300*slot;
  assert.equal(read(s,end).w.day,96);
  assert.ok(s.history[post].length<=195);
  measure(s,end+slot,3);
  assert.equal(read(s,end+slot).w.day,null);
  assert.equal(read(s,end+slot,{w:{post:"other",total:2,day:null,at:end}}).w.post,"other");
  const missed=initial();
  measure(missed,now,100);
  measure(missed,now+day+tolerance+1,130);
  assert.equal(read(missed,now+day+tolerance+1).w.day,null);
});
test("a newer total never falsely advances the time of an older valid delta",()=>{
  const s=initial();
  const daily={w:{post,at:now,total:50,day:17}};
  measure(s,now+slot,60);
  const r=read(s,now+slot,daily).w;
  assert.deepEqual(r,{post,at:now+slot,total:60,day:17,dayAt:now});
  assert.equal(rank.prepare({r},now+day+tolerance).r.day,null);
  assert.equal(daily.w.day,17);
  measure(s,now+day,75);
  assert.equal(read(s,now+day,daily).w.day,25);
});
test("private blob round trip uses conditional updates and fails closed on invalid reads",async()=>{
  let bytes;
  const sdk={get:async(p,o)=>{
    assert.equal(o.useCache,false);
    return bytes?{blob:{etag:"version"},stream:new Response(bytes).body}:null;
  },put:async(p,b,o)=>{
    assert.equal(o.access,"private");
    assert.equal(o.allowOverwrite,!!bytes);
    assert.equal(o.ifMatch,bytes?"version":undefined);
    bytes=b;
  }};
  const s=(await store.load(sdk)).state;
  s.owner="private"; measure(s,now,20);
  await store.save(s,undefined,sdk);
  const next=await store.load(sdk);
  assert.deepEqual(next.state,s);
  await store.save(next.state,next.etag,sdk);
  bytes=Buffer.from("broken");
  await assert.rejects(store.load(sdk));
});
test("one private pairing, authenticated submissions, expiry, safe retries and private reads",async()=>{
  const key="a".repeat(64),expiry=now+60000,nonce="b".repeat(64);
  const code=createHmac("sha256",key).update("pair:"+expiry).digest("hex");
  let state=initial(),writes=0,time=now,broken=false;
  const api=handler({configured:()=>true,daily:async()=>({}),load:async()=>({state:structuredClone(state)}),
    save:async s=>{if(broken)throw Error("conflict");state=s;writes++;}},expiry+"."+key,()=>time);
  const call=async(auth,body,method="POST",query="")=>{
    const res={setHeader(){},end(s){this.data=s?JSON.parse(s):{};}};
    await api({method,url:"/api/grok-views"+query,headers:{
      authorization:"Bearer "+auth,"content-type":"application/json"},body},res);
    return {code:res.statusCode,...res.data};
  };
  const pair={action:"pair",nonce};
  assert.equal((await call("ignored",pair)).code,401);
  assert.equal((await call(code,null,"GET")).targets.length,targets().size);
  for(const query of ["?setup=1","?status=1","?missing=1"])
    assert.equal((await call(code,null,"GET",query)).code,404);
  const {token}=await call(code,pair);
  assert.equal((await call(code,null,"GET")).code,404);
  assert.equal((await call(token,null,"GET","?setup=1")).code,404);
  assert.equal((await call(token,null,"HEAD")).code,200);
  assert.equal((await call(token,null,"GET")).targets.length,targets().size);
  assert.equal(typeof token,"string");
  assert.equal((await call(code,pair)).token,token);
  assert.equal((await call(code,{...pair,nonce:"f".repeat(64)})).code,409);
  time=expiry;
  assert.equal((await call(code,pair)).code,401);
  assert.equal((await call(token,{items:[]})).code,400);
  const sample={items:[row(time,200,targets().keys().next().value)]};
  broken=true;
  assert.equal((await call(token,sample)).code,503);
  broken=false;
  assert.equal((await call(token,sample)).accepted,1);
  assert.equal((await call(token,sample)).accepted,0);
  assert.equal(writes,2);
  const status=await call(token,null,"GET","?status=1");
  assert.equal(status.paired,true);
  assert.equal(status.intervalMinutes,1440);
  assert.equal(status.fresh,1);
  assert.equal(status.targets,undefined);
  for(const secret of [state.owner,nonce,key,token,code])assert(!JSON.stringify(status).includes(secret));
});

test("a daily sample repeats for a second observation before rotating to cover the roster",()=>{
  const s=initial(),seen=new Set();
  const order=t=>manifest(s,{},t).targets.slice(0,24).map(r=>r.post);
  const start=now-now%(2*day);
  // A 24-post sample reserves 16 for non-Shuffle, four for both devices,
  // two for one device, and two for trending. Size the test to a full rotation.
  const {nonplayable,shuffle,tabFriendly}=manifest(s,{},start).groups;
  const pairs=Math.max(Math.ceil(nonplayable.tracked/16),Math.ceil(tabFriendly.tracked/4),
    Math.ceil((shuffle.tracked-tabFriendly.tracked)/2));
  for(let i=0;i<pairs;i++){
    const date=start+i*2*day;
    const batch=order(date);
    assert.equal(new Set(batch).size,24);
    assert.deepEqual(batch,order(date+day));
    for(const id of batch)seen.add(id);
  }
  assert.equal(seen.size,targets().size);
});
test("daily fallback skips only recently published readings and resumes after missed runs",async()=>{
  const {collect,coverage}=require("../scripts/x-daily.cjs");
  const fake=async(url,opts)=>{
    assert.equal(url,"https://tabtourist.com/api/x-views");
    assert.equal(opts.credentials,"omit");
    return Response.json({abc123abc123:{post,at:now,total:105,day:null}});
  };
  const rows=[{post_url:"https://x.com/creator/status/"+post,world_id:"abc123abc123"}];
  const prior={abc123abc123:{post,at:now-day,total:100,day:null}};
  const opts={clock:()=>now,pause:async()=>{},fetchCount:async()=>105};
  const covered=await coverage(fake,now);
  const {metrics,due}=await collect(rows,prior,{},{...opts,covered});
  assert.equal(due,0);
  assert.deepEqual(metrics,prior);
  for(const fallback of [await coverage(fake,now+tolerance),await coverage(async()=>Response.error())]){
    const result=await collect(rows,prior,{},{...opts,covered:fallback});
    assert.equal(result.updated,1);
    assert.equal(result.metrics.abc123abc123.day,5);
  }
});

test("a daily baseline survives rollover for a later, closer Grok reading",()=>{
  const s=initial();
  measure(s,now,163);
  const yesterday={post,at:now-day,total:100};
  const d={w:{post,at:now-10*60000,total:150,day:50,previous:yesterday}};
  const value=read(s,now,d);
  assert.equal(value.w.day,63);
  assert.equal(value.w.previous,undefined);
  assert.equal(d.w.previous.total,100);
  d.w.previous={...yesterday,post:post+"1"};
  assert.equal(read(s,now,d).w.day,50);
});

test("discovery uses only active worlds with no eligible X post and cannot change the ranking list",async()=>{
  const nonce="1".repeat(64),key="2".repeat(64);
  const mac=value=>createHmac("sha256",key).update(value).digest("hex");
  const state={...initial(),owner:mac("owner:"+nonce)};
  const api=handler({configured:()=>true,load:async()=>({state})},now+"."+key,()=>now);
  const res={setHeader(){},end(text){this.body=JSON.parse(text);}};
  const headers={authorization:"Bearer "+nonce+"."+mac("write:"+nonce)};
  await api({method:"GET",url:"/api/grok-views?missing=1",headers},res);
  assert.equal(res.statusCode,200);
  const {total,worlds}=res.body,picks=require("../src/tour-picks.js");
  const tracked=new Set([...targets().values()].flatMap(t=>t.worlds.map(w=>w.id)));
  const active=require("../scripts/x-targets.cjs")().filter(w=>!picks.arcade.includes(w.world_id));
  assert.equal(total,new Set(worlds.map(w=>w.id)).size);
  assert.equal(total+tracked.size,active.length);
  let outside=false;
  for(const w of worlds){
    assert(!tracked.has(w.id) && !picks.arcade.includes(w.id));
    assert.equal(w.url,active.find(v=>v.world_id===w.id).launch_url);
    assert.equal(w.shuffle,picks.desktop.includes(w.id)||picks.touch.includes(w.id));
    if(!w.shuffle)outside=true;
    if(outside)assert.equal(w.shuffle,false);
  }
});

test("no setup page, public manifest, status or discovery queue",async()=>{
  const key="a".repeat(64);
  let reads=0;
  const api=handler({configured:()=>true,load:async()=>{reads++;throw Error();}},
    (now+60000)+"."+key,()=>now);
  for(const method of ["GET","HEAD"]){
    for(const query of ["","?setup=1","?setup","?%73etup=1","?status=1","?missing=1",
      "?setup=0&status=1&missing=1","?token="+key]){
      for(const authorization of [undefined,"Bearer "+key,"Bearer "+key+"."+key]){
        const headers={};
        const res={setHeader(k,v){headers[k]=v;},end(body){this.body=body;}};
        await api({method,url:"/api/grok-views"+query,headers:{authorization}},res);
        assert.equal(res.statusCode,404);
        assert.equal(res.body,undefined);
        assert.equal(headers["Cache-Control"],"private, no-store");
        assert.equal(headers["Vercel-CDN-Cache-Control"],"no-store");
      }
    }
  }
  assert.equal(reads,0);
});
