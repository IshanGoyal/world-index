"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {all,stats,permitted,auditQueue,auditBudget}=require("./matrix-browser.cjs");
const {approvals}=require("../src/hosted.js");

test("matrix lists all approved stops once and excludes unverified, fallback and direct starts from Tab timing",()=>{
  assert(all.size>=30);
  const rows=[...all].map(([id],i)=>({
    id,action:["Tab","tap","direct","next-fallback"][i]||"Tab",playerMs:i<4?50+i*150:undefined,
    outcome:i<4?"interaction-confirmed":"render-only"
  }));
  rows[5].playerMs=4;
  rows[6].outcome="timeout";
  rows[7].outcome="blank-sample";
  rows[8].action=undefined;
  rows[9].outcome="interaction-confirmed"; // externally hosted game, no pin signal
  assert.deepEqual(stats(rows),{
    expected:all.size,selected:all.size-1,verified:5,confirmedPinSwitches:2,
    confirmedPinP50Ms:125,confirmedPinUnder200:1
  });
  assert.equal(stats([]).confirmedPinP50Ms,null);
});

test("the live matrix only visits the approved URLs, uses read methods and limits local requests",()=>{
  function req(url,method="GET",navigation=true,caller="about:blank"){
    return {url:()=>url,method:()=>method,isNavigationRequest:()=>navigation,
      resourceType:()=>navigation?"document":"script",frame:()=>({url:()=>caller})};
  }
  for (const {hostedUrl} of approvals) {
    assert(permitted(req(hostedUrl)));
    assert(!permitted(req(hostedUrl+"?fake=1")));
    assert(!permitted(req(hostedUrl,"POST")));
    assert(!permitted(req("http://127.0.0.1:8023/","GET",false,hostedUrl)));
  }
  assert(!permitted(req("https://unpkg.com/")));
  assert(permitted(req("https://unpkg.com/game.js","GET",false)));
  assert(!permitted(req("https://fake.example/data","HEAD",false)));
  assert(permitted(req("http://127.0.0.1:8023/")));
});

test("creator timing is opt-in and requires real ordered marks",()=>{
  const read=require("node:vm").runInNewContext("("+require("./creator-contract.cjs").readCreatorSignals+")",{
    document:{documentElement:{getAttribute:()=>version}},
    performance:{now:()=>500,getEntriesByName:key=>[{startTime:marks[key.split(":")[1]]}]}
  });
  let version, marks={controls:90,scene:140,interactive:144};
  assert.equal(read(),null);
  version="1";
  assert.equal(read().interactive,144);
  for(const value of [0,139,501,NaN,undefined]){
    marks.interactive=value;
    assert.equal(read().valid,false);
  }
});

test("full review keeps pins serial and visits every remote ID exactly once with two isolated workers",async()=>{
  const {setImmediate:tick}=require("node:timers/promises");
  for(const n of [0,1,2,127,130,131,205]){
    const ids=Array.from({length:n},(_,i)=>i);
    const allIds=new Set([...ids,"pin","mirror"]);
    const visits=[];
    let live=0,peak=0;
    await auditQueue(allIds,id=>typeof id==="string",false,async(id,fixed,rounds)=>{
      if(typeof id==="string"){
        assert.equal(live,0);
        assert.equal(fixed,48000);
      }else{
        assert.equal(fixed,null);
        assert.equal(rounds,Math.ceil((allIds.size-visits.length)/2));
        peak=Math.max(peak,live+1);
      }
      visits.push(id);
      live++;
      await tick();
      live--;
    });
    assert.equal(peak,Math.min(n,2));
    assert.equal(live,0);
    assert.deepEqual(visits,["pin","mirror",...ids]);
  }
});
test("a targeted review preserves request order, one active process and full timeouts",async()=>{
  const rows=[];
  await auditQueue(["remote","pin"],id=>id==="pin",true,async(id,budget)=>rows.push([id,budget]));
  assert.deepEqual(rows,[["remote",70000],["pin",48000]]);
});
test("budget keeps the deadline binding and reserves browser overhead across the remaining rounds",()=>{
  assert.equal(auditBudget(-1,48000),0);
  assert.equal(auditBudget(400,48000),400);
  assert.equal(auditBudget(450, null, 5),450);
  assert.equal(auditBudget(90000, null, 1),14500);
  assert.equal(auditBudget(360000, null, 65),4338);
  for(const initial of [335000,385000,430000]){
    let left=initial;
    for(let pending=65;pending>0;pending--){
      const work=auditBudget(left,null,pending);
      assert(work>=3000);
      left-=work+950;
    }
    assert(left>0);
  }
});

