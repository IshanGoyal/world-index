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
    // City Tour requires a new result after tapping the HUD control.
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

// Run the exact browser predicates against an isolated simulated HUD. Input
// changes the state only when the test explicitly models a responsive game.
function dashboard({initial="",responses={},fields={},sim={},blocked=false,buttons=[]}={}) {
  const events=[];
  let detached=false;
  const body={innerText:initial,dataset:{mode:"play"}};
  const document={body,hasFocus:()=>true,querySelector:s=>fields[s],querySelectorAll:s=>s==="button"?buttons:[]};
  const signal=key=>{
    events.push(key);
    const next=responses[key];
    if(typeof next==="function")next(body,events);
    else if(typeof next==="string")body.innerText=next;
  };
  const control={
    first(){return this;},isVisible:async()=>true,
    click:async()=>signal("click"),tap:async o=>{if(!o?.trial)signal("tap");},
    boundingBox:async()=>({x:50,y:50,width:30,height:50}),
    waitFor:async()=>{},innerText:async()=>body.innerText,
    evaluate:async fn=>vm.runInNewContext("("+fn+")(el)",{
      el:{closest:()=>null,getBoundingClientRect:()=>({left:50,top:50,width:30,height:50}),contains:()=>!blocked},
      document:{elementFromPoint:()=>({})}
    })
  };
  const page={
    keyboard:{
      down:async k=>signal(k),up:async k=>signal("release "+k),
      press:async k=>signal(k)
    },
    context:()=>({newCDPSession:async()=>({
      send:async (_,arg)=>signal(arg.type),detach:async()=>{detached=true;}
    })})
  };
  const evaluate=(fn,arg)=>vm.runInNewContext("("+fn+")(arg)",{document,window:sim,arg});
  const frame={
    isDetached:()=>false,url:()=>"about:srcdoc",page:()=>page,
    frameElement:async()=>({focus:async()=>{},dispose:async()=>{}}),
    getByText:()=>control,getByRole:()=>control,locator:()=>control,
    evaluate:async(fn,arg)=>evaluate(fn,arg),
    waitForFunction:async(fn,arg)=>{
      const result=evaluate(fn,arg);
      assert(result);
      return {jsonValue:async()=>result,dispose:async()=>{}};
    }
  };
  return {frame,events,detached:()=>detached};
}

test("Wakebreak requires a speed decrease and recovery after starting in motion",async()=>{
  for(const mobile of [false,true])for(const mode of ["responds","coasting","only brakes","hidden"]){
    const speed={innerText:"58",offsetWidth:mode==="hidden"?0:24};
    const brake=()=>{speed.innerText=mode==="coasting"?"63":"40";};
    const accelerate=()=>{speed.innerText=mode==="only brakes"?"42":"75";};
    let n=0;
    const f=dashboard({fields:{"#speed":speed},responses:{
      s:brake,w:accelerate,touchStart:()=>n++?accelerate():brake()
    }});
    f.frame.frameElement=async()=>{throw Error("refocusing pauses the boat");};
    assert.equal(await probe(f.frame,{id:"9223373b6de0"},mobile),mode==="responds"?"confirmed":"unconfirmed");
    if(mode==="responds")assert.deepEqual(f.events,mobile?
      ["tap","touchStart","touchEnd","touchStart","touchEnd"]:
      ["click","s","release s","w","release w"]);
  }
});

