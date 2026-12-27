"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {all,stats,permitted}=require("./matrix-browser.cjs");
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
