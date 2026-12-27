"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const {probe,prepareProbe,touchGameplay}=require("./device-probes.cjs");

function fixture({responsive=true,stale=false,visibleResult=false}={}) {
  const events=[];
  const sim={__state:()=>({running:true,pick:1,items:[{id:1,cat:"can",screen:[50,40]}],bins:[{cat:"can",screen:[30,90]}],
    score:state?20:0,firstTry:state?1:0}),__touch:{status:{phase:"lock",active:false}},__game:{telemetry:()=>({ready:true})}};
  let state=false,armed=false;
  const frame={
    url:()=>stale&&events.length?"https://changed.example":"about:srcdoc",
    isDetached:()=>false,
    locator:control=>locator(control),getByText:re=>locator("result"),getByRole:()=>locator("button"),
    frameElement:async()=>({focus:async()=>{},dispose:async()=>{}}),
    page:()=>({keyboard:{press:async key=>{events.push(key);state=responsive&&(key==="1"||armed&&key==="2");}},
      context:()=>({newCDPSession:async()=>({
        send:async(name,{type})=>{if(type==="touchEnd"){events.push(type);state=responsive;}},
        detach:async()=>{}
      })})}),
    waitForFunction:async (fn,arg)=>{
      const value=vm.runInNewContext("("+fn+")(arg)",{window:sim,arg,innerWidth:100,innerHeight:100});
      assert(value);
      return {jsonValue:async()=>value,dispose:async()=>{}};
    },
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
      boundingBox:async()=>({x:0,y:0,width:100,height:100}),
      tap:async()=>action("tap",control),click:async opts=>{if(!opts?.trial)action("click",control);},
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
  assert(touchGameplay.has("973a4e308ee5"));
  for(const responsive of [true,false])for(const mobile of [true,false]){
    const {frame,events}=fixture({responsive}),game={id:"973a4e308ee5"};
    await prepareProbe(frame,game,mobile);
    assert.equal(await probe(frame,game,mobile),responsive?"confirmed":"unconfirmed");
    assert.deepEqual(events,[[mobile?"tap":"click","#goBtn"],mobile?"touchEnd":"1"]);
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
    assert.equal(await probe(frame,{id:"47990716abb4"},true),Object.keys(options).length?"unconfirmed":"confirmed");
  }
  const {frame,events}=fixture();
  assert.equal(await probe(frame,{id:"unreviewed"},true),"unconfirmed");
  assert.deepEqual(events,[]);
});

test("Black Hole Square requires two navigations and an actual tile move",async()=>{
  for(const mobile of [true,false])for(const moved of [true,false]){
    let board=0,closed=0,disposed=false;
    const ctx={canvas:{width:320},getTransform:()=>({e:60}),fillText(){}};
    const native=ctx.fillText;
    const draw=value=>ctx.fillText(value);
    function advance(){
      if(++board===1)draw("Swipe left for first puzzle!");
      if(board===2){draw("The click");draw("4 moves");}
    }
    const arrow=({position,trial})=>{
      if(trial)return;
      assert.deepEqual(position,{x:136,y:134});
      if(moved)draw("3 moves");
    };
    const canvas={
      first(){return this;},boundingBox:async()=>({x:0,y:0,width:320,height:416}),
      click:async opts=>{if(!opts.trial)assert(!mobile);arrow(opts);},
      tap:async opts=>{assert(mobile);arrow(opts);},
      evaluateHandle:async fn=>{
        const obj=fn({getContext:()=>ctx});
        draw("Swipe left to start");
        return {obj,evaluate:async(f,arg)=>f(obj,arg),dispose:async()=>{disposed=true;}};
      }
    };
    const frame={
      locator:()=>canvas,url:()=>"about:srcdoc",isDetached:()=>false,
      waitForFunction:async(fn,{state,n})=>assert(fn({state:state.obj,n})),
      page:()=>({waitForTimeout:async()=>{},
        mouse:{move:async()=>{},down:async()=>{},up:async()=>{assert(!mobile);advance();}},
        context:()=>({newCDPSession:async()=>({
          send:async(name,{type})=>{assert(mobile);if(type==="touchEnd")advance();},
          detach:async()=>closed++
        })})})
    };
    const result=await probe(frame,{id:"5792634e6849"},mobile);
    assert.equal(result,moved?"confirmed":"unconfirmed");
    assert.equal(board,2);
    assert.equal(closed,mobile?2:0);
    assert(disposed);
    assert.equal(ctx.fillText,native);
  }
});

test("hoisting requires cable motion and releases the key",async()=>{
  for(const delta of [0,1]){
    const state={L:24,started:false},events=[];
    const scope={window:{__game:{state}}};
    const frame={
      url:()=>"about:srcdoc",isDetached:()=>false,
      evaluate:async fn=>vm.runInNewContext("("+fn+")()",scope),
      frameElement:async()=>({focus:async()=>{},dispose:async()=>{}}),
      page:()=>({keyboard:{
        down:async key=>{events.push(key);state.started=true;state.L-=delta;},
        up:async key=>events.push("released "+key)
      }}),
      waitForFunction:async(fn,arg)=>assert(vm.runInNewContext("("+fn+")(arg)",{...scope,arg}))
    };
    assert.equal(await probe(frame,{credit:"oakland"},false),delta?"confirmed":"unconfirmed");
    assert.deepEqual(events,["ArrowUp","released ArrowUp"]);
  }
});
test("a changing posted speed limit cannot qualify a stationary bike",async()=>{
  for(const [after,pass] of [["0 km/h",false],["0 km/h Limit 30 km/h",false],["12 km/h",true]]){
    const document={body:{innerText:"0 km/h"}};
    const frame={
      url:()=>"about:srcdoc",isDetached:()=>false,
      getByRole:()=>({first(){return this;}}),
      frameElement:async()=>({focus:async()=>{},dispose:async()=>{}}),
      page:()=>({keyboard:{down:async()=>{document.body.innerText=after;},up:async()=>{}}}),
      waitForFunction:async(fn,arg)=>{
        assert(vm.runInNewContext("("+fn+")(arg)",{document,arg}));
        return {dispose:async()=>{}};
      }
    };
    assert.equal(await probe(frame,{id:"a7597db7f759"},false),pass?"confirmed":"unconfirmed");
  }
});