test("Vancouver requires the bike toggle and the unlock notification, including on an icon-only phone",async()=>{
  for(const mobile of [true,false])for(const state of ["both","toggle","notice"]){
    let pressed=false;
    const bike={getAttribute:()=>String(pressed)};
    const f=dashboard({fields:{"button#bike":bike},responses:{[mobile?"tap":"click"]:body=>{
      pressed=state!=="notice";
      if(state!=="toggle")body.innerText="Mobi unlocked · 3.3× speed";
    }}});
    const control=f.frame.locator("#bike");
    let targeted=false;
    f.frame.getByText=re=>{
      if(re.test("Mobi unlocked"))return {first:()=>({isVisible:async()=>false})};
      targeted=!mobile && re.test("Ride Mobi");
      return control;
    };
    f.frame.getByRole=(role,{name})=>{
      targeted=mobile && role==="button" && name.test("Ride Mobi · B");
      return control;
    };
    const result=await probe(f.frame,{id:"6c67e2ca5074"},mobile);
    assert(targeted);
    assert.equal(result,state==="both"?"confirmed":"unconfirmed");
  }
});

test("cycling requires movement from rest, and always releases the device control",async()=>{
  for(const mobile of [true,false])for(const [initial,next,pass] of [
    ["0 km/h","7 km/h",true],["0 km/h","0 km/h",false],
    ["0 km/h","0 km/h · limit 30 km/h",false],
    ["0 km/h · limit 30 km/h","0 km/h · limit 30 km/h",false],
    ["5 km/h","7 km/h",false]
  ]){
    const f=dashboard({initial,responses:{w:next,touchStart:next}});
    assert.equal(await probe(f.frame,{id:"a7597db7f759"},mobile),pass?"confirmed":"unconfirmed");
    const attempted=initial==="0 km/h";
    assert.deepEqual(f.events,attempted?(mobile?["touchStart","touchEnd"]:["w","release w"]):[]);
    assert.equal(f.detached(),mobile&&attempted);
  }
});

test("desktop crane must shorten its cable during hoist",async()=>{
  for(const moved of [true,false]){
    const game={state:{started:false,L:24}};
    const f=dashboard({sim:{__game:game},responses:{ArrowUp:()=>{
      game.state.started=true;
      if(moved)game.state.L=23.8;
    }}});
    assert.equal(await probe(f.frame,{credit:"oakland"},false),moved?"confirmed":"unconfirmed");
    assert.deepEqual(f.events,["ArrowUp","release ArrowUp"]);
  }
});

test("excavator response depends on measured tooth speed",async()=>{
  for(const mobile of [false,true])for(const moved of [true,false]){
    const speed={textContent:"0.0"};
    const move=()=>{if(moved)speed.textContent="0.6";};
    const f=dashboard({fields:{"#live-speed":speed},responses:{w:move,touchMove:move}});
    assert.equal(await probe(f.frame,{credit:"san-francisco"},mobile),moved?"confirmed":"unconfirmed");
    assert.equal(f.events.at(-1),mobile?"touchEnd":"release w");
  }
});

test("a rising lantern with no steering cannot qualify",async()=>{
  for(const reverse of [true,false]){
    const p={x:0},alt={innerText:"2"};
    const f=dashboard({sim:{__ln:{app:{game:p}}},fields:{"#rAlt":alt},responses:{
      d:()=>{p.x=1;alt.innerText="7";},
      a:()=>{if(reverse)p.x=-1;alt.innerText="17";}
    }});
    assert.equal(await probe(f.frame,{id:"dc5cdf16edc7"},false),reverse?"confirmed":"unconfirmed");
    assert.deepEqual(f.events,["click","d","release d","a","release a"]);
  }
});

test("arcade answers require a newly scored guess",async()=>{
  for(const mobile of [false,true])for(const available of [true,false]){
    const answer="Margin of error: 25 years";
    const f=dashboard({initial:available?"Start game":answer,responses:{[mobile?"tap":"click"]:(body,events)=>{
      if(events.length===2)body.innerText=answer;
    }}});
    assert.equal(await probe(f.frame,{id:"cc0b834577d2"},mobile),available?"confirmed":"unconfirmed");
    assert.equal(f.events.length,available?2:1);
  }
});

test("an obscured touch control receives no gesture",async()=>{
  const f=dashboard({initial:"0 km/h",blocked:true,responses:{touchStart:"5 km/h"}});
  let error;
  assert.equal(await probe(f.frame,{id:"a7597db7f759"},true,e=>{error=e;}),"unconfirmed");
  assert.match(error.message,/obscured/i);
  assert.deepEqual(f.events,[]);
});

