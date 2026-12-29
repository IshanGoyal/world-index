"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {all,stats,permitted,auditRoster,failedAttempt}=require("./matrix-browser.cjs");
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

test("a full audit accounts for historical approvals without treating retirement as gameplay",()=>{
  const {publicFiles,retired}=require("../scripts/world-export.cjs");
  const files=publicFiles();
  files.set("data/play-catalog.js",require("../scripts/player-catalog.cjs").playerCatalog(files.get("data/catalog.js")));
  const {roster,retiredRows}=auditRoster(undefined,path=>files.get(path));
  assert.deepEqual([...roster],[...all.keys()].filter(id=>!retired.has(id)));
  assert.deepEqual(retiredRows,[...retired].filter(id=>all.has(id)).map(id=>({id,outcome:"retired"})));
  assert.equal(roster.size+retiredRows.length,all.size);
  assert.equal(stats(retiredRows).selected,0);
  assert.equal(stats(retiredRows).verified,0);
  const id=retiredRows[0].id;
  for(const file of files.keys()){
    assert.throws(()=>auditRoster(undefined,path=>files.get(path)+(path===file?id:"")),/Retired world/);
    assert.throws(()=>auditRoster(undefined,path=>path===file?"":files.get(path)),/is empty/);
  }
});

test("explicit matrix IDs still request direct checks and reject unknown IDs",()=>{
  const {retired}=require("../scripts/world-export.cjs");
  const batch=[[...all.keys()].find(id=>retired.has(id)),[...all.keys()].find(id=>!retired.has(id))];
  const noBuild=()=>assert.fail("a targeted check must not depend on dist");
  assert.deepEqual(auditRoster(batch,noBuild),{roster:new Set(batch),retiredRows:[]});
  assert.throws(()=>auditRoster([...batch,"unknown"],noBuild),/Unknown audit ID/);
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

test("each device sweep covers the entire shuffle exactly once and excludes retired games",()=>{
  const {targets,summarize}=require("./gameplay-time.cjs");
  const picks=require("../src/tour-picks.js");
  for(const device of ["desktop","touch"]){
    const ids=Array.from({length:6},(_,n)=>targets(device,n,6)).flat();
    assert.equal(new Set(ids).size,ids.length);
    assert(picks[device].every(id=>ids.includes(id)));
    assert(!picks.arcade.some(id=>ids.includes(id)));
  }
  assert.throws(()=>targets("touch",6,6));
  const good={outcome:"interaction-confirmed",input:"confirmed",colors:10,responseMs:500};
  assert.equal(summarize([good,{...good,responseMs:1500}]).completeMedian,1000);
  assert.deepEqual(summarize([good,{...good,colors:1},{...good,input:"unconfirmed"},{outcome:"timeout"}]),
    {attempts:4,confirmed:1,under1s:1,confirmedMedian:500,completeMedian:null});
});

test("a timeout preserves only evidence collected before teardown and never credits gameplay",()=>{
  const error={name:"TimeoutError"};
  const row={id:"47990716abb4",auditStage:"selection"};
  assert.equal(failedAttempt(row,error).outcome,"direct-failed");
  Object.assign(row,{auditStage:"input",action:"direct"});
  const input=failedAttempt(row,error);
  Object.assign(row,{auditStage:"capture",input:"confirmed",responseMs:551});
  const capture=failedAttempt(row,error);
  Object.assign(row,{auditStage:"validation",colors:16,nonblankMs:722});
  const validation=failedAttempt(row,error);
  assert.equal(input.input,undefined);
  assert.equal(input.timeoutStage,"input");
  assert.equal(capture.timeoutStage,"capture");
  assert.equal(capture.outcome,"capture-timeout");
  assert.equal(capture.responseMs,551);
  assert.equal(capture.colors,undefined);
  assert.equal(validation.timeoutStage,"validation");
  assert.equal(validation.outcome,"timeout");
  assert.equal(stats([input,capture,validation]).verified,0);
  assert.equal(failedAttempt(row,new Error("stale")).outcome,"unverified");
});

test("HUD timing can start before canvas diagnostics, still requiring composited scene evidence",async()=>{
  const {inspect,hudControls}=require("./matrix-browser.cjs");

  assert(hudControls.has("47990716abb4"));
  assert(!hudControls.has("78c8183ba14d")); // Pointer gestures need a visible canvas.
  for(const parallelCanvas of [true,false])for(const colors of [4,5]){
    const lateCanvas=parallelCanvas && colors===5;
    const events=[],row={},game={id:"47990716abb4",hostedUrl:"https://world.example/"};
    let release;
    const pending=new Promise(resolve=>{release=resolve;});
    const frame={
      waitForURL:async match=>assert(match(new URL(game.hostedUrl))),
      waitForFunction:async()=>{
        if(parallelCanvas)await pending;
        events.push("canvas");
        return {dispose:async()=>{}};
      },
      evaluate:async()=>null
    };
    const host={elementHandle:async()=>({contentFrame:async()=>frame})};
    const page={
      locator:selector=>({first:()=>({getAttribute:async()=>null}),getAttribute:async()=>game.id}),
      frameLocator:()=>({locator:()=>host}),
      screenshot:async()=>{events.push(row.auditStage);return Buffer.alloc(1);},
      viewportSize:()=>({width:640,height:360}),evaluate:async()=>colors,waitForTimeout:async()=>{}
    };
    const control=async()=>{events.push(row.auditStage);if(!lateCanvas)release();return "confirmed";};
    await inspect(page,game,false,row,performance.now()-100,control,{parallelCanvas});
    assert.equal(events[0],parallelCanvas?"input":"canvas");
    if(lateCanvas){
      assert(!events.includes("canvas"));
      release();
      await new Promise(resolve=>setImmediate(resolve));
      assert(!("canvasMs" in row));
    }
    assert(events.includes("capture") && events.includes("canvas"));
    assert(events.indexOf("capture")>events.indexOf("input"));
    assert(!("auditStage" in row));
    assert(row.probeStartMs<=row.responseMs);
    assert.equal(row.outcome,colors>4?"interaction-confirmed":"blank-sample");
  }
});

test("only a response inside the gameplay window can receive extra validation time",()=>{
  const {canValidate,summarize}=require("./gameplay-time.cjs");
  const response={input:"confirmed",responseMs:18000};
  assert(canValidate(response,18000));
  assert(!canValidate(undefined,18000));
  assert(!canValidate({...response,input:"unconfirmed"},18000));
  for(const responseMs of [undefined,NaN,-1,0,18001])assert(!canValidate({...response,responseMs},18000));
  assert.equal(summarize([{...response,colors:10,outcome:"route-mismatch"}]).confirmed,0);
});

test("the timed pedal gesture waits for a speed change, not a preset hold duration",async()=>{
  const {waitForPedal}=require("./gameplay-time.cjs");
  let disposed=false;
  await waitForPedal({waitForFunction:async(fn,_,options)=>{
    assert.equal(options.timeout,4700);
    const match=innerText=>require("node:vm").runInNewContext("("+fn+")()",{document:{body:{innerText}}});
    for(const text of ["Loading","0 km/h","0.0 km/h · limit 40 km/h"])assert(!match(text));
    assert(match("0.3 km/h"));
    return {dispose:async()=>{disposed=true;}};
  }},4700);
  assert(disposed);
});

test("main audit partitions cover every source exactly once, including retired IDs",()=>{
  const {partition}=require("./matrix-browser.cjs");
  const parts=["1","2","3"].map(p=>partition(undefined,p));
  const ids=parts.flatMap(p=>[...p]);
  assert.equal(ids.length,all.size);
  assert.deepEqual(new Set(ids),new Set(all.keys()));
  const sizes=parts.map(p=>p.size);
  assert(Math.max(...sizes)-Math.min(...sizes)<=1);
  assert.deepEqual(partition(),new Set(all.keys()));
  assert.throws(()=>partition(undefined,"0"));
  assert.throws(()=>partition([...parts[0]],"1"));
});

test("slow initial launches cannot spend the last destination's share",()=>{
  const {externalBudget}=require("./matrix-browser.cjs");
  for(const count of [57,86]){
    let remaining=555000;
    for(let left=count;left>0;left--){
      const budget=externalBudget(remaining,left);
      assert(budget>=5000 && budget<=14500);
      remaining-=budget+1200;
    }
    assert(remaining>=0);
  }
  assert.equal(externalBudget(60000,1),14500);
});
