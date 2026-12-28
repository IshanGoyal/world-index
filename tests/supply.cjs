"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const {leads,supplemental,reconcile,intake}=require("../scripts/supply.cjs");
const {expiring,manualExpiries}=require("../scripts/discover.cjs");
const {sample}=require("../scripts/creator-review.cjs");
const {validity}=require("../src/hosted.js");
const hosted=require("../src/hosted-list.js");
const picks=require("../src/tour-picks.js");
const url=i=>"https://example-world-"+i+".pages.dev/";
const git=i=>({link:url(i),repo:"https://github.com/author/world-"+i});
const lead=i=>({url:url(i),known:true,id:"spoofed",hostedUrl:url(i)});
const items=Array.from({length:8},(_,i)=>i);
const active=hosted.find(g=>!g.mirrorOnly&&picks.desktop.includes(g.id)&&picks.touch.includes(g.id));
const game={...active,url:active.hostedUrl,known:true};
const check={id:game.id,device:"desktop",state:"scene",input:"confirmed",document:450,http:200};

test("four lead checks shared between GitHub and public feeds without increasing the weekly budget",()=>{
 const gh=items.map(git),feed=items.map(n=>lead(n+10));
 const first=leads(gh,feed,[],0);
 assert.deepEqual(first.map(w=>w.url),[0,1,10,11].map(url));
 assert.deepEqual(leads(gh,feed,[],1).map(w=>w.url),[2,3,12,13].map(url));
 assert.deepEqual(leads(gh,feed.slice(0,1),[],0).map(w=>w.url),[0,1,2,10].map(url));
 assert.equal(leads([],feed,[],0).length,4);
 assert.equal(leads(gh,[],[],0).length,4);
 for(const w of first)assert.deepEqual(w,{url:w.url,id:createHash("sha256").update(w.url).digest("hex").slice(0,12),lead:true});
});

test("supplemental addresses pass URL checks and cannot duplicate any reviewed route or repo",()=>{
 const more=[lead(1),lead(2),lead(3),lead(3),{...lead(5),repo:git(4).repo},
   ...["https://127.0.0.1/","https://tabtourist.com/","https://real.pages.dev/?token=X","http://bad.pages.dev"].map(url=>({url}))];
 const got=leads([git(1)],more,[{url:url(2),repo:git(4).repo}],0);
 assert.deepEqual(got.map(w=>w.url),[url(1),url(3)]);
 const candidates=supplemental("no-such-feed.json");
 assert.equal(candidates.source,"snapshot");
 const batch=sample({suggestions:[],observations:[]},1,candidates.rows);
 assert(batch.length<=13);
 assert.equal(new Set(batch.map(g=>g.id)).size,batch.length);
 assert(batch.some(g=>g.lead));
});

test("each device gets independent next steps, never a promotion or blind renewal",()=>{
 const touch={...check,device:"touch"};
 assert.deepEqual(reconcile([game],[check]).counts,{"review-control":0,"test-control":0,retry:1,"check-host":0,retain:1});
 assert.equal(reconcile([game],[touch,touch,check]).checks[0].outcome,"duplicate");
 assert.equal(reconcile([game],[check,{...touch,http:403}]).counts["check-host"],1);
 assert.equal(reconcile([game],[check,{...touch,refused:true,document:0,policy:true}]).counts["check-host"],1);
 for(const change of [{timedOut:true},{document:0},{incomplete:true},{http:0},{http:103}])
   assert.equal(reconcile([game],[{...check,...change}]).counts.retry,2);
 for(const change of [{lead:true},{known:false},{url:url(1)},{mirrorOnly:true}]){
   const result=reconcile([{...game,...change}],[check,touch]);
   assert.equal(result.counts["test-control"],2);
   assert(result.checks.every(r=>r.outcome==="scene-only"));
 }
});

test("submitted links stay private and incomplete intake reports never imply verification",()=>{
 const raw=url(1)+" | https://x.com/maker/status/123456789\n"+url(1);
 const result=intake(raw,{});
 assert.equal(result.counts.retry,2);
 assert.deepEqual(result.checks[0].lines,[1,2]);
 assert(!JSON.stringify(result).includes("https:"));
 const desktop=[{...check,id:result.checks[0].id,lines:[1,2]}];
 assert.equal(intake(raw,{desktop}).counts["test-control"],1);
 assert.throws(()=>intake(raw,{touch:desktop}));
 assert.throws(()=>intake(url(2),{desktop}));
 assert.throws(()=>intake(url(1),{desktop}));
});

test("expiry alerts only name due tour devices, preserve both deadlines and exclude inactive reviews",()=>{
 const day=86400000,now=Date.UTC(2027,0,1);
 const record={...game,checked:"2026-12-27",proof:{...game.proof,provider:"X",date:"2026-12-27"}};
 const due=validity(record).expires;
 const rows=[record,{...record,id:"000000000000"}];
 const deviceState=at=>({worlds:{[record.id]:{touch:at}}});
 const result=expiring(rows,now,deviceState(now));
 assert.equal(result.length,1);
 assert.deepEqual(manualExpiries(rows,now).map(r=>r.id),["000000000000"]);
 assert.deepEqual(result[0].devices,[{device:"desktop",deadline:new Date(due).toISOString(),overdue:false}]);
 assert.equal(expiring(rows,now-11*day).length,0);
 const late=expiring(rows,due+24*day,deviceState(now));
 assert.deepEqual(late[0].devices.map(r=>r.overdue),[true,false]);
 assert.equal(late[0].deadline,new Date(due).toISOString());
});