test("tinygyn requires a newly visible flight control",async()=>{
  for(const mobile of [true,false])for(const state of ["flying","hidden","stale","no change"]){
    const button={offsetWidth:state==="stale"?21:0,ariaLabel:mobile?"Land":"Biplane"};
    const command=mobile?"tap":"click";
    const f=dashboard({buttons:[button],responses:{[command]:()=>{
      if(state==="flying")button.offsetWidth=21;
      if(state==="no change")button.ariaLabel="Fly a plane P";
    }}});
    assert.equal(await probe(f.frame,{id:"9da46753e5fd"},mobile),state==="flying"?"confirmed":"unconfirmed");
    assert.deepEqual(f.events,state==="stale"?[]:[command]);
  }
});

test("tinygyn allows only a coordinate fragment on the same document",async()=>{
  const root="https://tinygyn.com/";
  const position="#-330,270,0.9766";
  for(const [destination,same,expected] of [
    [root+position,true,"confirmed"],
    [root+position,false,"unconfirmed"],
    [root+"#changed",true,"unconfirmed"],
    [root+"elsewhere"+position,true,"unconfirmed"],
    ["https://example.com/"+position,true,"unconfirmed"],
  ]){
    const button={offsetWidth:0,ariaLabel:"Land"};
    const f=dashboard({buttons:[button],responses:{tap:()=>{button.offsetWidth=21;}}});
    let disposed=false;
    f.frame.url=()=>f.events.length?destination:root;
    f.frame.evaluateHandle=async()=>({
      evaluate:async()=>same,
      dispose:async()=>{disposed=true;}
    });
    assert.equal(await probe(f.frame,{id:"9da46753e5fd"},true),expected);
    assert(disposed);
  }
});

test("Solar requires a paused clock to advance on the exact simulator route",async()=>{
  for(const mobile of [false,true])for(const scenario of ["playing","stale","offsite","no clock","no icon"]){
    const play={offsetWidth:20},pause={offsetWidth:0};
    const f=dashboard({initial:"2026-12-28 06:22",fields:{
      "button.playing-button .xi-play":play,"button.playing-button .xi-pause":pause
    },responses:{[mobile?"tap":"click"]:body=>{
      if(scenario!=="no icon"){play.offsetWidth=0;pause.offsetWidth=20;}
      if(scenario!=="stale")body.innerText=scenario==="no clock"?"": "2026-12-29 09:58";
    }}});
    f.frame.url=()=>scenario==="offsite"?"https://example.com/":"https://evan-moon.github.io/solarsystemts/#/";
    assert.equal(await probe(f.frame,{id:"cbaf088e183e"},mobile),scenario==="playing"?"confirmed":"unconfirmed");
  }
});

test("ER-6 must deploy the scout from the reviewed origin on the same document",async()=>{
  const root="https://fable-rover.vercel.app/",ok=root+"?on=scout";
  for(const mobile of [false,true])for(const [destination,same,passed] of [
    [ok,true,true],[ok,false,false],[ok+"&x=1",true,false],[root,true,false],
    ["https://example.com/?on=scout",true,false],[root+"other?on=scout",true,false]
  ]){
    const f=dashboard({initial:"SCOUT ROTORCRAFT\nDOCKED",responses:{
      [mobile?"tap":"click"]:(body,events)=>{if(events.length===2)body.innerText="SCOUT ROTORCRAFT\nTAKEOFF";}
    }});
    f.frame.url=()=>f.events.length===2?destination:root;
    f.frame.evaluateHandle=async()=>({evaluate:async()=>same,dispose:async()=>{}});
    assert.equal(await probe(f.frame,{id:"40d23613bf27"},mobile),passed?"confirmed":"unconfirmed");
  }
});
