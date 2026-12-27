"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const {probe,prepareProbe}=require("./device-probes.cjs");

function fixture({responsive=true,stale=false,visibleResult=false}={}) {
  const events=[];
  const sim={__touch:{status:{phase:"lock",active:false}},__game:{telemetry:()=>({ready:true})}};
  let state=false,armed=false;
  const frame={
    url:()=>stale&&events.length?"https://changed.example":"about:srcdoc",
    isDetached:()=>false,
    locator:control=>locator(control),getByText:re=>locator("result"),getByRole:()=>locator("button"),
    page:()=>({keyboard:{press:async key=>{events.push(key);state=responsive&&armed&&key==="2";}}}),
    waitForFunction:async fn=>assert(vm.runInNewContext("("+fn+")()",{window:sim})),
  };
  function action(type,control) {
    events.push([type,control]);
    if(control==="#startScreen")armed=true;
    if(!responsive)return;
    if(control==="#touchAct")sim.__touch.status={phase:"move",active:true};
    if(control==="#inspect"||control==="button")state=true;
  }
  function locator(control) {
    return {
      first(){return this;},
      isVisible:async()=>control==="result"?visibleResult||state:true,
      getAttribute:async()=>String(state),
      innerText:async()=>"M4 CARBINE",
      filter:({hasText})=>({waitFor:async()=>assert(state&&hasText.test("KS-12 PUMP"))}),
      tap:async()=>action("tap",control),click:async()=>action("click",control),
      waitFor:async()=>{
        if(control==="result"||control.includes("[aria-expanded"))assert(state);
        if(control==="#touchRail")assert.equal(sim.__touch.status.phase,"move");
      }
    };
  }
  return {frame,events};
}

test("Oakland touch must move a locked crane before qualifying",async()=>{
  for(const responsive of [true,false]){
    const {frame,events}=fixture({responsive});
    assert.equal(await probe(frame,{credit:"oakland"},true),responsive?"confirmed":"unconfirmed");
    assert.deepEqual(events,[["tap","#touchAct"]]);
  }
});
test("Presort start is not a pass and never occurs twice",async()=>{
  for(const responsive of [true,false]){
    const {frame,events}=fixture({responsive}),game={id:"973a4e308ee5"};
    await prepareProbe(frame,game,true);
    assert.equal(await probe(frame,game,true),responsive?"confirmed":"unconfirmed");
    assert.deepEqual(events,[["tap","#goBtn"],["tap","#inspect"]]);
  }
});
test("Ironhold requires the weapon change and never borrows a keyboard on touch",async()=>{
  for(const mobile of [true,false]){
    const {frame,events}=fixture();
    assert.equal(await probe(frame,{id:"b34a5e54cfd5"},mobile),mobile?"unconfirmed":"confirmed");
    assert.equal(events.includes("2"),!mobile);
  }
});
test("existing text, unknown games, no response and navigations do not qualify",async()=>{
  for(const options of [{visibleResult:true},{responsive:false},{stale:true},{}]){
    const {frame}=fixture(options);
    assert.equal(await probe(frame,{id:"3cea76e8b96a"},true),Object.keys(options).length?"unconfirmed":"confirmed");
  }
  const {frame,events}=fixture();
  assert.equal(await probe(frame,{id:"unreviewed"},true),"unconfirmed");
  assert.deepEqual(events,[]);
});
